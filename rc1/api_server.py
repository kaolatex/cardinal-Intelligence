r"""Cardinal Intelligence (RC-1) FastAPI Cognitive Bridge.

Exposes the PyTorch RC-1 Core (PRG-Engine -> PIM-Core -> DSL-Solver -> AIC-Daemon)
and BROCA-BRIDGE 7B (Ollama) streaming with full 384-d vector telemetry, per-step
DSL dialectic trace, and live parameter synchronization for `/cortex`.

Run from the project root:
    .\.venv\Scripts\python.exe -m uvicorn rc1.api_server:app --host 0.0.0.0 --port 8000
"""

from __future__ import annotations

import asyncio
import json
import os
import sys
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, AsyncIterator, Dict, List, Optional, Tuple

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
from rc1.dsl_solver import DSLSolveResult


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


class CortexTunersUpdate(BaseModel):
    gate_threshold: float = Field(default=0.15, ge=0.03, le=0.50)
    max_dsl_iterations: int = Field(default=8, ge=1, le=8)
    surprise_lock_threshold: float = Field(default=0.60, ge=0.25, le=0.95)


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


DEFAULT_BROCA_OPTIONS: Dict[str, Any] = {
    "num_ctx": int(os.getenv("OLLAMA_NUM_CTX", "2048")),
}


async def _warmup_broca_background() -> None:
    """Pre-warm raphael-broca in Ollama memory so the first user prompt streams fast."""
    try:
        health = await state.broca.check_health()
        if health.reachable and health.model_ready:
            await state.broca.chat(
                messages=[{"role": "user", "content": "ping"}],
                options={**DEFAULT_BROCA_OPTIONS, "num_predict": 1},
            )
    except Exception:
        # Warmup is best-effort; live requests will still work normally
        pass


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if state.rc1_enabled:
        try:
            state.rc1_brain = await asyncio.to_thread(_init_rc1_brain_sync)
            state.rc1_error = None
        except Exception as exc:
            state.rc1_brain = None
            state.rc1_error = str(exc)
    warmup_task = asyncio.create_task(_warmup_broca_background())
    yield
    if not warmup_task.done():
        warmup_task.cancel()
    await state.broca.close()


