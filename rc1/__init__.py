"""Raphael Intelligence — RC-1 Cognitive Core Package (Phase 2 + Phase 3 Live Nerve).

Uses lazy attribute loading for PyTorch-backed Phase 2 modules so lightweight
Phase 3 services (e.g. `uvicorn rc1.server:app`) can boot even when `torch`
is not installed, while keeping `from rc1 import PRGEngine, ...` 100% compatible.
"""

from __future__ import annotations

from importlib import import_module
from typing import Any

_LAZY_EXPORTS = {
    "AICDaemon": ("rc1.aic_daemon", "AICDaemon"),
    "AICSynthesisResult": ("rc1.aic_daemon", "AICSynthesisResult"),
    "ArbiterNetwork": ("rc1.dsl_solver", "ArbiterNetwork"),
    "DSLSolveResult": ("rc1.dsl_solver", "DSLSolveResult"),
    "DSLSolver": ("rc1.dsl_solver", "DSLSolver"),
    "ProposerNetwork": ("rc1.dsl_solver", "ProposerNetwork"),
    "PIMCore": ("rc1.pim_core", "PIMCore"),
    "PIMUpdateResult": ("rc1.pim_core", "PIMUpdateResult"),
    "PRGEngine": ("rc1.prg_engine", "PRGEngine"),
    "PRGResult": ("rc1.prg_engine", "PRGResult"),
}

__all__ = list(_LAZY_EXPORTS.keys())


def __getattr__(name: str) -> Any:
    if name in _LAZY_EXPORTS:
        module_name, attr_name = _LAZY_EXPORTS[name]
        module = import_module(module_name)
        return getattr(module, attr_name)
    raise AttributeError(f"module 'rc1' has no attribute {name!r}")
