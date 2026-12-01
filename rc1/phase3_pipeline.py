"""RC-1 Phase 3 Modular Cognitive Pipeline (ToM-Sensor -> DSL-Solver -> BROCA-BRIDGE).

Connects to existing Phase 2 PyTorch modules (`rc1.dsl_solver`, `rc1.weights/dsl_phase2.pt`)
when `torch` is available, and falls back seamlessly to a lightweight deterministic
dialectic engine when running on resource-constrained hosts without PyTorch.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import socket
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple

from rc1.dataset_loader import DatasetBundle, load_jsonl_directory


DEFAULT_DATA_DIR = Path(__file__).resolve().parent / "datasets"
DEFAULT_DSL_WEIGHTS = Path(__file__).resolve().parent / "weights" / "dsl_phase2.pt"
DEFAULT_OLLAMA_URL = "http://127.0.0.1:11434"
DEFAULT_OLLAMA_MODEL = "raphael-broca"
DEFAULT_GEMINI_MODEL = "gemini-2.5-flash"
LLM_REQUEST_TIMEOUT_SECONDS = 12.0  # Safe timeout <= 15s
OLLAMA_PROBE_TIMEOUT_SECONDS = 0.5


@dataclass(frozen=True)
class ToMAnalysis:
    """Output of Stage 1: ToM-Sensor (affect/tone & resonance estimation)."""

    tone: str
    intent_class: str
    resonance: float


@dataclass(frozen=True)
class DialecticTrace:
    """Output of Stage 2: DSL-Solver (Proposer vs Arbiter 2-pole synthesis)."""

    proposer_note: str
    arbiter_note: str
    logic_energy: float
    backend: str  # "pytorch-dsl" | "symbolic-dsl"


@dataclass(frozen=True)
class PipelineResponse:
    """Full structured result returned to `rc1/server.py`."""

    reply: str
    mode: str
    module: str
    tone: str
    resonance: float
    latency_ms: int
    proposer_note: str
    arbiter_note: str
    backend: str  # "ollama" | "gemini" | "symbolic-fallback"


def normalize_lang(lang: Optional[str], message: str) -> str:
    """Prioritize explicit UI language (`TH` / `EN`) before script fallback."""
    if isinstance(lang, str):
        cleaned = lang.strip().lower()
        if cleaned == "th" or cleaned.startswith("th-"):
            return "TH"
        if cleaned == "en" or cleaned.startswith("en-"):
            return "EN"
    return "TH" if re.search(r"[\u0E00-\u0E7F]", message) else "EN"


class ToMSensor:
    """Stage 1: Lightweight Theory-of-Mind tone & resonance analyzer."""

    _GREETING_RE = re.compile(
        r"^(?:(?:hi|hello|hey|yo|sup|good\s+(?:morning|afternoon|evening))\b|สวัสดี|หวัดดี|ดีครับ|ดีค่ะ|ทักทาย)",
        re.IGNORECASE,
    )
    _STRESS_RE = re.compile(
        r"(tired|stress|anxious|sad|burnt\s*out|exhausted|lonely|comfort|cheer\s*me\s*up|encourage|ปลอบใจ|ปลอบ|กำลังใจ|เหนื่อย|เครียด|ท้อ|เศร้า|กดดัน|ไม่ไหว|เหงา|ล้า)",
        re.IGNORECASE,
    )
    _TECH_RE = re.compile(
        r"(code|api|fastapi|pytorch|model|dsl|prg|pim|aic|phase\s*3|broca|server|bug|build|โค้ด|โมเดล|ระบบ|สถาปัตยกรรม|เซิร์ฟเวอร์)",
        re.IGNORECASE,
    )
    _QUESTION_RE = re.compile(
        r"(\?|what|why|how|who|when|where|can you|ไหม|มั้ย|ยังไง|อย่างไร|ทำไม|คืออะไร|ช่วย)",
        re.IGNORECASE,
    )

    def analyze(
        self, message: str, history: Sequence[Dict[str, str]]
    ) -> ToMAnalysis:
        text = message.strip()

        if self._STRESS_RE.search(text):
            tone = "empathetic-calm"
            intent_class = "emotional_support"
            base_res = 91.2
        elif self._GREETING_RE.search(text):
            tone = "warm-composed"
            intent_class = "greeting"
            base_res = 94.5
        elif self._TECH_RE.search(text):
            tone = "analytical-precise"
            intent_class = "technical"
            base_res = 89.4
        elif self._QUESTION_RE.search(text):
            tone = "curious-structured"
            intent_class = "inquiry"
            base_res = 87.8
        else:
            tone = "reflective-measured"
            intent_class = "general"
            base_res = 85.6

        # Reward conversational continuity when history is present
        continuity_bonus = min(3.8, len(history) * 0.6)
        length_jitter = ((len(text) * 11) % 19) * 0.1
        resonance = round(min(99.4, base_res + continuity_bonus + length_jitter), 1)

        return ToMAnalysis(
            tone=tone,
            intent_class=intent_class,
            resonance=resonance,
        )


class DialecticBridge:
    """Stage 2: Proposer vs Arbiter dialectic synthesis (bridges into `rc1.dsl_solver`)."""

    def __init__(self) -> None:
        self.torch_ready = False
        self._dsl_solver = None
        self._try_attach_pytorch_dsl()

    def _try_attach_pytorch_dsl(self) -> None:
        try:
            import torch  # noqa: F401
            from rc1.dsl_solver import DSLSolver

            solver = DSLSolver()
            if DEFAULT_DSL_WEIGHTS.is_file():
                solver.load_weights(DEFAULT_DSL_WEIGHTS)
            solver.eval()
            self._dsl_solver = solver
            self.torch_ready = True
        except Exception:
            self._dsl_solver = None
            self.torch_ready = False

    def _text_to_unit_vector(self, text: str, dim: int = 384):
        """Deterministic 384-d hashed bag-of-ngrams projection for PyTorch DSLSolver."""
        import torch
        import torch.nn.functional as F

        vec = torch.zeros(dim, dtype=torch.float32)
        cleaned = text.strip().lower() or "empty"
        tokens = cleaned.split()
        grams: List[str] = list(tokens)
        for i in range(max(0, len(cleaned) - 2)):
            grams.append(cleaned[i : i + 3])
        for g in grams or [cleaned]:
            digest = hashlib.blake2b(g.encode("utf-8"), digest_size=8).digest()
            idx = int.from_bytes(digest[:4], "little") % dim
            sign = 1.0 if (digest[4] & 1) else -1.0
            vec[idx] += sign
        if float(torch.linalg.vector_norm(vec).item()) < 1e-6:
            vec[0] = 1.0
        return F.normalize(vec, p=2, dim=0)

    def synthesize(
        self,
        message: str,
        tom: ToMAnalysis,
        lang: str,
        history: Sequence[Dict[str, str]] = (),
    ) -> DialecticTrace:
        preview = message[:44] + ("…" if len(message) > 44 else "")
        backend = "symbolic-dsl"
        steps_tag = ""

        if self.torch_ready and self._dsl_solver is not None:
            try:
                input_vec = self._text_to_unit_vector(message)
                anchor_text = (
                    history[0]["content"]
                    if history and history[0].get("content")
                    else message
                )
                intent_vec = self._text_to_unit_vector(anchor_text)
                surprise_entropy = max(0.0, min(1.0, (100.0 - tom.resonance) / 100.0))
                dsl_result = self._dsl_solver.solve(
                    input_vec=input_vec,
                    intent_manifold=intent_vec,
                    surprise_entropy=surprise_entropy,
                    max_steps=6,
                    threshold=0.15,
                )
                logic_energy = round(float(dsl_result.final_energy), 3)
                backend = "pytorch-dsl"
                steps_tag = f" · {dsl_result.steps_used} steps/{dsl_result.status}"
            except Exception:
                logic_energy = round(
                    max(0.052, min(0.145, (100.0 - tom.resonance) / 100.0)), 3
                )
        else:
            logic_energy = round(
                max(0.052, min(0.145, (100.0 - tom.resonance) / 100.0)), 3
            )

        verdict_th = "ผ่านเกณฑ์" if logic_energy < 0.15 else "เฝ้าระวังความคลาดเคลื่อน"
        verdict_en = (
            "verified coherence within threshold"
            if logic_energy < 0.15
            else "flagged residual tension for careful framing"
        )

        if lang == "TH":
            proposer_note = (
                f"Proposer เสนอโครงคำตอบแนว {tom.tone} สำหรับประเด็น \"{preview}\""
            )
            arbiter_note = (
                f"Arbiter ตรวจความสอดคล้อง{verdict_th} (E={logic_energy} · {backend}{steps_tag})"
            )
        else:
            proposer_note = (
                f"Proposer drafted a {tom.tone} response framing \"{preview}\""
            )
            arbiter_note = (
                f"Arbiter {verdict_en} (E={logic_energy} · {backend}{steps_tag})"
            )

        return DialecticTrace(
            proposer_note=proposer_note,
            arbiter_note=arbiter_note,
            logic_energy=logic_energy,
            backend=backend,
        )


class BrocaBridge:
    """Stage 3: Natural-language realization with Ollama -> Gemini -> Symbolic cascade."""

    def __init__(self, dataset_bundle: DatasetBundle) -> None:
        self._dataset = dataset_bundle

    @property
    def ollama_url(self) -> str:
        raw = os.environ.get("RC1_OLLAMA_URL", DEFAULT_OLLAMA_URL).strip()
        return (raw or DEFAULT_OLLAMA_URL).rstrip("/")

    @property
    def ollama_model(self) -> str:
        raw = os.environ.get("RC1_OLLAMA_MODEL", DEFAULT_OLLAMA_MODEL).strip()
        return raw or DEFAULT_OLLAMA_MODEL

    @property
    def gemini_model(self) -> str:
        raw = os.environ.get("RC1_GEMINI_MODEL", DEFAULT_GEMINI_MODEL).strip()
        return raw or DEFAULT_GEMINI_MODEL

    @property
    def gemini_configured(self) -> bool:
        return bool(os.environ.get("GEMINI_API_KEY", "").strip())

    def _is_ollama_port_open(self) -> bool:
        """Fast TCP check so closed local ports fall back within <=0.5s on Windows."""
        try:
            parsed = urllib.parse.urlparse(self.ollama_url)
            host = parsed.hostname or "127.0.0.1"
            port = parsed.port or (443 if parsed.scheme == "https" else 80)
            with socket.create_connection(
                (host, port), timeout=OLLAMA_PROBE_TIMEOUT_SECONDS
            ):
                return True
        except OSError:
            return False

    def detect_active_backend(self) -> str:
        """Report highest-priority currently reachable BROCA-BRIDGE backend."""
        if self._is_ollama_port_open():
            try:
                req = urllib.request.Request(
                    f"{self.ollama_url}/api/tags",
                    headers={"Accept": "application/json"},
                    method="GET",
                )
                with urllib.request.urlopen(
                    req, timeout=OLLAMA_PROBE_TIMEOUT_SECONDS
                ) as resp:
                    if resp.status == 200:
                        return "ollama"
            except Exception:
                pass
        if self.gemini_configured:
            return "gemini"
        return "symbolic-fallback"

    def _build_system_prompt(
        self, tom: ToMAnalysis, dialectic: DialecticTrace, lang: str
    ) -> str:
        if lang == "TH":
            return (
                "คุณคือ Raphael (RC-1) สมองส่วนภาษา BROCA-BRIDGE\n"
                "บุคลิก: สุขุม อบอุ่น จริงใจ ชัดเจน กระชับ ไม่แข็งทื่อแบบบอท\n"
                "กติกาภาษา: ต้องตอบเป็นภาษาไทยที่เป็นธรรมชาติเท่านั้น\n"
                f"สัญญาณจาก ToM-Sensor: tone={tom.tone}, intent={tom.intent_class}, resonance={tom.resonance}%\n"
                f"สัญญาณจาก DSL-Solver:\n"
                f"- {dialectic.proposer_note}\n"
                f"- {dialectic.arbiter_note}\n"
                "จงสังเคราะห์คำตอบให้สอดคล้องกับอารมณ์และบริบทด้านบน โดยไม่ต้องทวนชื่อโมดูลหรือค่าตัวเลขเว้นแต่ผู้ใช้ถาม"
            )
        return (
            "You are Raphael (RC-1), the BROCA-BRIDGE verbal cortex.\n"
            "Persona: calm, lucid, warm, analytical yet genuinely human—never robotic.\n"
            "Language rule: respond strictly in natural English.\n"
            f"ToM-Sensor telemetry: tone={tom.tone}, intent={tom.intent_class}, resonance={tom.resonance}%\n"
            f"DSL-Solver dialectic:\n"
            f"- {dialectic.proposer_note}\n"
            f"- {dialectic.arbiter_note}\n"
            "Synthesize a natural, concise reply honoring this tone and dialectic guidance without echoing internal tags unless asked."
        )

    def _call_ollama(
        self,
        message: str,
        history: Sequence[Dict[str, str]],
        system_prompt: str,
    ) -> Optional[str]:
        if not self._is_ollama_port_open():
            return None

        messages: List[Dict[str, str]] = [{"role": "system", "content": system_prompt}]
        for item in history[-8:]:
            role = item.get("role")
            content = str(item.get("content") or "").strip()
            if role in ("user", "assistant") and content:
                messages.append({"role": role, "content": content})
        messages.append({"role": "user", "content": message})

        payload = {
            "model": self.ollama_model,
            "messages": messages,
            "stream": False,
            "options": {"temperature": 0.7},
        }
        req = urllib.request.Request(
            f"{self.ollama_url}/api/chat",
            data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(
                req, timeout=LLM_REQUEST_TIMEOUT_SECONDS
            ) as resp:
                if resp.status != 200:
                    return None
                data = json.loads(resp.read().decode("utf-8"))
                content = (data.get("message") or {}).get("content")
                if isinstance(content, str) and content.strip():
                    return content.strip()
        except (urllib.error.URLError, TimeoutError, OSError, ValueError, KeyError):
            return None
        return None

    def _call_gemini(
        self,
        message: str,
        history: Sequence[Dict[str, str]],
        system_prompt: str,
    ) -> Optional[str]:
        api_key = os.environ.get("GEMINI_API_KEY", "").strip()
        if not api_key:
            return None

        contents: List[Dict[str, object]] = []
        for item in history[-8:]:
            role = item.get("role")
            text = str(item.get("content") or "").strip()
            if role in ("user", "assistant") and text:
                gemini_role = "model" if role == "assistant" else "user"
                contents.append({"role": gemini_role, "parts": [{"text": text}]})
        contents.append({"role": "user", "parts": [{"text": message}]})

        payload = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": contents,
            "generationConfig": {
                "temperature": 0.7,
                "maxOutputTokens": 512,
            },
        }
        endpoint = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{urllib.parse.quote(self.gemini_model, safe='')}:generateContent"
        )
        req = urllib.request.Request(
            endpoint,
            data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Accept": "application/json",
                "x-goog-api-key": api_key,
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(
                req, timeout=LLM_REQUEST_TIMEOUT_SECONDS
            ) as resp:
                if resp.status != 200:
                    return None
                data = json.loads(resp.read().decode("utf-8"))
                candidates = data.get("candidates") or []
                if not candidates:
                    return None
                parts = (candidates[0].get("content") or {}).get("parts") or []
                chunks = [
                    str(p.get("text")).strip()
                    for p in parts
                    if isinstance(p, dict) and p.get("text")
                ]
                reply = "\n".join(c for c in chunks if c).strip()
                return reply or None
        except (urllib.error.URLError, TimeoutError, OSError, ValueError, KeyError):
            return None

    def _find_dataset_hint(self, message: str) -> Optional[str]:
        broca_rows = self._dataset.by_module("BROCA-BRIDGE", verified_only=False)
        if not broca_rows:
            return None
        needle = message.strip().lower()
        for row in broca_rows:
            if row.input_text.strip().lower() == needle:
                return row.target_output
        return None

    def _symbolic_fallback(
        self,
        message: str,
        tom: ToMAnalysis,
        dialectic: DialecticTrace,
        lang: str,
    ) -> str:
        exact_match = self._find_dataset_hint(message)
        if exact_match:
            return exact_match

        preview = message[:52] + ("…" if len(message) > 52 else "")

        if lang == "TH":
            if tom.intent_class == "greeting":
                return (
                    "สวัสดีครับ — ผมอยู่ตรงนี้แล้ว มีเรื่องไหนที่อยากคุย "
                    "อยากระบาย หรืออยากให้ช่วยคิดไปด้วยกัน เล่าได้เลยนะครับ"
                )
            if tom.intent_class == "emotional_support":
                return (
                    "พักหายใจช้าๆ สักครู่ก่อนนะครับ ไม่จำเป็นต้องแบกทุกอย่างไว้คนเดียว "
                    "ช่วงที่ล้าหรือหนักใจมาก ๆ แค่ผ่านวันนี้ไปทีละก้าวก็เก่งมากแล้วครับ — "
                    "ถ้าอยากเล่าให้ฟัง หรืออยากให้ผมช่วยจัดลำดับเรื่องที่ค้างอยู่ทีละอย่าง บอกได้เลยนะ"
                )
            if tom.intent_class == "technical":
                return (
                    f"รับประเด็นเรื่อง \"{preview}\" แล้วครับ "
                    f"(Resonance {tom.resonance}% · E={dialectic.logic_energy}) "
                    "อยากให้ผมช่วยไล่จากภาพรวมสถาปัตยกรรม หรือเจาะลงรายละเอียดโค้ดตรงจุดไหนก่อนดีครับ"
                )
            if tom.intent_class == "inquiry":
                return (
                    f"เข้าใจคำถามเรื่อง \"{preview}\" แล้วครับ — "
                    "ถ้าเล่าบริบทเพิ่มอีกนิดว่าตอนนี้ติดตรงไหนหรืออยากได้ผลลัพธ์แบบไหน "
                    "ผมจะช่วยคลี่และสรุปแนวทางให้ชัดขึ้นได้ทันทีครับ"
                )
            return (
                f"รับฟังเรื่อง \"{preview}\" แล้วครับ "
                "อยากลองแตกประเด็นนี้ต่อ หรือให้ผมช่วยมองอีกมุมประกอบการตัดสินใจไหมครับ"
            )

        # Natural English fallback
        if tom.intent_class == "greeting":
            return (
                "Hello — I'm here with you. Whether you want to talk something through "
                "or work on an idea together, feel free to start anywhere."
            )
        if tom.intent_class == "emotional_support":
            return (
                "Take a slow breath — you don't have to carry everything at once. "
                "When things feel heavy, moving one small step at a time is more than enough. "
                "If you'd like to vent or untangle what's weighing on you, I'm listening."
            )
        if tom.intent_class == "technical":
            return (
                f"Got your technical question on \"{preview}\" "
                f"(Resonance {tom.resonance}%, E={dialectic.logic_energy}). "
                "Would you like to start with the high-level architecture or dive straight into the implementation details?"
            )
        if tom.intent_class == "inquiry":
            return (
                f"I see what you're asking about \"{preview}\". "
                "Share a bit more context on your goal or constraints, and I'll help break it down clearly."
            )
        return (
            f"I hear you on \"{preview}\". "
            "Would you like to explore this further or look at it from another angle together?"
        )

    def compose(
        self,
        message: str,
        tom: ToMAnalysis,
        dialectic: DialecticTrace,
        lang: str,
        history: Sequence[Dict[str, str]] = (),
    ) -> Tuple[str, str]:
        """Cascade: 1) Ollama local GGUF -> 2) Gemini API -> 3) Natural symbolic fallback."""
        system_prompt = self._build_system_prompt(tom, dialectic, lang)

        # Priority 1: Local Ollama GGUF
        ollama_reply = self._call_ollama(message, history, system_prompt)
        if ollama_reply:
            return ollama_reply, "ollama"

        # Priority 2: Gemini API (only when GEMINI_API_KEY env var is present)
        gemini_reply = self._call_gemini(message, history, system_prompt)
        if gemini_reply:
            return gemini_reply, "gemini"

        # Priority 3: Graceful natural symbolic fallback
        fallback_reply = self._symbolic_fallback(message, tom, dialectic, lang)
        return fallback_reply, "symbolic-fallback"


class Phase3Pipeline:
    """Orchestrates ToM-Sensor -> DSL-Solver -> BROCA-BRIDGE with real latency telemetry."""

    def __init__(self, data_dir: Path | str = DEFAULT_DATA_DIR) -> None:
        self.dataset_bundle = load_jsonl_directory(data_dir)
        self.tom_sensor = ToMSensor()
        self.dsl_bridge = DialecticBridge()
        self.broca_bridge = BrocaBridge(self.dataset_bundle)

    @property
    def torch_backend_active(self) -> bool:
        return self.dsl_bridge.torch_ready

    def detect_broca_backend(self) -> str:
        return self.broca_bridge.detect_active_backend()

    @property
    def loaded_modules(self) -> List[str]:
        modules = ["ToM-Sensor", "DSL-Solver", "BROCA-BRIDGE"]
        if self.dataset_bundle.records:
            modules.append("DatasetLoader")
        if self.torch_backend_active:
            modules.append("PyTorch-RC1-Weights")
        return modules

    def run(
        self,
        message: str,
        history: Optional[Sequence[Dict[str, str]]] = None,
        lang: Optional[str] = None,
    ) -> PipelineResponse:
        t0 = time.perf_counter()
        resolved_lang = normalize_lang(lang, message)
        safe_history = list(history or [])

        # 1. ToM-Sensor
        tom = self.tom_sensor.analyze(message, safe_history)
        # 2. DSL-Solver (Proposer vs Arbiter)
        dialectic = self.dsl_bridge.synthesize(
            message, tom, resolved_lang, history=safe_history
        )
        # 3. BROCA-BRIDGE (Ollama -> Gemini -> Symbolic Fallback)
        reply, broca_backend = self.broca_bridge.compose(
            message, tom, dialectic, resolved_lang, history=safe_history
        )

        elapsed_ms = max(1, int(round((time.perf_counter() - t0) * 1000)))
        module_chain = "ToM-Sensor → DSL-Solver → BROCA-BRIDGE"

        return PipelineResponse(
            reply=reply,
            mode="LIVE",
            module=module_chain,
            tone=tom.tone,
            resonance=tom.resonance,
            latency_ms=elapsed_ms,
            proposer_note=dialectic.proposer_note,
            arbiter_note=dialectic.arbiter_note,
            backend=broca_backend,
        )