app = FastAPI(
    title="Cardinal Intelligence (RC-1) Spatial Cortex Bridge",
    version="0.5.0",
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


def _pack_vector_telemetry(vec: Any, top_k: int = 8) -> Dict[str, Any]:
    import torch

    flat = vec.detach().cpu().float().view(-1)
    abs_flat = flat.abs()
    l2_norm = round(float(torch.linalg.vector_norm(flat).item()), 4)
    mean_abs = round(float(abs_flat.mean().item()), 5)
    max_abs = round(float(abs_flat.max().item()), 5)
    active_dims = int((abs_flat > 0.05).sum().item())

    k = min(top_k, int(flat.numel()))
    top_indices = torch.topk(abs_flat, k=k).indices.tolist() if k > 0 else []
    top_activations = [
        {"dim": int(idx), "val": round(float(flat[idx].item()), 4)}
        for idx in top_indices
    ]
    dims_384 = [round(float(x), 4) for x in flat.tolist()]
    return {
        "l2_norm": l2_norm,
        "mean_abs": mean_abs,
        "max_abs": max_abs,
        "active_dims": active_dims,
        "top_k": top_activations,
        "slice8": dims_384[:8],
        "dims384": dims_384,
    }


def _build_latent_matrix(pim_vec: Any, dsl_vec: Any) -> List[List[float]]:
    import torch

    pim_flat = pim_vec.detach().cpu().float().view(-1)[:72]
    dsl_flat = dsl_vec.detach().cpu().float().view(-1)[:72]
    blended = 0.5 * pim_flat + 0.5 * dsl_flat
    scaled = torch.clamp((blended + 0.18) / 0.36, 0.0, 1.0).tolist()
    return [
        [round(float(scaled[r * 12 + c]), 3) for c in range(12)]
        for r in range(6)
    ]


def _apply_tuners_sync(
    brain: Any,
    gate_threshold: float,
    max_dsl_iterations: int,
    surprise_lock_threshold: float,
) -> Dict[str, Any]:
    brain.dsl_threshold = float(gate_threshold)
    brain.dsl_max_steps = int(max_dsl_iterations)
    brain.high_surprise_threshold = float(surprise_lock_threshold)
    brain.prg_engine.high_surprise_threshold = float(surprise_lock_threshold)
    brain.prg_engine.moderate_threshold = min(
        0.35, max(0.05, float(surprise_lock_threshold) - 0.05)
    )
    brain.pim_core.lock_threshold = float(surprise_lock_threshold)
    return {
        "gate_threshold": round(float(brain.dsl_threshold), 4),
        "max_dsl_iterations": int(brain.dsl_max_steps),
        "surprise_lock_threshold": round(float(brain.pim_core.lock_threshold), 4),
    }


def _solve_dsl_with_trace(
    brain: Any,
    input_vec: Any,
    intent_manifold: Any,
    surprise_entropy: float,
    max_steps: int,
    threshold: float,
    plateau_patience: int = 2,
    min_delta: float = 1e-3,
) -> Tuple[DSLSolveResult, List[Dict[str, Any]], Any]:
    """Run DSLSolver Proposer <-> Arbiter loop with per-iteration trace capture."""
    import torch
    import torch.nn.functional as F

    solver = brain.dsl_solver
    solver.eval()
    t0 = time.perf_counter()

    with torch.no_grad():
        inp = F.normalize(
            input_vec.detach().to(device=solver.device, dtype=torch.float32).view(-1),
            p=2,
            dim=0,
        )
        intent = F.normalize(
            intent_manifold.detach()
            .to(device=solver.device, dtype=torch.float32)
            .view(-1),
            p=2,
            dim=0,
        )

        clamped_surprise = max(0.0, min(1.0, float(surprise_entropy)))
        step_scale = 1.0 - 0.25 * clamped_surprise

        prev_thought = inp.clone()
        critique = torch.zeros(
            solver.embedding_dim, dtype=torch.float32, device=solver.device
        )

        energy_history: List[float] = []
        trace: List[Dict[str, Any]] = []
        best_energy = float("inf")
        best_thought = prev_thought.clone()
        no_improve_streak = 0
        status = "MAX_STEPS"

        for step in range(1, max_steps + 1):
            step_t0 = time.perf_counter()
            candidate = solver.proposer(
                input_vec=inp,
                intent_manifold=intent,
                prev_thought_vec=prev_thought,
                critique_vec=critique,
                step_scale=step_scale,
            )
            energy_tensor, next_critique = solver.arbiter(
                candidate_thought_vec=candidate,
                input_vec=inp,
                intent_manifold=intent,
            )
            step_ms = (time.perf_counter() - step_t0) * 1000.0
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

            cos_intent = float(
                F.cosine_similarity(candidate.unsqueeze(0), intent.unsqueeze(0)).item()
            )
            cos_input = float(
                F.cosine_similarity(candidate.unsqueeze(0), inp.unsqueeze(0)).item()
            )
            crit_norm = float(torch.linalg.vector_norm(next_critique).item())

            prev_thought = candidate.detach()
            critique = next_critique.detach()

            if energy < threshold:
                step_status = "CONVERGED"
                status = "CONVERGED"
            elif no_improve_streak >= plateau_patience:
                step_status = "PLATEAU"
                status = "PLATEAU"
            elif step == max_steps:
                step_status = "MAX_STEPS"
                status = "MAX_STEPS"
            else:
                step_status = "REJECTED"

            trace.append(
                {
                    "iter": step,
                    "energy": round(energy, 4),
                    "step_ms": round(step_ms, 3),
                    "cos_cand_intent": round(cos_intent, 4),
                    "cos_cand_input": round(cos_input, 4),
                    "critique_norm": round(crit_norm, 4),
                    "status": step_status,
                }
            )

            if status in {"CONVERGED", "PLATEAU"}:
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

        solver.solve_count += 1
        solver.last_result = result
        return result, trace, critique


def _run_pre_broca_sync(req: CortexCycleRequest) -> Dict[str, Any]:
    """Execute Encode -> PRG -> PIM -> DSL on real PyTorch RC-1 Core."""
    brain = state.rc1_brain
    _apply_tuners_sync(
        brain,
        gate_threshold=req.gate_threshold,
        max_dsl_iterations=req.max_dsl_iterations,
        surprise_lock_threshold=req.surprise_lock_threshold,
    )

    t_enc0 = time.perf_counter()
    input_vec = brain.encode(req.prompt)
    encode_ms = round((time.perf_counter() - t_enc0) * 1000.0, 2)

    t_prg0 = time.perf_counter()
    prg = brain.prg_engine.evaluate(
        new_input_vec=input_vec,
        expectation_vector=brain.aic_daemon.expectation_vector,
    )
    prg_ms = round((time.perf_counter() - t_prg0) * 1000.0, 2)

    t_pim0 = time.perf_counter()
    pim = brain.pim_core.update(
        new_input_vec=input_vec,
        surprise_entropy=prg.surprise_entropy,
        raw_text=req.prompt,
    )
    pim_ms = round((time.perf_counter() - t_pim0) * 1000.0, 2)

    dsl, dsl_trace, last_critique = _solve_dsl_with_trace(
        brain=brain,
        input_vec=input_vec,
        intent_manifold=pim.intent_manifold,
        surprise_entropy=prg.surprise_entropy,
        max_steps=req.max_dsl_iterations,
        threshold=req.gate_threshold,
    )
    dsl_ms = round(float(dsl.latency_ms), 2)

    input_pack = _pack_vector_telemetry(input_vec)
    pim_pack = _pack_vector_telemetry(pim.intent_manifold)
    dsl_pack = _pack_vector_telemetry(dsl.final_thought_vec)
    crit_pack = _pack_vector_telemetry(last_critique)
    matrix = _build_latent_matrix(pim.intent_manifold, dsl.final_thought_vec)
    anchor_text = brain.pim_core.anchor_text or req.prompt

    return {
        "input_vec": input_vec,
        "pim_vec": pim.intent_manifold,
        "dsl_vec": dsl.final_thought_vec,
        "prg_payload": {
            "source": "rc1-pytorch",
            "encode_ms": encode_ms,
            "prg_ms": prg_ms,
            "prg": {
                "cosine_similarity": round(float(prg.cosine_similarity), 4),
                "resonance_score": round(float(prg.resonance_score), 2),
                "surprise_entropy": round(float(prg.surprise_entropy), 4),
                "gate_status": str(prg.gate_status),
                "is_cold_start": bool(prg.is_cold_start),
            },
            "input_vector": input_pack,
        },
        "pim_payload": {
            "source": "rc1-pytorch",
            "pim_ms": pim_ms,
            "pim": {
                "turn_count": int(pim.turn_count),
                "alpha": round(float(pim.alpha), 4),
                "manifold_norm": round(float(pim.manifold_norm), 4),
                "manifold_shift": round(float(pim.manifold_shift), 5),
                "anchor_retention_pct": round(float(pim.anchor_retention_pct), 2),
                "lock_mode": str(pim.lock_mode),
                "anchor_text": anchor_text,
            },
            "pim_vector": pim_pack,
        },
        "dsl_payload": {
            "source": "rc1-pytorch",
            "dsl_ms": dsl_ms,
            "dsl": {
                "steps_used": int(dsl.steps_used),
                "max_steps": int(dsl.max_steps),
                "threshold": round(float(dsl.threshold), 4),
                "energy_history": [round(float(e), 4) for e in dsl.energy_history],
                "initial_energy": round(float(dsl.initial_energy), 4),
                "final_energy": round(float(dsl.final_energy), 4),
                "status": str(dsl.status),
                "latency_ms": dsl_ms,
                "weights_loaded": bool(brain.dsl_solver.weights_loaded),
                "trace": dsl_trace,
            },
            "dsl_vector": dsl_pack,
            "critique_vector": crit_pack,
            "vector_matrix": matrix,
        },
    }


def _run_post_broca_aic_sync(
    pim_vec: Any,
    dsl_vec: Any,
    reply_text: str,
) -> Dict[str, Any]:
    """Encode BROCA generated text (when available) and run real AICDaemon synthesis."""
    import torch.nn.functional as F

    brain = state.rc1_brain
    cleaned = reply_text.strip()
    if cleaned:
        t_enc0 = time.perf_counter()
        broca_vec = brain.encode(cleaned[:512])
        broca_encode_ms = round((time.perf_counter() - t_enc0) * 1000.0, 2)
    else:
        broca_vec = dsl_vec
        broca_encode_ms = 0.0

    broca_cos = float(
        F.cosine_similarity(
            broca_vec.detach().float().view(1, -1),
            pim_vec.detach().float().view(1, -1),
        ).item()
    )
    broca_align_pct = round(max(0.0, min(1.0, broca_cos)) * 100.0, 2)

    aic = brain.aic_daemon.run_idle_cycle(
        intent_manifold=pim_vec,
        last_state=dsl_vec,
    )
    aic_ms = round(float(aic.latency_ms), 2)

    return {
        "aic_ms": aic_ms,
        "broca_encode_ms": broca_encode_ms,
        "broca_intent_alignment_pct": broca_align_pct,
        "broca_vector": _pack_vector_telemetry(broca_vec),
        "aic": {
            "cycle_count": int(aic.cycle_count),
            "expectation_norm": round(float(aic.expectation_norm), 4),
            "intent_weight": round(float(aic.intent_weight), 4),
            "state_weight": round(float(aic.state_weight), 4),
            "intent_alignment_pct": round(float(aic.intent_alignment_pct), 2),
            "state_alignment_pct": round(float(aic.state_alignment_pct), 2),
            "latency_ms": aic_ms,
        },
        "aic_vector": _pack_vector_telemetry(aic.expectation_vector),
    }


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
            "version": "0.5.0",
            "status": "online",
        },
        "rc1": {
            "enabled": state.rc1_enabled,
            "loaded": rc1_loaded,
            "encoder_model": str(brain.model_name) if rc1_loaded else None,
            "dsl_weights_loaded": bool(brain.dsl_solver.weights_loaded) if rc1_loaded else False,
            "device": str(brain.device) if rc1_loaded else None,
            "turn_count": int(brain.pim_core.turn_count) if rc1_loaded else 0,
            "solve_count": int(brain.dsl_solver.solve_count) if rc1_loaded else 0,
            "aic_cycle_count": int(brain.aic_daemon.cycle_count) if rc1_loaded else 0,
            "anchor_text": brain.pim_core.anchor_text if rc1_loaded else None,
            "error": state.rc1_error,
        },
        "ollama": ollama_health.to_dict(),
    }
    return JSONResponse(content=payload, status_code=200)


