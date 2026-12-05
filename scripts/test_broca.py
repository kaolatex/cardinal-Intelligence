r"""Terminal streaming test script for Raphael (RC-1) + BROCA-BRIDGE Server.

Usage:
    .\.venv\Scripts\python.exe scripts\test_broca.py
    .\.venv\Scripts\python.exe scripts\test_broca.py --prompt "วันนี้เหนื่อยมากเลย ราฟาเอลช่วยปลอบหน่อย"
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import time
from pathlib import Path

_PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(_PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(_PROJECT_ROOT))

try:
    import httpx
except ModuleNotFoundError:
    _venv_py = (
        _PROJECT_ROOT
        / ".venv"
        / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    )
    if _venv_py.exists() and Path(sys.executable).resolve() != _venv_py.resolve():
        raise SystemExit(
            subprocess.call([str(_venv_py), str(Path(__file__).resolve()), *sys.argv[1:]])
        )
    raise


def _configure_console_utf8() -> None:
    for stream in (sys.stdout, sys.stderr, sys.stdin):
        reconfigure = getattr(stream, "reconfigure", None)
        if callable(reconfigure):
            try:
                reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def main() -> int:
    _configure_console_utf8()

    parser = argparse.ArgumentParser(
        description="Test Raphael (RC-1) Server + BROCA-BRIDGE Thai streaming."
    )
    parser.add_argument(
        "--url",
        default=os.getenv("RAPHAEL_SERVER_URL", "http://localhost:8000"),
        help="Base URL of Raphael FastAPI server (default: http://localhost:8000)",
    )
    parser.add_argument(
        "--prompt",
        default="สวัสดีราฟาเอล ช่วยสรุปสถานะระบบ RC-1 ให้ฟังหน่อย แล้ววันนี้ผมทำงานดึกมากเลย เหนื่อยนิดหน่อย",
        help="Thai prompt to send to Raphael",
    )
    parser.add_argument(
        "--no-rc1",
        action="store_true",
        help="Bypass RC-1 PyTorch telemetry and talk directly to BROCA-BRIDGE",
    )
    args = parser.parse_args()
    base_url = args.url.rstrip("/")

    print("=" * 64)
    print("  RAPHAEL (RC-1) // BROCA-BRIDGE STREAMING TEST")
    print("=" * 64)
    print(f"Server URL : {base_url}")

    # 1. Check /health
    print("\n[1/2] Checking GET /health ...")
    try:
        health_resp = httpx.get(f"{base_url}/health", timeout=8.0)
        health_resp.raise_for_status()
        health = health_resp.json()
    except httpx.ConnectError:
        print(f"[ERROR] ไม่สามารถเชื่อมต่อ Raphael Server ที่ {base_url} ได้")
        print("        กรุณารัน Server ก่อนด้วยคำสั่ง:")
        print("        .\\.venv\\Scripts\\python.exe -m uvicorn rc1.server:app --host 0.0.0.0 --port 8000")
        return 1
    except Exception as exc:
        print(f"[ERROR] Health check failed: {exc}")
        return 1

    ollama = health.get("ollama", {})
    rc1_core = health.get("rc1_core", {})
    print(f"  Overall Status : {health.get('status')}")
    print(f"  RC-1 Core      : loaded={rc1_core.get('loaded')} (device={rc1_core.get('device')})")
    print(
        f"  Ollama         : reachable={ollama.get('reachable')} | "
        f"model={ollama.get('target_model')} | ready={ollama.get('model_ready')}"
    )
    if ollama.get("error"):
        print(f"  Ollama Notice  : {ollama.get('error')}")

    if not ollama.get("reachable") or not ollama.get("model_ready"):
        print("\n[STOP] Ollama หรือโมเดล 'raphael-broca' ยังไม่พร้อมใช้งาน กรุณาตั้งค่าด้วย .\\scripts\\setup_ollama.ps1 ก่อน")
        return 2

    # 2. Stream Thai prompt via POST /api/chat (SSE)
    print(f"\n[2/2] Sending Thai prompt (Streaming SSE)...")
    print(f"  User    > {args.prompt}\n")
    print("  Raphael > ", end="", flush=True)

    payload = {
        "message": args.prompt,
        "stream": True,
        "use_rc1_core": not args.no_rc1,
    }

    started = time.perf_counter()
    first_token_at: float | None = None
    telemetry_info = None
    current_event = "message"

    try:
        with httpx.Client(timeout=httpx.Timeout(connect=10.0, read=180.0, write=30.0, pool=10.0)) as client:
            with client.stream("POST", f"{base_url}/api/chat", json=payload) as resp:
                if resp.status_code >= 400:
                    err_text = resp.read().decode("utf-8", errors="replace")
                    print(f"\n[ERROR] HTTP {resp.status_code}: {err_text}")
                    return 1

                for raw_line in resp.iter_lines():
                    line = raw_line.strip()
                    if not line:
                        continue
                    if line.startswith("event:"):
                        current_event = line[len("event:") :].strip()
                        continue
                    if not line.startswith("data:"):
                        continue

                    data_str = line[len("data:") :].strip()
                    try:
                        event_data = json.loads(data_str)
                    except json.JSONDecodeError:
                        continue

                    if current_event == "telemetry":
                        telemetry_info = event_data
                    elif current_event == "token":
                        delta = event_data.get("delta", "")
                        if delta:
                            if first_token_at is None:
                                first_token_at = time.perf_counter() - started
                            print(delta, end="", flush=True)
                    elif current_event == "error":
                        print(f"\n[STREAM ERROR] {event_data.get('message')}")
                        return 1
                    elif current_event == "done":
                        break
    except Exception as exc:
        print(f"\n[ERROR] Streaming interrupted: {exc}")
        return 1

    total_sec = time.perf_counter() - started
    print("\n")
    print("-" * 64)
    if telemetry_info:
        print(
            f"  RC-1 Telemetry : Resonance={telemetry_info.get('resonance_score')}% | "
            f"Alpha={telemetry_info.get('dynamic_alpha')} | "
            f"LogicEnergy={telemetry_info.get('logic_energy')} ({telemetry_info.get('dsl_status')})"
        )
    ttft_str = f"{first_token_at:.2f}s" if first_token_at is not None else "n/a"
    print(f"  Timing         : TTFT={ttft_str} | Total={total_sec:.2f}s")
    print("=" * 64)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
