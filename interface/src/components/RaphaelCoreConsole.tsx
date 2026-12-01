"use client";

import React, { useEffect, useState } from "react";
import { Cpu, Activity, Database, MessageSquare, Sparkles, X } from "lucide-react";
import {
  DATASET_MODULES,
  DatasetStatsPayload,
  MODULE_TARGETS,
  TOTAL_DATASET_TARGET,
} from "@/lib/datasetTypes";

export type MindState = "IDLE" | "THINKING" | "CONVERGED";

export interface CoreMindSnapshot {
  state: MindState;
  stimulus: string;
  proposerThoughtEn: string;
  proposerThoughtTh: string;
  arbiterCritiqueEn: string;
  arbiterCritiqueTh: string;
  brocaPreviewEn: string;
  brocaPreviewTh: string;
  iteration: number;
  resonanceScore: number;
  dynamicAlpha: number;
  logicEnergy: number;
  activeSurgeCount: number;
  totalTractCount: number;
}

interface RaphaelCoreConsoleProps {
  open: boolean;
  onClose: () => void;
  isTh: boolean;
  snapshot: CoreMindSnapshot;
}

const ONLINE_MODULES = [
  "L1 · PERCEPTION (384-D)",
  "L2 · PRG-ENGINE",
  "L3 · PIM-CORE",
  "L4 · DSL-SOLVER",
  "L5 · AIC-DAEMON",
];

const BLUEPRINT_MODULES = [
  { label: "L6 · ALS, ToM & BROCA", tag: "P3" },
  { label: "L7 · SAS-ENGINE", tag: "P4" },
  { label: "L8 · ACTION CORTEX", tag: "P5" },
];

const PHASE_SEGMENTS = [
  { code: "P1", status: "DONE", pct: 100 },
  { code: "P2", status: "DONE", pct: 100 },
  { code: "P3", status: "ACTIVE", pct: 55 },
  { code: "P4", status: "PLANNED", pct: 0 },
  { code: "P5", status: "VISION", pct: 0 },
];

const FALLBACK_STATS: DatasetStatsPayload = {
  configured: false,
  counts: {
    "ToM-Sensor": 0,
    "BROCA-BRIDGE": 0,
    "DSL-Solver": 0,
    "SAS-Engine": 0,
  },
  targets: MODULE_TARGETS,
  totalCount: 0,
  totalTarget: TOTAL_DATASET_TARGET,
};