@app.get("/api/cortex/snapshot")
async def get_cortex_snapshot() -> JSONResponse:
    """Return real current state of RC-1 tensors, tuners, and Ollama health."""
    ollama_health = await state.broca.check_health()
    brain = state.rc1_brain
    rc1_loaded = brain is not None

    snapshot: Dict[str, Any] = {
        "status": "live" if rc1_loaded else "degraded",
        "rc1": {
            "enabled": state.rc1_enabled,
            "loaded": rc1_loaded,
            "encoder_model": str(brain.model_name) if rc1_loaded else None,
            "dsl_weights_loaded": bool(brain.dsl_solver.weights_loaded) if rc1_loaded else False,
            "device": str(brain.device) if rc1_loaded else None,
            "turn_count": int(brain.pim_core.turn_count) if rc1_loaded else 0,
            "solve_count": int(brain.dsl_solver.solve_count) if rc1_loaded else 0,
            "aic_cycle_count": int(brain.aic_daemon.cycle_count) if rc1_loaded else 0,
            "anchor_text": brain.pim_core.anchor_text if rc1_loaded else None,
            "error": state.rc1_error,
        },
        "ollama": ollama_health.to_dict(),
        "tuners": {
            "gate_threshold": round(float(brain.dsl_threshold), 4) if rc1_loaded else 0.15,
            "max_dsl_iterations": int(brain.dsl_max_steps) if rc1_loaded else 8,
            "surprise_lock_threshold": round(float(brain.pim_core.lock_threshold), 4)
            if rc1_loaded
            else 0.60,
        },
    }

    if rc1_loaded and brain.pim_core.turn_count > 0:
        def _capture_tensors() -> Dict[str, Any]:
            pim_vec = brain.pim_core.intent_manifold
            last_dsl = brain.dsl_solver.last_result
            dsl_vec = last_dsl.final_thought_vec if last_dsl is not None else pim_vec
            aic_vec = brain.aic_daemon.expectation_vector
            out: Dict[str, Any] = {
                "pim_vector": _pack_vector_telemetry(pim_vec),
                "dsl_vector": _pack_vector_telemetry(dsl_vec),
                "vector_matrix": _build_latent_matrix(pim_vec, dsl_vec),
            }
            if aic_vec is not None:
                out["aic_vector"] = _pack_vector_telemetry(aic_vec)
            if last_dsl is not None:
                out["last_dsl"] = {
                    "steps_used": int(last_dsl.steps_used),
                    "max_steps": int(last_dsl.max_steps),
                    "threshold": round(float(last_dsl.threshold), 4),
                    "energy_history": [round(float(e), 4) for e in last_dsl.energy_history],
                    "initial_energy": round(float(last_dsl.initial_energy), 4),
                    "final_energy": round(float(last_dsl.final_energy), 4),
                    "status": str(last_dsl.status),
                    "latency_ms": round(float(last_dsl.latency_ms), 2),
                }
            return out

        async with state.rc1_lock:
            snapshot["tensors"] = await asyncio.to_thread(_capture_tensors)

    return JSONResponse(content=snapshot, status_code=200)


