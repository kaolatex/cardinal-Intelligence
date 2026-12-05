r"""Raphael Intelligence (RC-1) FastAPI Server + BROCA-BRIDGE (Ollama).

Run from the project root:
    .\.venv\Scripts\python.exe -m uvicorn rc1.server:app --host 0.0.0.0 --port 8000 --reload
"""

from __future__ import annotations

import asyncio
import json
import os
import sys
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, AsyncIterator, Dict, List, Literal, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, Field

_PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(_PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(_PROJECT_ROOT))

load_dotenv(_PROJECT_ROOT / ".env", override=False)

from rc1.broca_client import (
    BrocaBridgeClient,
    BrocaError,
)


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


# Supports localhost (any port), Vercel preview/prod domains, and Cloudflare Tunnel URLs
DEFAULT_CORS_ORIGIN_REGEX = (
    r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$"
    r"|^https://([a-zA-Z0-9-]+\.)*vercel\.app$"
    r"|^https://([a-zA-Z0-9-]+\.)*trycloudflare\.com$"
)


class ChatMessage(BaseModel):
    role: Literal["system", "user", "assistant"]
    content: str = Field(..., min_length=1, max_length=16000)


class ChatRequest(BaseModel):
    message: Optional[str] = Field(default=None, max_length=16000)
    messages: Optional[List[ChatMessage]] = None
    stream: bool = True
    use_rc1_core: bool = True
    model: Optional[str] = None
    temperature: Optional[float] = Field(default=None, ge=0.0, le=2.0)
    top_p: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    system_prompt: Optional[str] = Field(default=None, max_length=4000)


class _ServerState:
    def __init__(self) -> None:
        self.broca = BrocaBridgeClient()
        self.rc1_brain: Any = None
        self.rc1_enabled: bool = _env_bool("RAPHAEL_ENABLE_RC1_CORE", True)
        self.rc1_error: Optional[str] = None
        self.rc1_lock = asyncio.Lock()


state = _ServerState()


def _init_rc1_brain_sync() -> Any:
    """Initialize RaphaelRC1 PyTorch cognitive pipeline (PRG -> PIM -> DSL -> AIC)."""
    from rc1.main import RaphaelRC1

    return RaphaelRC1()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if state.rc1_enabled:
        try:
            state.rc1_brain = await asyncio.to_thread(_init_rc1_brain_sync)
            state.rc1_error = None
        except Exception as exc:
            # Keep server + BROCA-BRIDGE usable even if PyTorch core fails to initialize
            state.rc1_brain = None
            state.rc1_error = str(exc)
    yield
    await state.broca.close()


