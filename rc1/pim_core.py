"""PIMCore — Persistent Intent Manifold (RC-1).

Maintains a persistent 384-dimensional intent manifold tensor across turns and
updates it via a surprise-modulated Exponential Moving Average (EMA). When
surprise_entropy is high (off-topic noise), alpha drops sharply to protect the
locked core intent from corruption.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional, Tuple

import torch
import torch.nn.functional as F


@dataclass
class PIMUpdateResult:
    """Diagnostics returned after each PIMCore manifold update."""

    turn_count: int
    alpha: float
    manifold_norm: float
    manifold_shift: float
    anchor_retention_pct: float
    lock_mode: str
    intent_manifold: torch.Tensor
    last_state: torch.Tensor


class PIMCore:
    """Persistent Intent Manifold with dynamic surprise-gated EMA updates."""

    def __init__(
        self,
        embedding_dim: int = 384,
        base_alpha: float = 0.35,
        min_alpha: float = 0.01,
        surprise_sensitivity: float = 3.0,
        lock_threshold: float = 0.60,
        device: Optional[torch.device | str] = None,
    ) -> None:
        if not (0.0 < min_alpha <= base_alpha <= 1.0):
            raise ValueError("Expected 0 < min_alpha <= base_alpha <= 1.0")

        self.embedding_dim = embedding_dim
        self.base_alpha = base_alpha
        self.min_alpha = min_alpha
        self.surprise_sensitivity = surprise_sensitivity
        self.lock_threshold = lock_threshold
        self.device = torch.device(device) if device is not None else torch.device("cpu")

        self.intent_manifold: torch.Tensor = torch.zeros(
            embedding_dim, dtype=torch.float32, device=self.device
        )
        self.last_state: torch.Tensor = torch.zeros(
            embedding_dim, dtype=torch.float32, device=self.device
        )
        self.anchor_manifold: Optional[torch.Tensor] = None
        self.anchor_text: Optional[str] = None
        self.turn_count: int = 0
        self.initialized: bool = False

    def _prepare_vector(self, vec: torch.Tensor) -> torch.Tensor:
        tensor = vec.detach().to(device=self.device, dtype=torch.float32).view(-1)
        if tensor.shape[0] != self.embedding_dim:
            raise ValueError(
                f"Expected vector of dim {self.embedding_dim}, got {tensor.shape[0]}"
            )
        return F.normalize(tensor, p=2, dim=0)

    def compute_dynamic_alpha(self, surprise_entropy: float) -> float:
        """Compute dynamic EMA alpha modulated by surprise entropy in [0.0, 1.0].

        Low surprise  -> higher alpha (up to base_alpha) so intent evolves naturally.
        High surprise -> alpha decays toward min_alpha to lock the core goal against
                         off-topic perturbations.
        """
        clamped_surprise = max(0.0, min(1.0, float(surprise_entropy)))
        decay_factor = (1.0 - clamped_surprise) ** self.surprise_sensitivity
        alpha = self.min_alpha + (self.base_alpha - self.min_alpha) * decay_factor
        return float(alpha)

    def update(
        self,
        new_input_vec: torch.Tensor,
        surprise_entropy: float,
        raw_text: Optional[str] = None,
    ) -> PIMUpdateResult:
        """Update the persistent intent manifold using dynamic EMA."""
        normalized_input = self._prepare_vector(new_input_vec)
        self.turn_count += 1

        if not self.initialized:
            self.intent_manifold = normalized_input.clone()
            self.anchor_manifold = normalized_input.clone()
            self.anchor_text = raw_text
            self.last_state = normalized_input.clone()
            self.initialized = True

            return PIMUpdateResult(
                turn_count=self.turn_count,
                alpha=1.0,
                manifold_norm=float(torch.linalg.vector_norm(self.intent_manifold).item()),
                manifold_shift=0.0,
                anchor_retention_pct=100.0,
                lock_mode="ANCHORED (Core Goal Initialized)",
                intent_manifold=self.intent_manifold.clone(),
                last_state=self.last_state.clone(),
            )

        prev_manifold = self.intent_manifold.clone()
        alpha = self.compute_dynamic_alpha(surprise_entropy)

        # Dynamic EMA update on the unit hypersphere
        blended = (1.0 - alpha) * self.intent_manifold + alpha * normalized_input
        self.intent_manifold = F.normalize(blended, p=2, dim=0)
        self.last_state = normalized_input.clone()

        step_cos = float(
            F.cosine_similarity(prev_manifold.unsqueeze(0), self.intent_manifold.unsqueeze(0)).item()
        )
        manifold_shift = max(0.0, 1.0 - step_cos)

        assert self.anchor_manifold is not None
        anchor_cos = float(
            F.cosine_similarity(
                self.anchor_manifold.unsqueeze(0), self.intent_manifold.unsqueeze(0)
            ).item()
        )
        anchor_retention_pct = max(0.0, min(1.0, anchor_cos)) * 100.0

        if surprise_entropy > self.lock_threshold:
            lock_mode = "LOCKED (Off-Topic Damped)"
        elif surprise_entropy > 0.35:
            lock_mode = "DAMPED (Cautious Update)"
        else:
            lock_mode = "ADAPTIVE (Aligned Flow)"

        return PIMUpdateResult(
            turn_count=self.turn_count,
            alpha=alpha,
            manifold_norm=float(torch.linalg.vector_norm(self.intent_manifold).item()),
            manifold_shift=manifold_shift,
            anchor_retention_pct=anchor_retention_pct,
            lock_mode=lock_mode,
            intent_manifold=self.intent_manifold.clone(),
            last_state=self.last_state.clone(),
        )

    def get_state(self) -> Tuple[torch.Tensor, torch.Tensor]:
        """Return clones of (intent_manifold, last_state)."""
        return self.intent_manifold.clone(), self.last_state.clone()

    def reset(self) -> None:
        """Clear the persistent manifold to anchor a fresh goal."""
        self.intent_manifold.zero_()
        self.last_state.zero_()
        self.anchor_manifold = None
        self.anchor_text = None
        self.turn_count = 0
        self.initialized = False