@app.post("/api/cortex/tuners")
async def update_cortex_tuners(req: CortexTunersUpdate) -> JSONResponse:
    """Apply live tuner thresholds directly onto the running PyTorch RC-1 Core."""
    if state.rc1_brain is None:
        return JSONResponse(
            content={
                "ok": False,
                "detail": "RC-1 PyTorch Core is not loaded.",
                "error": state.rc1_error,
            },
            status_code=503,
        )
    async with state.rc1_lock:
        applied = await asyncio.to_thread(
            _apply_tuners_sync,
            state.rc1_brain,
            req.gate_threshold,
            req.max_dsl_iterations,
            req.surprise_lock_threshold,
        )
    return JSONResponse(content={"ok": True, "tuners": applied}, status_code=200)


@app.post("/api/cortex/reset")
async def reset_cortex_memory() -> Dict[str, Any]:
    if state.rc1_brain is None:
        return {
            "ok": False,
            "detail": "RC-1 PyTorch Core is not loaded.",
            "error": state.rc1_error,
        }
    async with state.rc1_lock:
        state.rc1_brain.reset()
    return {"ok": True, "detail": "RC-1 cognitive state reset."}


def _build_broca_messages(prompt: str) -> List[Dict[str, str]]:
    """Keep user prompt clean so Modelfile.raphael stays the sole system message."""
    return [{"role": "user", "content": prompt}]


