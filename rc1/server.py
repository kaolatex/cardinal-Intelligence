"""Raphael Intelligence — RC-1 Phase 3 Live Nerve FastAPI Server.

Run from repository root:
    uvicorn rc1.server:app --host 127.0.0.1 --port 8000
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import List, Literal, Optional

# Allow launching via either `uvicorn rc1.server:app` or `python rc1/server.py`
_PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(_PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(_PROJECT_ROOT))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

from rc1.phase3_pipeline import Phase3Pipeline

APP_VERSION = "0.3.0-alpha"

app = FastAPI(
    title="RAPHAEL // RC-1 Live Nerve Server",
    version=APP_VERSION,
    description="Phase 3 cognitive API bridge for RAPHAEL // LINK.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
)

pipeline = Phase3Pipeline()


class ChatHistoryItem(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=1000)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    history: List[ChatHistoryItem] = Field(default_factory=list, max_length=12)
    lang: Optional[str] = Field(default="EN")

    @field_validator("message")
    @classmethod
    def validate_non_blank_message(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Message must not be empty")
        return stripped


class ChatTrace(BaseModel):
    module: str
    tone: str
    resonance: float
    latency_ms: int
    proposer_note: str
    arbiter_note: str
    backend: str


class ChatResponse(BaseModel):
    reply: str
    mode: Literal["LIVE"] = "LIVE"
    trace: ChatTrace


@app.get("/health")
def health() -> dict:
    return {
        "status": "online",
        "version": APP_VERSION,
        "phase": "Phase 3 — Live Nerve Link",
        "torch_backend": pipeline.torch_backend_active,
        "broca_backend": pipeline.detect_broca_backend(),
        "ollama_model": pipeline.broca_bridge.ollama_model,
        "gemini_configured": pipeline.broca_bridge.gemini_configured,
        "loaded_modules": pipeline.loaded_modules,
        "dataset_records": len(pipeline.dataset_bundle.records),
    }


@app.post("/chat", response_model=ChatResponse)
def chat(payload: ChatRequest) -> ChatResponse:
    result = pipeline.run(
        message=payload.message.strip(),
        history=[item.model_dump() for item in payload.history],
        lang=payload.lang,
    )
    return ChatResponse(
        reply=result.reply,
        mode="LIVE",
        trace=ChatTrace(
            module=result.module,
            tone=result.tone,
            resonance=result.resonance,
            latency_ms=result.latency_ms,
            proposer_note=result.proposer_note,
            arbiter_note=result.arbiter_note,
            backend=result.backend,
        ),
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("rc1.server:app", host="127.0.0.1", port=8000, reload=False)
