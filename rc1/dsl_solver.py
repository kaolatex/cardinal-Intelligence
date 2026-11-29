"""DSLSolver — Dialectic Synthesis Loop (RC-1 Phase 2).

Implements an iterative dialectic reasoning loop in 384-dimensional latent space
composed of two opposing PyTorch neural networks:

1. ProposerNetwork: Synthesizes a refined `candidate_thought_vec` (normalized 384-d)
   from `input_vec`, `intent_manifold`, `prev_thought_vec`, and `critique_vec`.
2. ArbiterNetwork: Evaluates logical/semantic coherence of `candidate_thought_vec`
   against `input_vec` and `intent_manifold`, emitting:
   - `logic_energy` in (0.0, 1.0) via Sigmoid (lower = crystallized, conflict-free)
   - `critique_vec` (384-d feedback vector returned to the Proposer).
"""

from __future__ import annotations

import time
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional, Tuple

import torch
import torch.nn as nn
import torch.nn.functional as F


DEFAULT_WEIGHTS_PATH = Path(__file__).resolve().parent / "weights" / "dsl_phase2.pt"


@dataclass
class DSLSolveResult:
    """Result returned by `DSLSolver.solve(...)`."""

    final_thought_vec: torch.Tensor
    steps_used: int
    energy_history: List[float]
    status: str  # "CONVERGED" | "PLATEAU" | "MAX_STEPS"
    initial_energy: float
    final_energy: float
    latency_ms: float
    max_steps: int
    threshold: float


class ProposerNetwork(nn.Module):
    """Synthesizes candidate thought vectors via bounded dialectic refinement."""

    def __init__(
        self,
        embedding_dim: int = 384,
        hidden_dim: int = 512,
        max_step_rate: float = 0.24,
    ) -> None:
        super().__init__()
        self.embedding_dim = embedding_dim
        self.hidden_dim = hidden_dim
        self.max_step_rate = max_step_rate

        self.trunk = nn.Sequential(
            nn.Linear(embedding_dim * 4, hidden_dim),
            nn.LayerNorm(hidden_dim),
            nn.GELU(),
            nn.Linear(hidden_dim, hidden_dim),
            nn.LayerNorm(hidden_dim),
            nn.GELU(),
        )

        # Neural refinement direction in 384-d latent space
        self.delta_head = nn.Linear(hidden_dim, embedding_dim)
        # Learnable semantic balance between intent_manifold and input_vec
        self.target_gate = nn.Linear(hidden_dim, 2)
        # Learnable sensitivity to Arbiter's critique_vec
        self.critique_gate = nn.Linear(hidden_dim, 1)
        # Bounded iterative step rate so thought converges smoothly across rounds
        self.step_gate = nn.Linear(hidden_dim, 1)

        self._init_weights()

    def _init_weights(self) -> None:
        nn.init.normal_(self.delta_head.weight, mean=0.0, std=0.01)
        nn.init.zeros_(self.delta_head.bias)
        nn.init.normal_(self.target_gate.weight, mean=0.0, std=0.02)
        nn.init.constant_(self.target_gate.bias, 0.0)
        nn.init.normal_(self.critique_gate.weight, mean=0.0, std=0.02)
        nn.init.constant_(self.critique_gate.bias, 0.5)
        nn.init.normal_(self.step_gate.weight, mean=0.0, std=0.02)
        nn.init.constant_(self.step_gate.bias, 0.6)

    def forward(
        self,
        input_vec: torch.Tensor,
        intent_manifold: torch.Tensor,
        prev_thought_vec: torch.Tensor,
        critique_vec: torch.Tensor,
        step_scale: float = 1.0,
    ) -> torch.Tensor:
        """Produce a normalized 384-d `candidate_thought_vec`."""
        is_1d = input_vec.dim() == 1
        inp = input_vec.unsqueeze(0) if is_1d else input_vec
        intent = intent_manifold.unsqueeze(0) if is_1d else intent_manifold
        prev = prev_thought_vec.unsqueeze(0) if is_1d else prev_thought_vec
        crit = critique_vec.unsqueeze(0) if is_1d else critique_vec

        inp_n = F.normalize(inp, p=2, dim=-1)
        intent_n = F.normalize(intent, p=2, dim=-1)
        prev_n = F.normalize(prev, p=2, dim=-1)

        combined = torch.cat([inp_n, intent_n, prev_n, crit], dim=-1)
        h = self.trunk(combined)

        target_weights = F.softmax(self.target_gate(h), dim=-1)  # (B, 2)
        semantic_target = (
            target_weights[:, 0:1] * intent_n + target_weights[:, 1:2] * inp_n
        )

        neural_delta = F.normalize(self.delta_head(h) + 1e-6, p=2, dim=-1)
        critique_gain = 0.6 * torch.sigmoid(self.critique_gate(h))
        proposal_dir = (
            semantic_target
            + 0.12 * neural_delta
            + critique_gain * crit
        )
        proposal_dir = F.normalize(proposal_dir, p=2, dim=-1)

        step_alpha = (
            self.max_step_rate * step_scale * torch.sigmoid(self.step_gate(h))
        )
        candidate = (1.0 - step_alpha) * prev_n + step_alpha * proposal_dir
        candidate_n = F.normalize(candidate, p=2, dim=-1)

        return candidate_n.squeeze(0) if is_1d else candidate_n