@app.post("/api/cortex/cycle")
async def run_cortex_cycle(req: CortexCycleRequest) -> JSONResponse:
    if state.rc1_brain is None:
        return JSONResponse(
            content={
                "error": "RC-1 PyTorch Core is not loaded on this server.",
                "detail": state.rc1_error,
            },
            status_code=503,
        )

    t0 = time.perf_counter()
    async with state.rc1_lock:
        pre = await asyncio.to_thread(_run_pre_broca_sync, req)

    reply = ""
    reply_source = "broca-offline"
    broca_error: Optional[str] = None
    token_count = 0
    broca_ms = 0.0

    if req.stream_broca:
        health = await state.broca.check_health()
        if health.reachable and health.model_ready:
            t_b0 = time.perf_counter()
            try:
                res = await state.broca.chat(
                    messages=_build_broca_messages(req.prompt),
                    options=DEFAULT_BROCA_OPTIONS,
                )
                reply = str(res.get("reply", ""))
                token_count = int(res.get("eval_count") or len(reply))
                reply_source = f"ollama:{res['model']}"
            except BrocaError as exc:
                broca_error = exc.message
            broca_ms = round((time.perf_counter() - t_b0) * 1000.0, 2)
        else:
            broca_error = health.error or "Ollama model not ready"

    async with state.rc1_lock:
        post = await asyncio.to_thread(
            _run_post_broca_aic_sync, pre["pim_vec"], pre["dsl_vec"], reply
        )

    total_latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    return JSONResponse(
        content={
            "source": reply_source,
            "broca_online": broca_error is None and bool(reply),
            "broca_error": broca_error,
            "broca_ms": broca_ms,
            "token_count": token_count,
            "reply": reply,
            "prg": pre["prg_payload"],
            "pim": pre["pim_payload"],
            "dsl": pre["dsl_payload"],
            "aic": post,
            "total_latency_ms": total_latency_ms,
        },
        status_code=200,
    )


