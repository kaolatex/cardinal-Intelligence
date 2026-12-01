"""Dataset Loader for RC-1 Phase 3 (.jsonl exported from /workspace).

Supports the 4 core Raphael Intelligence dataset modules:
- ToM-Sensor
- BROCA-BRIDGE
- DSL-Solver
- SAS-Engine
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Tuple

SUPPORTED_MODULES: Tuple[str, ...] = (
    "ToM-Sensor",
    "BROCA-BRIDGE",
    "DSL-Solver",
    "SAS-Engine",
)

SUPPORTED_STATUSES: Tuple[str, ...] = ("RAW", "VERIFIED")


@dataclass(frozen=True)
class DatasetRecord:
    """Single row exported from /workspace in JSON Lines (.jsonl) format."""

    id: str
    module: str
    input_text: str
    reasoning_or_tone: str
    target_output: str
    status: str = "RAW"
    created_at: str = ""


@dataclass
class DatasetBundle:
    """Collection of parsed records grouped for Phase 3 training or retrieval."""

    records: List[DatasetRecord] = field(default_factory=list)
    skipped_lines: int = 0
    source_files: List[str] = field(default_factory=list)

    def by_module(
        self, module: str, verified_only: bool = False
    ) -> List[DatasetRecord]:
        return [
            r
            for r in self.records
            if r.module == module and (not verified_only or r.status == "VERIFIED")
        ]

    def counts_by_module(self) -> Dict[str, int]:
        counts = {m: 0 for m in SUPPORTED_MODULES}
        for r in self.records:
            if r.module in counts:
                counts[r.module] += 1
        return counts


def _parse_record(raw: object) -> Optional[DatasetRecord]:
    if not isinstance(raw, dict):
        return None

    module = str(raw.get("module", "")).strip()
    input_text = str(raw.get("input_text", "")).strip()
    target_output = str(raw.get("target_output", "")).strip()

    if module not in SUPPORTED_MODULES or not input_text or not target_output:
        return None

    status = str(raw.get("status", "RAW")).strip().upper()
    if status not in SUPPORTED_STATUSES:
        status = "RAW"

    reasoning_or_tone = str(raw.get("reasoning_or_tone") or "").strip()
    record_id = str(raw.get("id") or "").strip()
    created_at = str(raw.get("created_at") or "").strip()

    return DatasetRecord(
        id=record_id,
        module=module,
        input_text=input_text,
        reasoning_or_tone=reasoning_or_tone,
        target_output=target_output,
        status=status,
        created_at=created_at,
    )


def load_jsonl_file(
    path: Path | str,
    modules: Optional[Iterable[str]] = None,
    verified_only: bool = False,
) -> DatasetBundle:
    """Load a single `.jsonl` file exported from `/workspace`."""
    file_path = Path(path)
    bundle = DatasetBundle()
    if not file_path.is_file():
        return bundle

    allowed_modules = set(modules) if modules is not None else set(SUPPORTED_MODULES)
    bundle.source_files.append(str(file_path))

    with file_path.open("r", encoding="utf-8-sig") as fh:
        for line in fh:
            stripped = line.strip()
            if not stripped:
                continue
            try:
                parsed = json.loads(stripped)
            except json.JSONDecodeError:
                bundle.skipped_lines += 1
                continue

            record = _parse_record(parsed)
            if record is None:
                bundle.skipped_lines += 1
                continue

            if record.module not in allowed_modules:
                continue
            if verified_only and record.status != "VERIFIED":
                continue

            bundle.records.append(record)

    return bundle


def load_jsonl_directory(
    directory: Path | str,
    modules: Optional[Iterable[str]] = None,
    verified_only: bool = False,
) -> DatasetBundle:
    """Load and merge all `.jsonl` files in a directory."""
    dir_path = Path(directory)
    merged = DatasetBundle()
    if not dir_path.is_dir():
        return merged

    for file_path in sorted(dir_path.glob("*.jsonl")):
        sub = load_jsonl_file(
            file_path, modules=modules, verified_only=verified_only
        )
        merged.records.extend(sub.records)
        merged.skipped_lines += sub.skipped_lines
        merged.source_files.extend(sub.source_files)

    return merged