class ArbiterNetwork(nn.Module):
    """Evaluates logical coherence and produces `logic_energy` + `critique_vec`."""

    def __init__(
        self,
        embedding_dim: int = 384,
        hidden_dim: int = 256,
        dropout: float = 0.15,
    ) -> None:
        super().__init__()
        self.embedding_dim = embedding_dim
        self.hidden_dim = hidden_dim

        # Semantic comparator across candidate, input, intent, and difference vectors
        self.semantic_encoder = nn.Sequential(
            nn.Linear(embedding_dim * 5, hidden_dim),
            nn.LayerNorm(hidden_dim),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(hidden_dim, hidden_dim // 2),
            nn.LayerNorm(hidden_dim // 2),
            nn.GELU(),
        )

        # Topic-invariant geometric alignment head for zero-shot generalization
        self.geo_energy_net = nn.Sequential(
            nn.Linear(5, 64),
            nn.GELU(),
            nn.Linear(64, 32),
            nn.GELU(),
            nn.Linear(32, 1),
        )

        # Regularized semantic residual logit
        self.sem_energy_head = nn.Linear(hidden_dim // 2, 1)

        # 384-d critique feedback generator
        self.critique_head = nn.Linear(hidden_dim // 2, embedding_dim)
        self.critique_balance = nn.Sequential(
            nn.Linear(5, 16),
            nn.GELU(),
            nn.Linear(16, 2),
            nn.Sigmoid(),
        )

        self._init_weights()

    def _init_weights(self) -> None:
        nn.init.normal_(self.sem_energy_head.weight, mean=0.0, std=0.01)
        nn.init.zeros_(self.sem_energy_head.bias)
        nn.init.normal_(self.critique_head.weight, mean=0.0, std=0.01)
        nn.init.zeros_(self.critique_head.bias)

    def forward(
        self,
        candidate_thought_vec: torch.Tensor,
        input_vec: torch.Tensor,
        intent_manifold: torch.Tensor,
    ) -> Tuple[torch.Tensor, torch.Tensor]:
        """Return `(logic_energy, critique_vec)`.

        `logic_energy` is in (0.0, 1.0) via Sigmoid: lower means more crystallized
        and logically consistent; higher means off-topic or contradictory.
        """
        is_1d = candidate_thought_vec.dim() == 1
        cand = candidate_thought_vec.unsqueeze(0) if is_1d else candidate_thought_vec
        inp = input_vec.unsqueeze(0) if is_1d else input_vec
        intent = intent_manifold.unsqueeze(0) if is_1d else intent_manifold

        cand_n = F.normalize(cand, p=2, dim=-1)
        inp_n = F.normalize(inp, p=2, dim=-1)
        intent_n = F.normalize(intent, p=2, dim=-1)

        # Explicit geometric coherence features (topic-invariant)
        cos_cand_intent = (cand_n * intent_n).sum(dim=-1, keepdim=True)
        cos_cand_inp = (cand_n * inp_n).sum(dim=-1, keepdim=True)
        cos_inp_intent = (inp_n * intent_n).sum(dim=-1, keepdim=True)
        dist_cand_intent = torch.linalg.vector_norm(
            cand_n - intent_n, dim=-1, keepdim=True
        )
        dist_cand_inp = torch.linalg.vector_norm(
            cand_n - inp_n, dim=-1, keepdim=True
        )
        geo_feats = torch.cat(
            [
                cos_cand_intent,
                cos_cand_inp,
                cos_inp_intent,
                dist_cand_intent,
                dist_cand_inp,
            ],
            dim=-1,
        )

        # Neural semantic representation
        sem_in = torch.cat(
            [cand_n, inp_n, intent_n, intent_n - cand_n, inp_n - cand_n], dim=-1
        )
        sem_h = self.semantic_encoder(sem_in)

        energy_logit = self.geo_energy_net(geo_feats) + 0.35 * torch.tanh(
            self.sem_energy_head(sem_h)
        )
        logic_energy = torch.sigmoid(energy_logit).squeeze(-1)  # (B,)

        # Critique vector combines learned semantic push + explicit residual tensions,
        # scaled smoothly by current logic_energy.
        bal = self.critique_balance(geo_feats)  # (B, 2)
        neural_crit = F.normalize(self.critique_head(sem_h) + 1e-6, p=2, dim=-1)
        raw_crit = (
            bal[:, 0:1] * (intent_n - cand_n)
            + bal[:, 1:2] * (inp_n - cand_n)
            + 0.15 * neural_crit
        )
        critique_vec = logic_energy.unsqueeze(-1) * F.normalize(
            raw_crit + 1e-6, p=2, dim=-1
        )

        if is_1d:
            return logic_energy.squeeze(0), critique_vec.squeeze(0)
        return logic_energy, critique_vec


class DSLSolver(nn.Module):
    """Dialectic Synthesis Loop orchestrating Proposer and Arbiter networks."""

    def __init__(
        self,
        embedding_dim: int = 384,
        proposer_hidden_dim: int = 512,
        arbiter_hidden_dim: int = 256,
        max_step_rate: float = 0.24,
        device: Optional[torch.device | str] = None,
    ) -> None:
        super().__init__()
        self.embedding_dim = embedding_dim
        self.proposer_hidden_dim = proposer_hidden_dim
        self.arbiter_hidden_dim = arbiter_hidden_dim
        self.max_step_rate = max_step_rate
        self.device = (
            torch.device(device) if device is not None else torch.device("cpu")
        )

        self.proposer = ProposerNetwork(
            embedding_dim=embedding_dim,
            hidden_dim=proposer_hidden_dim,
            max_step_rate=max_step_rate,
        )
        self.arbiter = ArbiterNetwork(
            embedding_dim=embedding_dim,
            hidden_dim=arbiter_hidden_dim,
        )

        self.to(self.device)
        self.eval()

        # Runtime telemetry for /status and diagnostics
        self.weights_loaded: bool = False
        self.weights_path: Optional[str] = None
        self.solve_count: int = 0
        self.last_result: Optional[DSLSolveResult] = None

    def forward(
        self,
        input_vec: torch.Tensor,
        intent_manifold: torch.Tensor,
        prev_thought_vec: torch.Tensor,
        critique_vec: torch.Tensor,
    ) -> Tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
        """Run a single differentiable Proposer -> Arbiter dialectic step."""
        candidate = self.proposer(
            input_vec=input_vec,
            intent_manifold=intent_manifold,
            prev_thought_vec=prev_thought_vec,
            critique_vec=critique_vec,
        )
        logic_energy, next_critique = self.arbiter(
            candidate_thought_vec=candidate,
            input_vec=input_vec,
            intent_manifold=intent_manifold,
        )
        return candidate, logic_energy, next_critique

    @torch.no_grad()
    def solve(
        self,
        input_vec: torch.Tensor,
        intent_manifold: torch.Tensor,
        surprise_entropy: float,
        max_steps: int = 8,
        threshold: float = 0.15,
        plateau_patience: int = 2,
        min_delta: float = 1e-3,
    ) -> DSLSolveResult:
        """Iteratively refine a thought vector via Proposer <-> Arbiter dialectic loop.

        Stops immediately when:
          - `logic_energy < threshold` -> status = "CONVERGED"
          - energy fails to decrease for `plateau_patience` consecutive rounds -> "PLATEAU"
          - `max_steps` iterations reached -> "MAX_STEPS"
        """
        self.eval()
        t0 = time.perf_counter()

        inp = F.normalize(
            input_vec.detach().to(device=self.device, dtype=torch.float32).view(-1),
            p=2,
            dim=0,
        )
        intent = F.normalize(
            intent_manifold.detach()
            .to(device=self.device, dtype=torch.float32)
            .view(-1),
            p=2,
            dim=0,
        )
        if inp.shape[0] != self.embedding_dim or intent.shape[0] != self.embedding_dim:
            raise ValueError(
                f"Expected {self.embedding_dim}-d vectors, got {tuple(inp.shape)} and {tuple(intent.shape)}"
            )

        clamped_surprise = max(0.0, min(1.0, float(surprise_entropy)))
        # Mildly damp step rate when surprise is very high to prevent erratic oscillations
        step_scale = 1.0 - 0.25 * clamped_surprise

        prev_thought = inp.clone()
        critique = torch.zeros(self.embedding_dim, dtype=torch.float32, device=self.device)

        energy_history: List[float] = []
        best_energy = float("inf")
        best_thought = prev_thought.clone()
        no_improve_streak = 0
        status = "MAX_STEPS"

        for _step in range(1, max_steps + 1):
            candidate = self.proposer(
                input_vec=inp,
                intent_manifold=intent,
                prev_thought_vec=prev_thought,
                critique_vec=critique,
                step_scale=step_scale,
            )
            energy_tensor, next_critique = self.arbiter(
                candidate_thought_vec=candidate,
                input_vec=inp,
                intent_manifold=intent,
            )
            energy = float(energy_tensor.item())
            energy_history.append(energy)

            if energy < best_energy - min_delta:
                best_energy = energy
                best_thought = candidate.detach().clone()
                no_improve_streak = 0
            else:
                no_improve_streak += 1
                if energy < best_energy:
                    best_energy = energy
                    best_thought = candidate.detach().clone()

            prev_thought = candidate.detach()
            critique = next_critique.detach()

            if energy < threshold:
                status = "CONVERGED"
                break

            if no_improve_streak >= plateau_patience:
                status = "PLATEAU"
                break

        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        result = DSLSolveResult(
            final_thought_vec=F.normalize(best_thought, p=2, dim=0),
            steps_used=len(energy_history),
            energy_history=energy_history,
            status=status,
            initial_energy=energy_history[0] if energy_history else 1.0,
            final_energy=energy_history[-1] if energy_history else 1.0,
            latency_ms=elapsed_ms,
            max_steps=max_steps,
            threshold=threshold,
        )

        self.solve_count += 1
        self.last_result = result
        return result

    def save_weights(
        self,
        path: str | Path = DEFAULT_WEIGHTS_PATH,
        metadata: Optional[dict] = None,
    ) -> Path:
        """Persist DSLSolver weights and architecture config to disk."""
        target = Path(path)
        target.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "state_dict": self.state_dict(),
            "config": {
                "embedding_dim": self.embedding_dim,
                "proposer_hidden_dim": self.proposer_hidden_dim,
                "arbiter_hidden_dim": self.arbiter_hidden_dim,
                "max_step_rate": self.max_step_rate,
            },
            "metadata": metadata or {},
        }
        torch.save(payload, target)
        return target

    def load_weights(self, path: str | Path = DEFAULT_WEIGHTS_PATH) -> bool:
        """Load pretrained DSLSolver weights if the checkpoint exists."""
        target = Path(path)
        if not target.exists():
            self.weights_loaded = False
            self.weights_path = None
            return False

        checkpoint = torch.load(target, map_location=self.device, weights_only=True)
        state_dict = (
            checkpoint["state_dict"]
            if isinstance(checkpoint, dict) and "state_dict" in checkpoint
            else checkpoint
        )
        self.load_state_dict(state_dict)
        self.eval()
        self.weights_loaded = True
        self.weights_path = str(target)
        return True

    def reset(self) -> None:
        """Reset session telemetry while keeping trained weights loaded."""
        self.solve_count = 0
        self.last_result = None