@app.post("/api/cortex/stream")
async def stream_cortex_cycle(req: CortexCycleRequest) -> StreamingResponse:
    async def event_generator() -> AsyncIterator[str]:
        t0 = time.perf_counter()
        if state.rc1_brain is None:
            yield _format_sse(
                "error",
                {
                    "error": "RC-1 PyTorch Core is not loaded on this server.",
                    "detail": state.rc1_error,
                },
            )
            return

        async with state.rc1_lock:
            pre = await asyncio.to_thread(_run_pre_broca_sync, req)

        yield _format_sse("prg", pre["prg_payload"])
        yield _format_sse("pim", pre["pim_payload"])
        yield _format_sse("dsl", pre["dsl_payload"])

        # Combined backwards-compatible telemetry frame
        yield _format_sse(
            "telemetry",
            {
                "source": "rc1-pytorch",
                "prg": pre["prg_payload"]["prg"],
                "pim": pre["pim_payload"]["pim"],
                "dsl": pre["dsl_payload"]["dsl"],
                "vector_matrix": pre["dsl_payload"]["vector_matrix"],
                "vectors": {
                    "input": pre["prg_payload"]["input_vector"]["slice8"],
                    "pim": pre["pim_payload"]["pim_vector"]["slice8"],
                    "dsl": pre["dsl_payload"]["dsl_vector"]["slice8"],
                },
                "vector_norms": {
                    "input": pre["prg_payload"]["input_vector"]["l2_norm"],
                    "pim": pre["pim_payload"]["pim_vector"]["l2_norm"],
                    "dsl": pre["dsl_payload"]["dsl_vector"]["l2_norm"],
                },
            },
        )

        collected: List[str] = []
        source = "broca-offline"
        broca_online = False
        broca_error_msg: Optional[str] = None
        token_count = 0
        broca_ms = 0.0

        health = await state.broca.check_health()
        yield _format_sse(
            "broca_start",
            {
                "target_model": health.target_model,
                "reachable": health.reachable,
                "model_ready": health.model_ready,
                "prompt_chars": len(req.prompt),
            },
        )

        if req.stream_broca:
            if health.reachable and health.model_ready:
                t_b0 = time.perf_counter()
                try:
                    async for chunk in state.broca.stream_chat(
                        messages=_build_broca_messages(req.prompt),
                        options=DEFAULT_BROCA_OPTIONS,
                    ):
                        if chunk.delta:
                            collected.append(chunk.delta)
                            token_count += 1
                            yield _format_sse(
                                "token",
                                {
                                    "delta": chunk.delta,
                                    "token_count": token_count,
                                    "elapsed_ms": round((time.perf_counter() - t_b0) * 1000.0, 1),
                                    "done": False,
                                },
                            )
                        if chunk.done and chunk.eval_count is not None:
                            token_count = int(chunk.eval_count)
                    broca_ms = round((time.perf_counter() - t_b0) * 1000.0, 2)
                    source = f"ollama:{health.target_model}"
                    broca_online = True
                except BrocaError as exc:
                    broca_ms = round((time.perf_counter() - t_b0) * 1000.0, 2)
                    broca_error_msg = exc.message
                    yield _format_sse(
                        "broca_error",
                        {"error": broca_error_msg, "model": health.target_model},
                    )
            else:
                broca_error_msg = health.error or "Ollama model is offline or not installed."
                yield _format_sse(
                    "broca_error",
                    {"error": broca_error_msg, "model": health.target_model},
                )

        full_text = "".join(collected)
        async with state.rc1_lock:
            post = await asyncio.to_thread(
                _run_post_broca_aic_sync, pre["pim_vec"], pre["dsl_vec"], full_text
            )

        yield _format_sse(
            "aic",
            {
                **post,
                "broca_ms": broca_ms,
                "token_count": token_count,
                "broca_online": broca_online,
                "source": source,
            },
        )

        total_latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        yield _format_sse(
            "done",
            {
                "done": True,
                "source": source,
                "broca_online": broca_online,
                "broca_error": broca_error_msg,
                "broca_ms": broca_ms,
                "aic_ms": post["aic_ms"],
                "token_count": token_count,
                "full_text": full_text,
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
