"""AICDaemon — Autonomous Idle Cortex (RC-1).

A PyTorch nn.Module that executes immediately after each response is generated,
synthesizing `intent_manifold` and `last_state` into a proactive 384-dimensional
`expectation_vector` anticipating the user's next utterance.
"""

from __future__ import annotations

import math
import time
from dataclasses import dataclass
from typing import Optional

import torch
import torch.nn as nn
import torch.nn.functional as F


@dataclass
class AICSynthesisResult:
    """Diagnostics produced by an Autonomous Idle Cortex synthesis cycle."""

    cycle_count: int
    expectation_vector: torch.Tensor
    expectation_norm: float
    intent_weight: float
    state_weight: float
    intent_alignment_pct: float
    state_alignment_pct: float
    latency_ms: float


class AICDaemon(nn.Module):
    """Residual Gated Predictive Cortex for proactive next-turn synthesis.

    Combines a learnable gate (balancing persistent `intent_manifold` against
    recent `last_state`) with a neural predictive residual head operating in the
    384-dimensional sentence-embedding space.
    """

    def __init__(
        self,
        embedding_dim: int = 384,
        hidden_dim: int = 256,
        initial_intent_bias: float = 0.75,
        initial_residual_scale: float = 0.05,
        device: Optional[torch.device | str] = None,
    ) -> None:
        super().__init__()
        if not (0.05 < initial_intent_bias < 0.95):
            raise ValueError("initial_intent_bias must lie in (0.05, 0.95)")

        self.embedding_dim = embedding_dim
        self.hidden_dim = hidden_dim
        self.device = torch.device(device) if device is not None else torch.device("cpu")

        # Learnable gate deciding how strongly the expectation anchors to core intent
        # versus the latest conversational turn.
        self.gate_net = nn.Sequential(
            nn.Linear(embedding_dim * 2, hidden_dim),
            nn.GELU(),
            nn.Linear(hidden_dim, 1),
            nn.Sigmoid(),
        )

        # Neural predictive residual synthesizer projecting (intent, last_state)
        # into a subtle anticipated trajectory offset in embedding space.
        self.synthesizer = nn.Sequential(
            nn.Linear(embedding_dim * 2, hidden_dim),
            nn.LayerNorm(hidden_dim),
            nn.GELU(),
            nn.Linear(hidden_dim, embedding_dim),
        )

        self.residual_scale = nn.Parameter(
            torch.tensor(initial_residual_scale, dtype=torch.float32)
        )

        self._init_weights(initial_intent_bias)
        self.to(self.device)
        self.eval()

        self.expectation_vector: Optional[torch.Tensor] = None
        self.cycle_count: int = 0
        self._last_intent_weight: float = initial_intent_bias

    def _init_weights(self, initial_intent_bias: float) -> None:
        """Initialize residual projections smoothly so semantic space stays coherent."""
        gate_out = self.gate_net[2]
        assert isinstance(gate_out, nn.Linear)
        nn.init.normal_(gate_out.weight, mean=0.0, std=0.02)
        logit_bias = math.log(initial_intent_bias / (1.0 - initial_intent_bias))
        nn.init.constant_(gate_out.bias, logit_bias)

        synth_out = self.synthesizer[3]
        assert isinstance(synth_out, nn.Linear)
        nn.init.normal_(synth_out.weight, mean=0.0, std=0.005)
        nn.init.zeros_(synth_out.bias)

    def forward(
        self, intent_manifold: torch.Tensor, last_state: torch.Tensor
    ) -> torch.Tensor:
        """Synthesize an L2-normalized expectation_vector from intent & last state."""
        is_1d = intent_manifold.dim() == 1
        intent = intent_manifold.to(device=self.device, dtype=torch.float32)
        state = last_state.to(device=self.device, dtype=torch.float32)

        if is_1d:
            intent = intent.unsqueeze(0)
            state = state.unsqueeze(0)

        intent_n = F.normalize(intent, p=2, dim=-1)
        state_n = F.normalize(state, p=2, dim=-1)
        combined = torch.cat([intent_n, state_n], dim=-1)

        intent_weight = self.gate_net(combined)  # (B, 1)
        self._last_intent_weight = float(intent_weight.mean().item())

        blended_base = intent_weight * intent_n + (1.0 - intent_weight) * state_n
        residual_delta = self.synthesizer(combined)
        raw_expectation = blended_base + self.residual_scale * residual_delta
        expectation = F.normalize(raw_expectation, p=2, dim=-1)

        return expectation.squeeze(0) if is_1d else expectation

    @torch.no_grad()
    def run_idle_cycle(
        self, intent_manifold: torch.Tensor, last_state: torch.Tensor
    ) -> AICSynthesisResult:
        """Run the autonomous post-response idle cycle and cache expectation_vector."""
        self.eval()
        t0 = time.perf_counter()

        expectation = self.forward(intent_manifold, last_state).detach()
        elapsed_ms = (time.perf_counter() - t0) * 1000.0

        self.expectation_vector = expectation.clone()
        self.cycle_count += 1

        intent_n = F.normalize(
            intent_manifold.detach().to(device=self.device, dtype=torch.float32).view(-1),
            p=2,
            dim=0,
        )
        state_n = F.normalize(
            last_state.detach().to(device=self.device, dtype=torch.float32).view(-1),
            p=2,
            dim=0,
        )

        intent_cos = float(
            F.cosine_similarity(expectation.unsqueeze(0), intent_n.unsqueeze(0)).item()
        )
        state_cos = float(
            F.cosine_similarity(expectation.unsqueeze(0), state_n.unsqueeze(0)).item()
        )

        intent_weight = self._last_intent_weight
        return AICSynthesisResult(
            cycle_count=self.cycle_count,
            expectation_vector=expectation.clone(),
            expectation_norm=float(torch.linalg.vector_norm(expectation).item()),
            intent_weight=intent_weight,
            state_weight=1.0 - intent_weight,
            intent_alignment_pct=max(0.0, min(1.0, intent_cos)) * 100.0,
            state_alignment_pct=max(0.0, min(1.0, state_cos)) * 100.0,
            latency_ms=elapsed_ms,
        )

    def reset(self) -> None:
        """Clear cached expectation vector when resetting a session."""
        self.expectation_vector = None
        self.cycle_count = 0