export function RaphaelCoreConsole({
  open,
  onClose,
  isTh,
  snapshot,
}: RaphaelCoreConsoleProps) {
  const [datasetStats, setDatasetStats] =
    useState<DatasetStatsPayload>(FALLBACK_STATS);

  // Sync live public aggregate counts from /api/workspace/stats whenever opened
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);

    (async () => {
      try {
        const res = await fetch("/api/workspace/stats", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) return;
        const payload = (await res
          .json()
          .catch(() => null)) as DatasetStatsPayload | null;
        if (!controller.signal.aborted && payload && payload.counts) {
          setDatasetStats(payload);
        }
      } catch {
        // gracefully retain fallback counts if offline or aborted
      } finally {
        window.clearTimeout(timeoutId);
      }
    })();

    return () => {
      controller.abort();
      window.clearTimeout(timeoutId);
    };
  }, [open]);

  if (!open) return null;

  const isThinking = snapshot.state === "THINKING";
  const readinessPct = Math.min(
    100,
    Math.round(
      (datasetStats.totalCount / Math.max(1, datasetStats.totalTarget)) * 1000
    ) / 10
  );

  return (
    <aside
      aria-label="Raphael Core Consciousness Console"
      className="pointer-events-auto fixed right-4 top-16 z-40 flex max-h-[calc(100vh-148px)] w-[350px] flex-col overflow-y-auto border border-white/25 bg-black/88 p-4 shadow-[0_0_50px_rgba(0,0,0,0.85)] backdrop-blur-md sm:right-6 sm:w-[395px]"
    >
      {/* Tech Corner Brackets */}
      <span className="pointer-events-none absolute -left-[1px] -top-[1px] h-2 w-2 border-l border-t border-white" />
      <span className="pointer-events-none absolute -right-[1px] -top-[1px] h-2 w-2 border-r border-t border-white" />
      <span className="pointer-events-none absolute -bottom-[1px] -left-[1px] h-2 w-2 border-b border-l border-white" />
      <span className="pointer-events-none absolute -bottom-[1px] -right-[1px] h-2 w-2 border-b border-r border-white" />

      {/* Top Console Header */}
      <div className="flex items-center justify-between border-b border-white/15 pb-3">
        <div className="flex items-center gap-2">
          <Cpu className="h-3.5 w-3.5 text-white" />
          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.2em] text-white">
            RAPHAEL CORE CONSOLE
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-[#8A8A8A] transition-colors hover:text-white cursor-pointer"
          aria-label="Close Raphael Core Console"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* SECTION 1: Identity & Evolution Progress */}
      <div className="mt-3.5 border-b border-white/15 pb-3.5">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-mono text-sm font-semibold tracking-[0.08em] text-white">
              RAPHAEL // RC-1
            </div>
            <div className="font-mono text-[9.5px] text-[#A1A1AA]">
              {isTh
                ? "แกนจิตสำนึกสังเคราะห์เชิงรู้คิด 384 มิติ"
                : "384-D Convergent Cognitive Consciousness"}
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 border border-white bg-white px-2 py-0.5 font-mono text-[9.5px] font-semibold tracking-[0.12em] text-[#050505]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#050505] animate-pulse" />
            PHASE 03: ACTIVE
          </span>
        </div>

        {/* Overall 5-Phase Evolution Progress Bar */}
        <div className="mt-3">
          <div className="flex items-center justify-between font-mono text-[9.5px] text-[#8A8A8A]">
            <span>
              {isTh ? "ความคืบหน้ารวม 5 เฟส" : "5-PHASE MASTER EVOLUTION"}
            </span>
            <span className="text-white tabular-nums">51.0%</span>
          </div>
          <div className="mt-1.5 grid grid-cols-5 gap-1">
            {PHASE_SEGMENTS.map((seg) => (
              <div key={seg.code} className="space-y-1">
                <div className="h-1.5 w-full bg-[#18181B]">
                  <div
                    className={`h-full transition-all duration-500 ${
                      seg.status === "ACTIVE"
                        ? "bg-white"
                        : seg.status === "DONE"
                        ? "bg-[#B4B4BC]"
                        : "bg-[#52525B]"
                    }`}
                    style={{ width: `${seg.pct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between font-mono text-[8px] text-[#71717A]">
                  <span className={seg.pct > 0 ? "text-[#D4D4D8]" : ""}>
                    {seg.code}
                  </span>
                  <span>{seg.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ONLINE (L1-L5) vs BLUEPRINT (L6-L8) */}
        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          <div className="border border-white/15 bg-[#08080A] p-2">
            <div className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-white">
              ● ONLINE (L1–L5)
            </div>
            <ul className="mt-1.5 space-y-1 font-mono text-[9px] text-[#D4D4D8]">
              {ONLINE_MODULES.map((m) => (
                <li key={m} className="flex items-center gap-1.5 truncate">
                  <span className="h-1 w-1 shrink-0 bg-white" />
                  <span className="truncate">{m}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border border-dashed border-white/20 bg-[#050507] p-2">
            <div className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-[#A1A1AA]">
              ◌ BLUEPRINT (L6–L8)
            </div>
            <ul className="mt-1.5 space-y-1 font-mono text-[9px] text-[#8A8A8A]">
              {BLUEPRINT_MODULES.map((m) => (
                <li
                  key={m.label}
                  className="flex items-center justify-between gap-1"
                >
                  <span className="truncate">{m.label}</span>
                  <span className="shrink-0 border border-white/15 px-1 text-[8px] text-[#A1A1AA]">
                    {m.tag}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* SECTION 2: Live Mind Stream (Glass-Box Proposer <-> Arbiter + BROCA-BRIDGE) */}
      <div className="mt-3.5 border-b border-white/15 pb-3.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#A1A1AA]">
            <Activity className="h-3 w-3 text-white" />
            <span>{isTh ? "กระแสความคิดสด (GLASS-BOX)" : "LIVE MIND STREAM"}</span>
          </span>

          <span
            className={`inline-flex items-center gap-1 border px-2 py-0.5 font-mono text-[9px] tracking-[0.14em] ${
              isThinking
                ? "border-white bg-white text-[#050505] font-semibold"
                : snapshot.state === "CONVERGED"
                ? "border-white/50 bg-white/10 text-white"
                : "border-white/20 text-[#A1A1AA]"
            }`}
          >
            {isThinking && <Sparkles className="h-2.5 w-2.5 animate-spin" />}
            <span>{snapshot.state}</span>
          </span>
        </div>

        {/* Active Stimulus */}
        <div className="mt-2 border border-white/10 bg-[#050505] px-2.5 py-1.5 font-mono text-[9.5px] text-[#A1A1AA]">
          <span className="text-[#66666D]">STIMULUS: </span>
          <span className="text-white">{snapshot.stimulus}</span>
        </div>

        {/* Proposer vs Arbiter Dialectic Trace */}
        <div className="mt-2 space-y-1.5 border border-white/15 bg-[#070709] p-2.5 font-mono text-[9.5px] leading-relaxed">
          <div>
            <span className="text-white font-semibold">[PROPOSER] </span>
            <span className="text-[#D4D4D8]">
              {isTh ? snapshot.proposerThoughtTh : snapshot.proposerThoughtEn}
            </span>
          </div>
          <div className="border-t border-white/10 pt-1.5">
            <span className="text-[#A1A1AA] font-semibold">
              [ARBITER · ITER {snapshot.iteration}/8]{" "}
            </span>
            <span className="text-[#A1A1AA]">
              {isTh ? snapshot.arbiterCritiqueTh : snapshot.arbiterCritiqueEn}
            </span>
          </div>
        </div>

        {/* BROCA-BRIDGE Verbal Cortex Preview */}
        <div className="mt-2 border border-dashed border-white/25 bg-[#09090C] p-2.5">
          <div className="flex items-center justify-between font-mono text-[8.5px] uppercase tracking-[0.16em] text-[#A1A1AA]">
            <span className="inline-flex items-center gap-1.5 text-white">
              <MessageSquare className="h-3 w-3" />
              <span>BROCA-BRIDGE // VERBAL PREVIEW</span>
            </span>
            <span className="text-[#71717A]">[PHASE 03 SIM]</span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-[#F4F4F5]">
            “{isTh ? snapshot.brocaPreviewTh : snapshot.brocaPreviewEn}”
          </p>
        </div>
      </div>

      {/* SECTION 3: Training Dataset Readiness (Synced Live from /api/workspace/stats) */}
      <div className="mt-3.5 border-b border-white/15 pb-3.5">
        <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.16em]">
          <span className="inline-flex items-center gap-1.5 text-[#D4D4D8]">
            <Database className="h-3 w-3 text-white" />
            <span>
              {isTh ? "ความพร้อมข้อมูลฝึกสอน" : "TRAINING DATASET READINESS"}
            </span>
          </span>
          <span className="text-white tabular-nums">
            {datasetStats.totalCount}/{datasetStats.totalTarget} ({readinessPct}%)
          </span>
        </div>

        {/* Total Dataset Bar */}
        <div className="mt-1.5 h-1.5 w-full bg-[#18181B]">
          <div
            className="h-full bg-white transition-all duration-500"
            style={{ width: `${readinessPct}%` }}
          />
        </div>

        {/* Per-Module Mini Progress Bars */}
        <div className="mt-2.5 grid grid-cols-2 gap-2 font-mono text-[8.5px]">
          {DATASET_MODULES.map((mod) => {
            const count = datasetStats.counts[mod] ?? 0;
            const target = datasetStats.targets[mod] ?? MODULE_TARGETS[mod];
            const pct = Math.min(
              100,
              Math.round((count / Math.max(1, target)) * 100)
            );
            return (
              <div
                key={`console-ds-${mod}`}
                className="border border-white/10 bg-[#070709] p-1.5"
              >
                <div className="flex items-center justify-between text-[#A1A1AA]">
                  <span className="truncate text-[#E4E4E7]">{mod}</span>
                  <span className="shrink-0 tabular-nums">
                    {count}/{target}
                  </span>
                </div>
                <div className="mt-1 h-1 w-full bg-[#18181B]">
                  <div
                    className="h-full bg-[#D4D4D8] transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 4: Core Telemetry */}
      <div className="mt-3.5">
        <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#71717A]">
          {isTh ? "ค่าพารามิเตอร์แกนกลางเรียลไทม์" : "CORE TELEMETRY READOUT"}
        </div>

        <div className="mt-2 grid grid-cols-3 gap-2 font-mono text-[10px]">
          <div className="border border-white/10 bg-[#070709] p-2">
            <div className="text-[8px] text-[#71717A]">RESONANCE</div>
            <div className="mt-0.5 text-white tabular-nums">
              {snapshot.resonanceScore.toFixed(1)}%
            </div>
          </div>
          <div className="border border-white/10 bg-[#070709] p-2">
            <div className="text-[8px] text-[#71717A]">DYN ALPHA</div>
            <div className="mt-0.5 text-white tabular-nums">
              {snapshot.dynamicAlpha.toFixed(4)}
            </div>
          </div>
          <div className="border border-white/10 bg-[#070709] p-2">
            <div className="text-[8px] text-[#71717A]">LOGIC ENERGY</div>
            <div className="mt-0.5 text-white tabular-nums">
              {snapshot.logicEnergy.toFixed(3)}
            </div>
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between border border-white/10 bg-[#070709] px-2.5 py-1.5 font-mono text-[9.5px]">
          <span className="text-[#8A8A8A]">LATENT: 384-D (S^383)</span>
          <span className="text-white tabular-nums">
            ACTIVE TRACTS: {snapshot.activeSurgeCount} /{" "}
            {snapshot.totalTractCount.toLocaleString("en-US")}
          </span>
        </div>
      </div>
    </aside>
  );
}
