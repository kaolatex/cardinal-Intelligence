"""Raphael Intelligence — RC-1 (Phase 1) Interactive Terminal CLI.

Run from the project root via either:
    python rc1/main.py
    python -m rc1.main
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path
from typing import Any, Dict, Optional

# Ensure project root is on sys.path whether executed as `python rc1/main.py` or `python -m rc1.main`
_PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(_PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(_PROJECT_ROOT))

try:
    import torch
    from sentence_transformers import SentenceTransformer
except ModuleNotFoundError:
    _venv_py = (
        _PROJECT_ROOT / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    )
    if _venv_py.exists() and Path(sys.executable).resolve() != _venv_py.resolve():
        raise SystemExit(subprocess.call([str(_venv_py), str(Path(__file__).resolve()), *sys.argv[1:]]))
    raise

from rc1.aic_daemon import AICDaemon, AICSynthesisResult
from rc1.dsl_solver import DEFAULT_WEIGHTS_PATH, DSLSolveResult, DSLSolver
from rc1.pim_core import PIMCore, PIMUpdateResult
from rc1.prg_engine import PRGEngine, PRGResult

MODEL_NAME = "paraphrase-multilingual-MiniLM-L12-v2"
EMBEDDING_DIM = 384


def _configure_console_utf8() -> None:
    """Ensure UTF-8 I/O on Windows terminals so Thai text prints cleanly."""
    for stream in (sys.stdout, sys.stderr, sys.stdin):
        reconfigure = getattr(stream, "reconfigure", None)
        if callable(reconfigure):
            try:
                reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def _select_device() -> torch.device:
    """Select CUDA only if available and compatible with the current GPU."""
    if torch.cuda.is_available():
        try:
            probe = torch.zeros(1, device="cuda")
            _ = (probe + 1.0).item()
            return torch.device("cuda")
        except Exception:
            pass
    return torch.device("cpu")


class _Style:
    """Minimal ANSI color helpers (disabled automatically if NO_COLOR is set)."""

    ENABLED = os.environ.get("NO_COLOR") is None
    RESET = "\033[0m" if ENABLED else ""
    BOLD = "\033[1m" if ENABLED else ""
    DIM = "\033[2m" if ENABLED else ""
    CYAN = "\033[96m" if ENABLED else ""
    GREEN = "\033[92m" if ENABLED else ""
    YELLOW = "\033[93m" if ENABLED else ""
    RED = "\033[91m" if ENABLED else ""
    MAGENTA = "\033[95m" if ENABLED else ""
    BLUE = "\033[94m" if ENABLED else ""


class RaphaelRC1:
    """Orchestrator connecting PRGEngine -> PIMCore -> DSLSolver -> AICDaemon."""

    def __init__(
        self,
        model_name: str = MODEL_NAME,
        device: Optional[torch.device | str] = None,
        moderate_threshold: float = 0.35,
        high_surprise_threshold: float = 0.60,
        dsl_weights_path: Path | str = DEFAULT_WEIGHTS_PATH,
        dsl_max_steps: int = 8,
        dsl_threshold: float = 0.15,
    ) -> None:
        self.device = torch.device(device) if device is not None else _select_device()
        self.model_name = model_name
        self.high_surprise_threshold = high_surprise_threshold
        self.moderate_threshold = moderate_threshold
        self.dsl_max_steps = dsl_max_steps
        self.dsl_threshold = dsl_threshold

        self.encoder = SentenceTransformer(model_name, device=str(self.device))
        self.prg_engine = PRGEngine(
            moderate_threshold=moderate_threshold,
            high_surprise_threshold=high_surprise_threshold,
        )
        self.pim_core = PIMCore(
            embedding_dim=EMBEDDING_DIM,
            lock_threshold=high_surprise_threshold,
            device=self.device,
        )
        self.dsl_solver = DSLSolver(
            embedding_dim=EMBEDDING_DIM,
            device=self.device,
        )
        self.dsl_solver.load_weights(dsl_weights_path)
        self.aic_daemon = AICDaemon(
            embedding_dim=EMBEDDING_DIM,
            device=self.device,
        )

    @torch.no_grad()
    def encode(self, text: str) -> torch.Tensor:
        """Encode Thai/multilingual text into a normalized 384-dim PyTorch tensor."""
        vec = self.encoder.encode(
            text,
            convert_to_tensor=True,
            normalize_embeddings=True,
            show_progress_bar=False,
        )
        return vec.detach().to(device=self.device, dtype=torch.float32).view(-1)

    def generate_response(
        self, user_text: str, prg: PRGResult, pim: PIMUpdateResult
    ) -> str:
        """Generate a Phase 1 rule-based response driven by PRG surprise level."""
        anchor = self.pim_core.anchor_text or user_text

        if prg.is_cold_start:
            return (
                f"รับทราบเป้าหมายหลักแล้วครับ ระบบล็อกเจตนาตั้งต้นไว้ที่: "
                f"\"{anchor}\" สามารถพิมพ์รายละเอียดหรือคำถามต่อเนื่องได้เลยครับ"
            )

        if prg.surprise_entropy > self.high_surprise_threshold:
            return (
                f"ขอทักท้วงเล็กน้อยครับ! ข้อความนี้มีค่า Surprise สูงถึง "
                f"{prg.surprise_entropy:.4f} (Resonance เหลือเพียง {prg.resonance_score:.2f}%) "
                f"ดูเหมือนคุณกำลังเปลี่ยนเรื่องออกจากเป้าหมายหลักที่ล็อกไว้: \"{anchor}\"\n"
                f"   PIM-Core จึงลดค่า alpha ลงเหลือ {pim.alpha:.4f} เพื่อป้องกันเป้าหมายหลักเสียหาย "
                f"— ต้องการคุยต่อในเป้าหมายเดิม หรือพิมพ์ /reset เพื่อเริ่มเป้าหมายใหม่ครับ?"
            )

        if prg.surprise_entropy > self.moderate_threshold:
            return (
                f"รับทราบมุมมองเพิ่มเติมครับ (Surprise: {prg.surprise_entropy:.4f} | "
                f"Resonance: {prg.resonance_score:.2f}%) ข้อความนี้เริ่มขยายขอบเขตออกเล็กน้อย "
                f"ระบบปรับอัปเดต Manifold อย่างระมัดระวัง (alpha={pim.alpha:.4f}) "
                f"โดยยังคงยึดโยงกับเป้าหมายหลัก: \"{anchor}\""
            )

        return (
            f"เข้าใจชัดเจนครับ! ข้อความของคุณสอดคล้องกับทิศทางที่คาดการณ์ไว้สูงมาก "
            f"(Resonance: {prg.resonance_score:.2f}% | Surprise: {prg.surprise_entropy:.4f}) "
            f"ระบบหลอมรวมบริบทใหม่เข้าสู่เป้าหมายหลักอย่างราบรื่น (alpha={pim.alpha:.4f})"
        )

    def _print_prg_log(self, prg: PRGResult) -> None:
        if prg.surprise_entropy > self.high_surprise_threshold:
            color = _Style.RED
        elif prg.surprise_entropy > self.moderate_threshold:
            color = _Style.YELLOW
        else:
            color = _Style.GREEN

        print(
            f"{color}{_Style.BOLD}[PRG-Engine]{_Style.RESET} "
            f"CosineSim={prg.cosine_similarity:+.4f} | "
            f"Resonance={prg.resonance_score:6.2f}% | "
            f"Surprise={prg.surprise_entropy:.4f} | "
            f"Status={color}{prg.gate_status}{_Style.RESET}"
        )

    def _print_pim_log(self, pim: PIMUpdateResult) -> None:
        print(
            f"{_Style.CYAN}{_Style.BOLD}[PIM-Core]  {_Style.RESET} "
            f"Turn={pim.turn_count:02d} | "
            f"DynamicAlpha={pim.alpha:.4f} | "
            f"Shift={pim.manifold_shift:.5f} | "
            f"AnchorRetention={pim.anchor_retention_pct:6.2f}% | "
            f"Norm={pim.manifold_norm:.4f} | "
            f"Mode={pim.lock_mode}"
        )

    def _print_dsl_log(self, dsl: DSLSolveResult) -> None:
        if dsl.status == "CONVERGED":
            status_color = _Style.GREEN
        elif dsl.status == "PLATEAU":
            status_color = _Style.YELLOW
        else:
            status_color = _Style.RED

        energy_chain = " -> ".join(f"{e:.3f}" for e in dsl.energy_history)
        print(
            f"{_Style.BLUE}{_Style.BOLD}[DSL-Solver]{_Style.RESET} "
            f"Steps={dsl.steps_used:02d}/{dsl.max_steps:02d} | "
            f"Energy: {energy_chain} | "
            f"Status={status_color}{dsl.status}{_Style.RESET} | "
            f"Time={dsl.latency_ms:.2f}ms"
        )

    def _print_aic_log(self, aic: AICSynthesisResult) -> None:
        preview = ", ".join(f"{v:+.3f}" for v in aic.expectation_vector[:4].tolist())
        print(
            f"{_Style.MAGENTA}{_Style.BOLD}[AIC-Daemon]{_Style.RESET} "
            f"IdleCycle={aic.cycle_count:02d} | "
            f"Shape={tuple(aic.expectation_vector.shape)} | "
            f"Weights(Intent={aic.intent_weight:.2f}, State={aic.state_weight:.2f}) | "
            f"IntentAlign={aic.intent_alignment_pct:6.2f}% | "
            f"Time={aic.latency_ms:.2f}ms | "
            f"Vec[:4]=[{preview}] -> READY"
        )

    def process_turn(self, user_text: str, verbose: bool = True) -> Dict[str, Any]:
        """Run one complete RC-1 Phase 2 cognitive cycle for `user_text`."""
        new_input_vec = self.encode(user_text)

        # 1. Predictive Resonance Gate: evaluate surprise vs prior expectation
        prg_result = self.prg_engine.evaluate(
            new_input_vec=new_input_vec,
            expectation_vector=self.aic_daemon.expectation_vector,
        )
        if verbose:
            self._print_prg_log(prg_result)

        # 2. Persistent Intent Manifold: dynamic surprise-gated EMA update
        pim_result = self.pim_core.update(
            new_input_vec=new_input_vec,
            surprise_entropy=prg_result.surprise_entropy,
            raw_text=user_text,
        )
        if verbose:
            self._print_pim_log(pim_result)

        # 3. Dialectic Synthesis Loop: iteratively refine thought vector via Proposer <-> Arbiter
        dsl_result = self.dsl_solver.solve(
            input_vec=new_input_vec,
            intent_manifold=pim_result.intent_manifold,
            surprise_entropy=prg_result.surprise_entropy,
            max_steps=self.dsl_max_steps,
            threshold=self.dsl_threshold,
        )
        if verbose:
            self._print_dsl_log(dsl_result)

        # 4. Generate and present response based on surprise level
        response = self.generate_response(user_text, prg_result, pim_result)
        if verbose:
            print(f"\n{_Style.BOLD}Raphael RC-1 >{_Style.RESET} {response}\n")

        # 5. Autonomous Idle Cortex: synthesize next expectation from refined DSL thought
        aic_result = self.aic_daemon.run_idle_cycle(
            intent_manifold=pim_result.intent_manifold,
            last_state=dsl_result.final_thought_vec,
        )
        if verbose:
            self._print_aic_log(aic_result)
            print(f"{_Style.DIM}{'-' * 78}{_Style.RESET}")

        return {
            "prg": prg_result,
            "pim": pim_result,
            "dsl": dsl_result,
            "aic": aic_result,
            "response": response,
        }

    def reset(self) -> None:
        """Reset PIMCore, DSLSolver telemetry, and AICDaemon to begin a new core intent."""
        self.pim_core.reset()
        self.dsl_solver.reset()
        self.aic_daemon.reset()


def _print_banner(brain: RaphaelRC1) -> None:
    dsl_state = (
        f"LOADED ({Path(brain.dsl_solver.weights_path).name})"
        if brain.dsl_solver.weights_loaded and brain.dsl_solver.weights_path
        else "UNTRAINED (run rc1/train_dsl.py)"
    )
    print("=" * 78)
    print(f"{_Style.BOLD}  RAPHAEL INTELLIGENCE — RC-1 COGNITIVE ARCHITECTURE (Phase 2){_Style.RESET}")
    print("=" * 78)
    print(f"  Encoder Model : {brain.model_name} ({EMBEDDING_DIM}-dim)")
    print(f"  Device        : {brain.device}")
    print(f"  Surprise Gate : Moderate > {brain.moderate_threshold:.2f} | Alert > {brain.high_surprise_threshold:.2f}")
    print(f"  DSL-Solver    : {dsl_state} | MaxSteps={brain.dsl_max_steps} | Threshold<{brain.dsl_threshold:.2f}")
    print("  Commands      : /status (ดูสถานะสมอง) | /reset (ล้างเป้าหมาย) | /exit (ออก)")
    print("=" * 78)
    print("พิมพ์ข้อความแรกเพื่อตั้งค่าเป้าหมายหลัก (Core Intent Manifold)...\n")


def _print_status(brain: RaphaelRC1) -> None:
    pim = brain.pim_core
    dsl = brain.dsl_solver
    aic = brain.aic_daemon
    anchor_str = pim.anchor_text if pim.anchor_text else "(ยังไม่ตั้งเป้าหมายหลัก)"
    exp_ready = (
        f"READY (Cycle {aic.cycle_count}, Norm={torch.linalg.vector_norm(aic.expectation_vector):.4f})"
        if aic.expectation_vector is not None
        else "NOT_INITIALIZED"
    )
    dsl_weights = (
        f"LOADED ({Path(dsl.weights_path).name})"
        if dsl.weights_loaded and dsl.weights_path
        else "NOT_LOADED"
    )
    if dsl.last_result is not None:
        lr = dsl.last_result
        dsl_last = (
            f"Steps={lr.steps_used:02d}/{lr.max_steps:02d}, "
            f"Energy={lr.initial_energy:.3f}->{lr.final_energy:.3f}, "
            f"Status={lr.status}"
        )
    else:
        dsl_last = "IDLE (ยังไม่มีรอบการคิด)"

    print(f"\n{_Style.BOLD}--- RC-1 Brain Status (Phase 2) ---{_Style.RESET}")
    print(f"  Turns Processed : {pim.turn_count}")
    print(f"  Locked Goal     : {anchor_str}")
    print(f"  Manifold Dim    : {tuple(pim.intent_manifold.shape)}")
    print(f"  Manifold Norm   : {float(torch.linalg.vector_norm(pim.intent_manifold).item()):.4f}")
    print(f"  DSL Weights     : {dsl_weights} (Total Solves: {dsl.solve_count})")
    print(f"  DSL Last Cycle  : {dsl_last}")
    print(f"  AIC Expectation : {exp_ready}")
    print("-" * 78)


def run_cli() -> None:
    """Start the continuous interactive CLI session."""
    _configure_console_utf8()
    print(f"กำลังโหลดโมเดลภาษา {MODEL_NAME} ...")
    brain = RaphaelRC1()
    _print_banner(brain)

    while True:
        try:
            user_text = input(f"{_Style.BOLD}You > {_Style.RESET}").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nปิดการทำงาน Raphael RC-1 เรียบร้อยครับ")
            break

        if not user_text:
            continue

        cmd = user_text.lower()
        if cmd in {"/exit", "exit", "quit", "/quit"}:
            print("ปิดการทำงาน Raphael RC-1 เรียบร้อยครับ")
            break
        if cmd == "/reset":
            brain.reset()
            print(
                f"{_Style.YELLOW}รีเซ็ต PIM-Core, DSL-Solver และ AIC-Daemon แล้วครับ "
                f"พิมพ์ข้อความถัดไปเพื่อตั้งเป้าหมายหลักใหม่ได้เลย{_Style.RESET}\n"
            )
            continue
        if cmd == "/status":
            _print_status(brain)
            continue
        if cmd == "/help":
            print("คำสั่งที่ใช้ได้: /status | /reset | /exit\n")
            continue

        brain.process_turn(user_text, verbose=True)


if __name__ == "__main__":
    run_cli()