app = FastAPI(
    title="Raphael Intelligence (RC-1) + BROCA-BRIDGE Server",
    version="0.3.0",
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


def _extract_messages_and_latest_user(
    req: ChatRequest,
) -> tuple[List[Dict[str, str]], str]:
    msgs: List[Dict[str, str]] = []
    if req.messages:
        for m in req.messages:
            msgs.append({"role": m.role, "content": m.content.strip()})

    if req.message and req.message.strip():
        msgs.append({"role": "user", "content": req.message.strip()})

    if not msgs:
        raise HTTPException(
            status_code=400,
            detail="Either 'message' or non-empty 'messages' is required.",
        )

    latest_user = ""
    for m in reversed(msgs):
        if m["role"] == "user":
            latest_user = m["content"]
            break

    if not latest_user:
        raise HTTPException(
            status_code=400,
            detail="At least one user message is required.",
        )

    return msgs, latest_user


async def _run_rc1_telemetry(user_text: str) -> Optional[Dict[str, Any]]:
    if state.rc1_brain is None:
        return None
    async with state.rc1_lock:
        result = await asyncio.to_thread(
            state.rc1_brain.process_turn, user_text, False
        )
    prg = result["prg"]
    pim = result["pim"]
    dsl = result["dsl"]
    aic = result["aic"]
    return {
        "resonance_score": round(float(prg.resonance_score), 2),
        "surprise_entropy": round(float(prg.surprise_entropy), 4),
        "gate_status": str(prg.gate_status),
        "dynamic_alpha": round(float(pim.alpha), 4),
        "lock_mode": str(pim.lock_mode),
        "anchor_text": state.rc1_brain.pim_core.anchor_text or user_text,
        "logic_energy": round(float(dsl.final_energy), 4),
        "dsl_steps": int(dsl.steps_used),
        "dsl_status": str(dsl.status),
        "aic_intent_alignment_pct": round(float(aic.intent_alignment_pct), 2),
    }


def _inject_context_messages(
    messages: List[Dict[str, str]],
    telemetry: Optional[Dict[str, Any]],
    extra_system_prompt: Optional[str],
) -> List[Dict[str, str]]:
    """Prepend optional system guidance + compact RC-1 cognitive telemetry."""
    enriched: List[Dict[str, str]] = []

    if extra_system_prompt and extra_system_prompt.strip():
        enriched.append({"role": "system", "content": extra_system_prompt.strip()})

    if telemetry is not None:
        telemetry_note = (
            "[RC-1 INTERNAL TELEMETRY] "
            f"Resonance={telemetry['resonance_score']}% | "
            f"Surprise={telemetry['surprise_entropy']} ({telemetry['gate_status']}) | "
            f"DynamicAlpha={telemetry['dynamic_alpha']} | "
            f"LogicEnergy={telemetry['logic_energy']} ({telemetry['dsl_status']}) | "
            f"PrimaryIntent=\"{telemetry['anchor_text']}\""
        )
        enriched.append({"role": "system", "content": telemetry_note})

    enriched.extend(messages)
    return enriched


@app.get("/health")
async def health_check() -> JSONResponse:
    """Check Raphael Server, RC-1 Cognitive Core, and Ollama `raphael-broca` readiness."""
    ollama_health = await state.broca.check_health()
    overall_ok = ollama_health.reachable and ollama_health.model_ready

    payload = {
        "status": "ok" if overall_ok else "degraded",
        "server": {
            "name": "raphael-rc1-server",
            "version": "0.3.0",
            "status": "online",
        },
        "rc1_core": {
            "enabled": state.rc1_enabled,
            "loaded": state.rc1_brain is not None,
            "device": str(state.rc1_brain.device) if state.rc1_brain is not None else None,
            "error": state.rc1_error,
        },
        "ollama": ollama_health.to_dict(),
    }
    return JSONResponse(content=payload, status_code=200)


@app.post("/api/rc1/reset")
async def reset_rc1_state() -> Dict[str, Any]:
    """Reset RC-1 PIM-Core, DSL-Solver, and AIC-Daemon cognitive memory."""
    if state.rc1_brain is None:
        return {"ok": False, "detail": "RC-1 Core is not loaded."}
    async with state.rc1_lock:
        state.rc1_brain.reset()
    return {"ok": True, "detail": "RC-1 cognitive state reset."}


async def _handle_chat_common(req: ChatRequest, force_stream: Optional[bool] = None):
    messages, latest_user = _extract_messages_and_latest_user(req)
    use_stream = req.stream if force_stream is None else force_stream

    telemetry: Optional[Dict[str, Any]] = None
    if req.use_rc1_core and state.rc1_brain is not None:
        telemetry = await _run_rc1_telemetry(latest_user)

    final_messages = _inject_context_messages(
        messages=messages,
        telemetry=telemetry,
        extra_system_prompt=req.system_prompt,
    )
    options: Dict[str, Any] = {}
    if req.temperature is not None:
        options["temperature"] = req.temperature
    if req.top_p is not None:
        options["top_p"] = req.top_p

    if not use_stream:
        try:
            result = await state.broca.chat(
                messages=final_messages,
                model=req.model,
                options=options or None,
            )
        except BrocaError as exc:
            raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
        return {
            "reply": result["reply"],
            "model": result["model"],
            "telemetry": telemetry,
            "eval_count": result["eval_count"],
            "prompt_eval_count": result["prompt_eval_count"],
        }

    # Pre-flight check so offline Ollama / missing model returns proper HTTP error before SSE starts
    health = await state.broca.check_health()
    if not health.reachable:
        raise HTTPException(
            status_code=503,
            detail=(
                f"ไม่สามารถเชื่อมต่อ Ollama ที่ {health.base_url} ได้ "
                f"(กรุณาเปิด Ollama หรือรัน 'ollama serve')"
            ),
        )
    target_model = (req.model or state.broca.model).strip()
    if target_model == state.broca.model and not health.model_ready:
        raise HTTPException(
            status_code=404,
            detail=(
                f"ไม่พบโมเดล '{target_model}' ใน Ollama — "
                f"กรุณารัน .\\scripts\\setup_ollama.ps1 หรือ "
                f"'ollama create {target_model} -f models/Modelfile.raphael'"
            ),
        )

    async def sse_generator() -> AsyncIterator[str]:
        if telemetry is not None:
            yield _format_sse("telemetry", telemetry)

        collected: List[str] = []
        used_model = target_model
        try:
            async for chunk in state.broca.stream_chat(
                messages=final_messages,
                model=target_model,
                options=options or None,
            ):
                used_model = chunk.model
                if chunk.delta:
                    collected.append(chunk.delta)
                    yield _format_sse(
                        "token",
                        {"delta": chunk.delta, "done": False},
                    )
                if chunk.done:
                    yield _format_sse(
                        "done",
                        {
                            "done": True,
                            "model": used_model,
                            "full_text": "".join(collected),
                            "eval_count": chunk.eval_count,
                            "prompt_eval_count": chunk.prompt_eval_count,
                        },
                    )
        except BrocaError as exc:
            yield _format_sse(
                "error",
                {"status_code": exc.status_code, "message": exc.message},
            )
        except Exception as exc:
            yield _format_sse(
                "error",
                {"status_code": 500, "message": str(exc)},
            )

    return StreamingResponse(
        sse_generator(),
        media_type="text/event-stream; charset=utf-8",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.post("/api/chat")
async def chat_endpoint(req: ChatRequest):
    """Chat with Raphael RC-1 + BROCA-BRIDGE (supports SSE streaming & JSON)."""
    return await _handle_chat_common(req, force_stream=None)


@app.post("/api/chat/stream")
async def chat_stream_endpoint(req: ChatRequest):
    """Always-streaming SSE chat endpoint for web frontends."""
    return await _handle_chat_common(req, force_stream=True)


if __name__ == "__main__":
    import uvicorn

    host = os.getenv("RAPHAEL_HOST", "0.0.0.0")
    port = int(os.getenv("RAPHAEL_PORT", "8000"))
    uvicorn.run("rc1.server:app", host=host, port=port, reload=False)
