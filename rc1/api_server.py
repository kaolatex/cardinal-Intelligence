r"""Cardinal Intelligence (RC-1) FastAPI Cognitive Bridge.

Exposes the PyTorch RC-1 Core (PRG-Engine -> PIM-Core -> DSL-Solver -> AIC-Daemon)
and optional BROCA-BRIDGE 7B (Ollama) streaming for the /cortex Spatial Whiteboard.

Run from the project root:
    .\.venv\Scripts\python.exe -m uvicorn rc1.api_server:app --host 0.0.0.0 --port 8000 --reload
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import math
import os
import sys
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, AsyncIterator, Dict, List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, Field

_PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(_PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(_PROJECT_ROOT))

load_dotenv(_PROJECT_ROOT / ".env", override=False)

from rc1.broca_client import BrocaBridgeClient, BrocaError


def _env_bool(name: str, default: bool = True) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _parse_cors_origins() -> List[str]:
    raw = os.getenv(
        "CORS_ALLOW_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    )
    origins = [o.strip() for o in raw.split(",") if o.strip()]
    return origins or ["http://localhost:3000", "http://127.0.0.1:3000"]


DEFAULT_CORS_ORIGIN_REGEX = (
    r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$"
    r"|^https://([a-zA-Z0-9-]+\.)*vercel\.app$"
    r"|^https://([a-zA-Z0-9-]+\.)*trycloudflare\.com$"
)


class CortexCycleRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=8000)
    gate_threshold: float = Field(default=0.15, ge=0.03, le=0.50)
    max_dsl_iterations: int = Field(default=8, ge=1, le=8)
    surprise_lock_threshold: float = Field(default=0.60, ge=0.25, le=0.95)
    stream_broca: bool = True


class _BridgeState:
    def __init__(self) -> None:
        self.broca = BrocaBridgeClient()
        self.rc1_brain: Any = None
        self.rc1_enabled: bool = _env_bool("RAPHAEL_ENABLE_RC1_CORE", True)
        self.rc1_error: Optional[str] = None
        self.rc1_lock = asyncio.Lock()


state = _BridgeState()


def _init_rc1_brain_sync() -> Any:
    from rc1.main import RaphaelRC1

    return RaphaelRC1()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if state.rc1_enabled:
        try:
            state.rc1_brain = await asyncio.to_thread(_init_rc1_brain_sync)
            state.rc1_error = None
        except Exception as exc:
            state.rc1_brain = None
            state.rc1_error = str(exc)
    yield
    await state.broca.close()


app = FastAPI(
    title="Cardinal Intelligence (RC-1) Spatial Cortex Bridge",
    version="0.4.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_parse_cors_origins(),
    allow_origin_regex=os.getenv("CORS_ALLOW_ORIGIN_REGEX", DEFAULT_CORS_ORIGIN_REGEX),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _format_sse(event: str, data: Dict[str, Any]) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def _tensor_to_matrix_and_previews(
    input_vec: Any,
    pim_vec: Any,
    dsl_vec: Any,
    aic_vec: Any,
) -> tuple[List[List[float]], Dict[str, List[float]], Dict[str, float]]:
    import torch

    def _slice8(t: Any) -> List[float]:
        return [round(float(x), 4) for x in t.detach().cpu().view(-1)[:8].tolist()]

    def _norm(t: Any) -> float:
        return round(float(torch.linalg.vector_norm(t.detach().cpu().view(-1)).item()), 4)

    blended = (0.5 * pim_vec.detach().cpu().view(-1)[:72] + 0.5 * dsl_vec.detach().cpu().view(-1)[:72])
    # Map unit-hypersphere components (~[-0.25, 0.25]) cleanly into [0.0, 1.0] for 6x12 heatmap
    scaled = torch.clamp((blended + 0.18) / 0.36, 0.0, 1.0).tolist()
    matrix = [
        [round(float(scaled[r * 12 + c]), 3) for c in range(12)]
        for r in range(6)
    ]
    previews = {
        "input": _slice8(input_vec),
        "pim": _slice8(pim_vec),
        "dsl": _slice8(dsl_vec),
        "aic": _slice8(aic_vec),
    }
    norms = {
        "input": _norm(input_vec),
        "pim": _norm(pim_vec),
        "dsl": _norm(dsl_vec),
        "aic": _norm(aic_vec),
    }
    return matrix, previews, norms


def _run_real_rc1_sync(req: CortexCycleRequest) -> Dict[str, Any]:
    brain = state.rc1_brain
    brain.prg_engine.high_surprise_threshold = req.surprise_lock_threshold
    brain.prg_engine.moderate_threshold = min(0.35, max(0.05, req.surprise_lock_threshold - 0.05))
    brain.pim_core.lock_threshold = req.surprise_lock_threshold

    t0 = time.perf_counter()
    input_vec = brain.encode(req.prompt)
    prg = brain.prg_engine.evaluate(
        new_input_vec=input_vec,
        expectation_vector=brain.aic_daemon.expectation_vector,
    )
    pim = brain.pim_core.update(
        new_input_vec=input_vec,
        surprise_entropy=prg.surprise_entropy,
        raw_text=req.prompt,
    )
    dsl = brain.dsl_solver.solve(
        input_vec=input_vec,
        intent_manifold=pim.intent_manifold,
        surprise_entropy=prg.surprise_entropy,
        max_steps=req.max_dsl_iterations,
        threshold=req.gate_threshold,
    )
    aic = brain.aic_daemon.run_idle_cycle(
        intent_manifold=pim.intent_manifold,
        last_state=dsl.final_thought_vec,
    )
    total_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    matrix, previews, norms = _tensor_to_matrix_and_previews(
        input_vec=input_vec,
        pim_vec=pim.intent_manifold,
        dsl_vec=dsl.final_thought_vec,
        aic_vec=aic.expectation_vector,
    )
    anchor_text = brain.pim_core.anchor_text or req.prompt

    return {
        "source": "rc1-pytorch",
        "total_ms": total_ms,
        "prg": {
            "cosine_similarity": round(float(prg.cosine_similarity), 4),
            "resonance_score": round(float(prg.resonance_score), 2),
            "surprise_entropy": round(float(prg.surprise_entropy), 4),
            "gate_status": str(prg.gate_status),
            "is_cold_start": bool(prg.is_cold_start),
        },
        "pim": {
            "turn_count": int(pim.turn_count),
            "alpha": round(float(pim.alpha), 4),
            "manifold_norm": round(float(pim.manifold_norm), 4),
            "manifold_shift": round(float(pim.manifold_shift), 5),
            "anchor_retention_pct": round(float(pim.anchor_retention_pct), 2),
            "lock_mode": str(pim.lock_mode),
            "anchor_text": anchor_text,
        },
        "dsl": {
            "steps_used": int(dsl.steps_used),
            "max_steps": int(dsl.max_steps),
            "threshold": round(float(dsl.threshold), 4),
            "energy_history": [round(float(e), 4) for e in dsl.energy_history],
            "initial_energy": round(float(dsl.initial_energy), 4),
            "final_energy": round(float(dsl.final_energy), 4),
            "status": str(dsl.status),
            "latency_ms": round(float(dsl.latency_ms), 2),
        },
        "aic": {
            "cycle_count": int(aic.cycle_count),
            "expectation_norm": round(float(aic.expectation_norm), 4),
            "intent_weight": round(float(aic.intent_weight), 4),
            "state_weight": round(float(aic.state_weight), 4),
            "intent_alignment_pct": round(float(aic.intent_alignment_pct), 2),
            "latency_ms": round(float(aic.latency_ms), 2),
        },
        "vector_matrix": matrix,
        "vectors": previews,
        "vector_norms": norms,
    }


def _synthesize_lightweight_telemetry(req: CortexCycleRequest) -> Dict[str, Any]:
    """Deterministic fallback telemetry when RAPHAEL_ENABLE_RC1_CORE=false."""
    digest = hashlib.sha256(req.prompt.encode("utf-8")).digest()
    raw_s = digest[0] / 255.0
    surprise = round(0.08 + raw_s * 0.42, 4)
    lower = req.prompt.lower()
    if any(k in lower for k in ("food", "movie", "กิน", "หนัง", "แมว", "อากาศ")):
        surprise = 0.86
    elif any(k in lower for k in ("paradox", "ขัดแย้ง", "ย้อนแย้ง", "พร้อมกัน")):
        surprise = 0.44

    resonance = round(max(5.0, min(99.5, (1.0 - surprise) * 100.0)), 2)
    alpha = round(0.01 + (0.35 - 0.01) * ((1.0 - surprise) ** 3.0), 4)
    lock_mode = "LOCKED" if surprise > req.surprise_lock_threshold else "ADAPTIVE"

    steps = min(req.max_dsl_iterations, 7 if surprise > 0.35 else 3)
    history: List[float] = []
    cur_e = 0.68 if surprise > 0.35 else 0.49
    for idx in range(1, steps + 1):
        decay = 0.42 if idx < steps else 0.28
        cur_e = max(0.06, round(cur_e - decay * (cur_e - req.gate_threshold * 0.72), 4))
        history.append(cur_e)
    final_e = history[-1]
    dsl_status = "CONVERGED" if final_e < req.gate_threshold else "MAX_STEPS"

    def _preview(offset: int) -> List[float]:
        return [round(((digest[(offset + i) % 32] / 255.0) - 0.5) * 0.32, 4) for i in range(8)]

    matrix = [
        [round(0.18 + 0.72 * (0.5 + 0.5 * math.sin((r * 12 + c + digest[c % 32]) * 0.29)), 3) for c in range(12)]
        for r in range(6)
    ]
    return {
        "source": "rc1-bridge-sim",
        "total_ms": 24.5,
        "prg": {
            "cosine_similarity": round(1.0 - surprise, 4),
            "resonance_score": resonance,
            "surprise_entropy": surprise,
            "gate_status": "HIGH_SURPRISE" if surprise > req.surprise_lock_threshold else "RESONANT",
            "is_cold_start": False,
        },
        "pim": {
            "turn_count": 1,
            "alpha": alpha,
            "manifold_norm": 1.0,
            "manifold_shift": round(alpha * 0.14, 5),
            "anchor_retention_pct": round(100.0 - alpha * 18.0, 2),
            "lock_mode": lock_mode,
            "anchor_text": req.prompt[:96],
        },
        "dsl": {
            "steps_used": steps,
            "max_steps": req.max_dsl_iterations,
            "threshold": round(req.gate_threshold, 4),
            "energy_history": history,
            "initial_energy": history[0],
            "final_energy": final_e,
            "status": dsl_status,
            "latency_ms": 11.4,
        },
        "aic": {
            "cycle_count": 1,
            "expectation_norm": 1.0,
            "intent_weight": 0.75,
            "state_weight": 0.25,
            "intent_alignment_pct": round(96.0 - surprise * 18.0, 2),
            "latency_ms": 4.2,
        },
        "vector_matrix": matrix,
        "vectors": {
            "input": _preview(0),
            "pim": _preview(8),
            "dsl": _preview(16),
            "aic": _preview(24),
        },
        "vector_norms": {"input": 1.0, "pim": 1.0, "dsl": 1.0, "aic": 1.0},
    }


def _build_raphael_fallback_reply(prompt: str, telemetry: Dict[str, Any]) -> str:
    prg = telemetry["prg"]
    pim = telemetry["pim"]
    dsl = telemetry["dsl"]
    surprise = float(prg["surprise_entropy"])
    res = float(prg["resonance_score"])
    alpha = float(pim["alpha"])
    final_e = float(dsl["final_energy"])
    steps = int(dsl["steps_used"])
    anchor = str(pim["anchor_text"])

    if surprise > 0.60:
        return (
            f"แจ้งเตือน: ตรวจพบค่า Surprise Entropy สูง ({surprise:.3f} | Resonance {res:.1f}%) — "
            f"ระบบ PIM-Core ปรับโหมด {pim['lock_mode']} (α={alpha:.4f}) เพื่อตรึงเป้าหมายหลัก \"{anchor}\"\n"
            f"คำตอบ: วิเคราะห์ข้อมูลใหม่ภายใต้กรอบเดิมเสร็จสิ้น (DSL {steps} รอบ, E={final_e:.3f})\n"
            f"ข้อเสนอแนะ: ดำเนินการต่อบนเจตนาหลักเดิม หรือกด Reset RC-1 Memory เพื่อกำหนดจุดศูนย์กลางใหม่"
        )
    return (
        f"คำตอบ: [RC-1 {telemetry['source']} | Res={res:.1f}% | s_t={surprise:.3f} | α={alpha:.4f}]\n"
        f"การวิเคราะห์: DSL-Solver กลั่นกรองความคิดผ่าน {steps}/{dsl['max_steps']} รอบจนถึงสถานะ {dsl['status']} "
        f"(Logic Energy = {final_e:.4f} < {dsl['threshold']:.3f})\n"
        f"แผนปฏิบัติการ: บริบท \"{prompt[:64]}\" พร้อมส่งต่อสู่ BROCA-BRIDGE และ AIC-Daemon เพื่อคาดการณ์รอบถัดไป"
    )


async def _compute_telemetry(req: CortexCycleRequest) -> Dict[str, Any]:
    if state.rc1_brain is not None:
        async with state.rc1_lock:
            return await asyncio.to_thread(_run_real_rc1_sync, req)
    return _synthesize_lightweight_telemetry(req)


@app.get("/health")
async def health_check() -> JSONResponse:
    ollama_health = await state.broca.check_health()
    brain = state.rc1_brain
    rc1_loaded = brain is not None
    overall_online = rc1_loaded or (ollama_health.reachable and ollama_health.model_ready)

    payload = {
        "status": "online" if overall_online else "degraded",
        "server": {
            "name": "cardinal-rc1-api-bridge",
            "version": "0.4.0",
            "status": "online",
        },
        "rc1": {
            "enabled": state.rc1_enabled,
            "loaded": rc1_loaded,
            "dsl_weights_loaded": bool(brain.dsl_solver.weights_loaded) if rc1_loaded else False,
            "device": str(brain.device) if rc1_loaded else None,
            "turn_count": int(brain.pim_core.turn_count) if rc1_loaded else 0,
            "anchor_text": brain.pim_core.anchor_text if rc1_loaded else None,
            "error": state.rc1_error,
        },
        "ollama": ollama_health.to_dict(),
    }
    return JSONResponse(content=payload, status_code=200)


@app.post("/api/cortex/reset")
async def reset_cortex_memory() -> Dict[str, Any]:
    if state.rc1_brain is None:
        return {"ok": True, "detail": "RC-1 bridge running in lightweight mode (nothing to reset)."}
    async with state.rc1_lock:
        state.rc1_brain.reset()
    return {"ok": True, "detail": "RC-1 cognitive state reset."}


def _build_broca_messages(prompt: str, telemetry: Dict[str, Any]) -> List[Dict[str, str]]:
    """Keep user prompt clean so Modelfile.raphael stays the sole system message."""
    _ = telemetry  # Telemetry is streamed separately via SSE `event: telemetry`
    return [{"role": "user", "content": prompt}]


@app.post("/api/cortex/cycle")
async def run_cortex_cycle(req: CortexCycleRequest) -> Dict[str, Any]:
    t0 = time.perf_counter()
    telemetry = await _compute_telemetry(req)
    reply_source = "rc1-fallback"
    reply = ""

    if req.stream_broca:
        health = await state.broca.check_health()
        if health.reachable and health.model_ready:
            try:
                res = await state.broca.chat(
                    messages=_build_broca_messages(req.prompt, telemetry)
                )
                reply = res["reply"]
                reply_source = f"ollama:{res['model']}"
            except BrocaError:
                reply = ""

    if not reply:
        reply = _build_raphael_fallback_reply(req.prompt, telemetry)

    total_latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    return {
        "telemetry": telemetry,
        "reply": reply,
        "source": reply_source,
        "total_latency_ms": total_latency_ms,
    }


@app.post("/api/cortex/stream")
async def stream_cortex_cycle(req: CortexCycleRequest) -> StreamingResponse:
    async def event_generator() -> AsyncIterator[str]:
        t0 = time.perf_counter()
        telemetry = await _compute_telemetry(req)
        yield _format_sse("telemetry", telemetry)

        collected: List[str] = []
        source = "rc1-fallback"

        if req.stream_broca:
            health = await state.broca.check_health()
            if health.reachable and health.model_ready:
                try:
                    async for chunk in state.broca.stream_chat(
                        messages=_build_broca_messages(req.prompt, telemetry)
                    ):
                        if chunk.delta:
                            collected.append(chunk.delta)
                            yield _format_sse("token", {"delta": chunk.delta, "done": False})
                    source = f"ollama:{health.target_model}"
                except BrocaError:
                    collected.clear()

        if not collected:
            fallback_text = _build_raphael_fallback_reply(req.prompt, telemetry)
            for idx in range(0, len(fallback_text), 4):
                delta = fallback_text[idx : idx + 4]
                collected.append(delta)
                yield _format_sse("token", {"delta": delta, "done": False})
                await asyncio.sleep(0.012)

        total_latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        yield _format_sse(
            "done",
            {
                "done": True,
                "source": source,
                "full_text": "".join(collected),
                "total_latency_ms": total_latency_ms,
            },
        )

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
