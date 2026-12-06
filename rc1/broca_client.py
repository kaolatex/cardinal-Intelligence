"""BROCA-BRIDGE Client — Async Ollama LLM bridge for Raphael (RC-1).

Connects to a local (or remote) Ollama daemon via `/api/chat` and `/api/tags`,
supporting both token-by-token streaming and full-response generation with
clear diagnostics when Ollama is offline or `raphael-broca` is not yet created.
"""

from __future__ import annotations

import json
import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, AsyncIterator, Dict, List, Optional

import httpx
from dotenv import load_dotenv

_PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(_PROJECT_ROOT / ".env", override=False)

DEFAULT_OLLAMA_BASE_URL = "http://localhost:11434"
DEFAULT_OLLAMA_MODEL = "raphael-broca"
DEFAULT_OLLAMA_TIMEOUT = 300.0
DEFAULT_OLLAMA_KEEP_ALIVE = "-1"


class BrocaError(Exception):
    """Base error for BROCA-BRIDGE Ollama communication."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class BrocaConnectionError(BrocaError):
    """Raised when the Ollama daemon cannot be reached."""

    def __init__(self, base_url: str, detail: str = "") -> None:
        msg = (
            f"ไม่สามารถเชื่อมต่อ Ollama ที่ {base_url} ได้ "
            f"(กรุณาเปิดแอป Ollama หรือรัน 'ollama serve' ก่อนใช้งาน)"
        )
        if detail:
            msg = f"{msg} — {detail}"
        super().__init__(msg, status_code=503)


class BrocaModelNotFoundError(BrocaError):
    """Raised when the configured Ollama model has not been created yet."""

    def __init__(self, model: str) -> None:
        msg = (
            f"ไม่พบโมเดล '{model}' ใน Ollama — "
            f"กรุณารัน .\\scripts\\setup_ollama.ps1 หรือ "
            f"'ollama create {model} -f models/Modelfile.raphael' ก่อนใช้งาน"
        )
        super().__init__(msg, status_code=404)


class BrocaGenerationError(BrocaError):
    """Raised when Ollama returns an error during chat generation."""

    def __init__(self, detail: str, status_code: int = 502) -> None:
        super().__init__(f"Ollama generation error: {detail}", status_code=status_code)


@dataclass
class BrocaHealthStatus:
    reachable: bool
    base_url: str
    target_model: str
    model_ready: bool
    available_models: List[str] = field(default_factory=list)
    error: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        return {
            "reachable": self.reachable,
            "base_url": self.base_url,
            "target_model": self.target_model,
            "model_ready": self.model_ready,
            "available_models": self.available_models,
            "error": self.error,
        }


@dataclass
class BrocaStreamChunk:
    delta: str
    done: bool
    model: str
    eval_count: Optional[int] = None
    prompt_eval_count: Optional[int] = None


def _normalize_model_name(name: str) -> str:
    """Normalize Ollama model names so `raphael-broca` matches `raphael-broca:latest`."""
    cleaned = name.strip().lower()
    if ":" not in cleaned:
        return f"{cleaned}:latest"
    return cleaned


class BrocaBridgeClient:
    """Async HTTP client wrapping Ollama `/api/chat` and `/api/tags`."""

    def __init__(
        self,
        base_url: Optional[str] = None,
        model: Optional[str] = None,
        timeout_seconds: Optional[float] = None,
    ) -> None:
        self.base_url = (
            base_url
            or os.getenv("OLLAMA_BASE_URL", DEFAULT_OLLAMA_BASE_URL)
        ).rstrip("/")
        self.model = (
            model or os.getenv("OLLAMA_MODEL", DEFAULT_OLLAMA_MODEL)
        ).strip()
        raw_timeout = (
            timeout_seconds
            if timeout_seconds is not None
            else float(os.getenv("OLLAMA_TIMEOUT_SECONDS", str(DEFAULT_OLLAMA_TIMEOUT)))
        )
        self.timeout = httpx.Timeout(
            connect=8.0,
            read=raw_timeout,
            write=30.0,
            pool=8.0,
        )
        self._client: Optional[httpx.AsyncClient] = None

    async def _get_client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(
                base_url=self.base_url,
                timeout=self.timeout,
            )
        return self._client

    async def close(self) -> None:
        if self._client is not None and not self._client.is_closed:
            await self._client.aclose()
        self._client = None

    async def check_health(self) -> BrocaHealthStatus:
        """Check Ollama connectivity and whether `self.model` is installed."""
        client = await self._get_client()
        try:
            resp = await client.get("/api/tags", timeout=5.0)
            resp.raise_for_status()
            data = resp.json()
        except httpx.ConnectError as exc:
            return BrocaHealthStatus(
                reachable=False,
                base_url=self.base_url,
                target_model=self.model,
                model_ready=False,
                error=f"Cannot connect to Ollama at {self.base_url} ({exc})",
            )
        except httpx.TimeoutException:
            return BrocaHealthStatus(
                reachable=False,
                base_url=self.base_url,
                target_model=self.model,
                model_ready=False,
                error=f"Timed out connecting to Ollama at {self.base_url}",
            )
        except Exception as exc:
            return BrocaHealthStatus(
                reachable=False,
                base_url=self.base_url,
                target_model=self.model,
                model_ready=False,
                error=str(exc),
            )

        models_raw = data.get("models", []) if isinstance(data, dict) else []
        available = [
            str(m.get("name", ""))
            for m in models_raw
            if isinstance(m, dict) and m.get("name")
        ]
        target_norm = _normalize_model_name(self.model)
        model_ready = any(
            _normalize_model_name(name) == target_norm for name in available
        )

        error_msg = None
        if not model_ready:
            error_msg = (
                f"Model '{self.model}' not found in Ollama. "
                f"Run 'ollama create {self.model} -f models/Modelfile.raphael'."
            )

        return BrocaHealthStatus(
            reachable=True,
            base_url=self.base_url,
            target_model=self.model,
            model_ready=model_ready,
            available_models=available,
            error=error_msg,
        )

    def _build_payload(
        self,
        messages: List[Dict[str, str]],
        stream: bool,
        model: Optional[str] = None,
        options: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        raw_keep_alive = os.getenv("OLLAMA_KEEP_ALIVE", DEFAULT_OLLAMA_KEEP_ALIVE).strip()
        keep_alive_val: Any = int(raw_keep_alive) if raw_keep_alive.lstrip("-").isdigit() else raw_keep_alive
        payload: Dict[str, Any] = {
            "model": (model or self.model).strip(),
            "messages": messages,
            "stream": stream,
            "keep_alive": keep_alive_val,
        }
        if options:
            cleaned = {k: v for k, v in options.items() if v is not None}
            if cleaned:
                payload["options"] = cleaned
        return payload

    async def stream_chat(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        options: Optional[Dict[str, Any]] = None,
    ) -> AsyncIterator[BrocaStreamChunk]:
        """Stream token chunks from Ollama `/api/chat` (NDJSON)."""
        client = await self._get_client()
        target_model = (model or self.model).strip()
        payload = self._build_payload(
            messages=messages,
            stream=True,
            model=target_model,
            options=options,
        )

        try:
            async with client.stream("POST", "/api/chat", json=payload) as resp:
                if resp.status_code == 404:
                    raise BrocaModelNotFoundError(target_model)
                if resp.status_code >= 400:
                    body_text = (await resp.aread()).decode("utf-8", errors="replace")
                    if "not found" in body_text.lower() and target_model.lower() in body_text.lower():
                        raise BrocaModelNotFoundError(target_model)
                    raise BrocaGenerationError(
                        f"HTTP {resp.status_code}: {body_text[:300]}",
                        status_code=502,
                    )

                async for line in resp.aiter_lines():
                    if not line.strip():
                        continue
                    try:
                        chunk = json.loads(line)
                    except json.JSONDecodeError:
                        continue

                    if isinstance(chunk, dict) and chunk.get("error"):
                        err = str(chunk["error"])
                        if "not found" in err.lower():
                            raise BrocaModelNotFoundError(target_model)
                        raise BrocaGenerationError(err)

                    msg_obj = chunk.get("message") or {}
                    delta = str(msg_obj.get("content", ""))
                    done = bool(chunk.get("done", False))

                    yield BrocaStreamChunk(
                        delta=delta,
                        done=done,
                        model=str(chunk.get("model", target_model)),
                        eval_count=chunk.get("eval_count"),
                        prompt_eval_count=chunk.get("prompt_eval_count"),
                    )
                    if done:
                        break
        except BrocaError:
            raise
        except httpx.ConnectError as exc:
            raise BrocaConnectionError(self.base_url, str(exc)) from exc
        except httpx.TimeoutException as exc:
            raise BrocaGenerationError(
                f"Ollama response timed out after {self.timeout.read}s",
                status_code=504,
            ) from exc
        except httpx.HTTPError as exc:
            raise BrocaGenerationError(str(exc)) from exc

    async def chat(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        options: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Generate a complete non-streaming chat response from Ollama."""
        parts: List[str] = []
        used_model = (model or self.model).strip()
        eval_count: Optional[int] = None
        prompt_eval_count: Optional[int] = None

        async for chunk in self.stream_chat(
            messages=messages,
            model=used_model,
            options=options,
        ):
            if chunk.delta:
                parts.append(chunk.delta)
            used_model = chunk.model
            if chunk.done:
                eval_count = chunk.eval_count
                prompt_eval_count = chunk.prompt_eval_count

        return {
            "reply": "".join(parts),
            "model": used_model,
            "eval_count": eval_count,
            "prompt_eval_count": prompt_eval_count,
        }
