"""PRGEngine — Predictive Resonance Gate (RC-1).

Computes semantic resonance (0-100%) and surprise entropy (0.0-1.0) between an
incoming input embedding (`new_input_vec`) and the proactive `expectation_vector`
synthesized by AICDaemon.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

import torch
import torch.nn.functional as F


@dataclass
class PRGResult:
    """Output metrics from the Predictive Resonance Gate."""

    cosine_similarity: float
    resonance_score: float  # 0.0 to 100.0 (%)
    surprise_entropy: float  # 0.0 to 1.0
    gate_status: str
    is_cold_start: bool = False


class PRGEngine:
    """Evaluates predictive resonance and surprise entropy for each turn."""

    def __init__(
        self,
        moderate_threshold: float = 0.35,
        high_surprise_threshold: float = 0.60,
    ) -> None:
        if not (0.0 <= moderate_threshold < high_surprise_threshold <= 1.0):
            raise ValueError(
                "Expected 0.0 <= moderate_threshold < high_surprise_threshold <= 1.0"
            )
        self.moderate_threshold = moderate_threshold
        self.high_surprise_threshold = high_surprise_threshold

    def evaluate(
        self,
        new_input_vec: torch.Tensor,
        expectation_vector: Optional[torch.Tensor],
    ) -> PRGResult:
        """Compare `new_input_vec` against `expectation_vector`.

        Mapping:
            raw_cos          = cosine_similarity(new_input_vec, expectation_vector) in [-1, 1]
            clamped_sim      = clamp(raw_cos, 0.0, 1.0)
            resonance_score  = clamped_sim * 100.0         (0% - 100%)
            surprise_entropy = 1.0 - clamped_sim           (0.0 - 1.0)
        """
        if expectation_vector is None:
            return PRGResult(
                cosine_similarity=1.0,
                resonance_score=100.0,
                surprise_entropy=0.0,
                gate_status="COLD_START_ANCHOR",
                is_cold_start=True,
            )

        vec_in = F.normalize(new_input_vec.detach().float().view(-1), p=2, dim=0)
        vec_exp = F.normalize(
            expectation_vector.detach().to(vec_in.device).float().view(-1), p=2, dim=0
        )

        if vec_in.shape != vec_exp.shape:
            raise ValueError(
                f"Dimension mismatch: input {tuple(vec_in.shape)} vs "
                f"expectation {tuple(vec_exp.shape)}"
            )

        raw_cos = float(
            F.cosine_similarity(vec_in.unsqueeze(0), vec_exp.unsqueeze(0)).item()
        )
        clamped_sim = max(0.0, min(1.0, raw_cos))
        resonance_score = clamped_sim * 100.0
        surprise_entropy = 1.0 - clamped_sim

        if surprise_entropy > self.high_surprise_threshold:
            gate_status = "SURPRISE_ALERT (Topic Divergence)"
        elif surprise_entropy > self.moderate_threshold:
            gate_status = "MODERATE_DRIFT (Nuance Shift)"
        else:
            gate_status = "HIGH_RESONANCE (On-Target)"

        return PRGResult(
            cosine_similarity=raw_cos,
            resonance_score=resonance_score,
            surprise_entropy=surprise_entropy,
            gate_status=gate_status,
            is_cold_start=False,
        )
