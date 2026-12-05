"use client";

import React, { useEffect, useRef, useState } from "react";
import * as echarts from "echarts";
import { Activity, Cpu, Database, MessageSquare, RotateCcw, Sliders, X } from "lucide-react";
import {
  DATASET_MODULES,
  DatasetStatsPayload,
  MODULE_TARGETS,
  TOTAL_DATASET_TARGET,
} from "@/lib/datasetTypes";
import {
  type CortexEngineState,
  type CortexTuners,
  type DslStatus,
  type SpatialNodeId,
} from "./useCortexEngine";
import { SPATIAL_NODES } from "./cortexSpatialLayout";

interface CortexDeepDiveDrawerProps {
  open: boolean;
  onClose: () => void;
  isTh: boolean;
  state: CortexEngineState;
  onSelectNode: (id: SpatialNodeId) => void;
  onUpdateTuners: (partial: Partial<CortexTuners>) => void;
  onResetMemory: () => void;
}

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

const ONLINE_MODULES = [
  "L1 · PERCEPTION (384-D)",
  "L2 · PRG-ENGINE",
  "L3 · PIM-CORE",
  "L4 · DSL-SOLVER",
  "L5 · AIC-DAEMON",
];

const BLUEPRINT_MODULES = [
  { label: "L6 · BROCA-BRIDGE 7B", tag: "P3" },
  { label: "L7 · SLLM PIPELINE", tag: "P4" },
  { label: "L8 · SELF-LEARNING", tag: "P5" },
];

const PHASE_SEGMENTS = [
  { code: "P1", status: "COMPLETED", pct: 100 },
  { code: "P2", status: "COMPLETED", pct: 100 },
  { code: "P3", status: "IN PROGRESS", pct: 55 },
  { code: "P4", status: "PLANNED", pct: 0 },
  { code: "P5", status: "PLANNED", pct: 0 },
];

const DSL_BADGE_CLASS: Record<DslStatus, string> = {
  PENDING: "border-white/[0.08] text-[#71717A]",
  RUNNING: "border-white/50 text-white animate-pulse",
  REJECTED: "border-white/20 text-[#A1A1AA]",
  PLATEAU: "border-amber-500/40 text-[#FBBF24]",
  CONVERGED: "border-amber-500/60 bg-amber-500/15 text-[#FBBF24]",
};

export function CortexDeepDiveDrawer({
  open,
  onClose,
  isTh,
  state,
  onSelectNode,
  onUpdateTuners,
  onResetMemory,
}: CortexDeepDiveDrawerProps) {
  const [datasetStats, setDatasetStats] = useState<DatasetStatsPayload>(FALLBACK_STATS);

  const heatmapRef = useRef<HTMLDivElement | null>(null);
  const scatterRef = useRef<HTMLDivElement | null>(null);
  const heatmapChartRef = useRef<echarts.ECharts | null>(null);
  const scatterChartRef = useRef<echarts.ECharts | null>(null);

  // Sync live public dataset counts from /api/workspace/stats whenever drawer opens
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
        const payload = (await res.json().catch(() => null)) as DatasetStatsPayload | null;
        if (!controller.signal.aborted && payload?.counts) {
          setDatasetStats(payload);
        }
      } catch {
        // retain fallback stats silently if offline
      } finally {
        window.clearTimeout(timeoutId);
      }
    })();

    return () => {
      controller.abort();
      window.clearTimeout(timeoutId);
    };
  }, [open]);

  // Initialize Apache ECharts when drawer is open
  useEffect(() => {
    if (!open) return;
    const hmEl = heatmapRef.current;
    const scEl = scatterRef.current;
    if (!hmEl || !scEl) return;

    const hmChart = echarts.init(hmEl, undefined, {
      renderer: "canvas",
      width: hmEl.clientWidth || 320,
      height: hmEl.clientHeight || 96,
    });
    const scChart = echarts.init(scEl, undefined, {
      renderer: "canvas",
      width: scEl.clientWidth || 320,
      height: scEl.clientHeight || 110,
    });

    heatmapChartRef.current = hmChart;
    scatterChartRef.current = scChart;

    hmChart.setOption({
      animation: false,
      backgroundColor: "transparent",
      grid: { top: 4, right: 4, bottom: 4, left: 4 },
      xAxis: { type: "category", data: Array.from({ length: 12 }, (_, i) => i), show: false },
      yAxis: { type: "category", data: Array.from({ length: 6 }, (_, i) => i), show: false },
      visualMap: {
        show: false,
        min: 0,
        max: 1,
        inRange: { color: ["#09090B", "#1F1F26", "#52525B", "#A1A1AA", "#FFFFFF", "#F59E0B"] },
      },
      series: [{ type: "heatmap", data: [], itemStyle: { borderColor: "#050505", borderWidth: 1 } }],
    });

    scChart.setOption({
      animation: false,
      backgroundColor: "transparent",
      grid: { top: 14, right: 10, bottom: 18, left: 26 },
      xAxis: {
        type: "value",
        min: 0,
        max: 1,
        splitNumber: 2,
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.12)" } },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.05)" } },
        axisLabel: { color: "#71717A", fontSize: 8, fontFamily: "monospace" },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 1,
        splitNumber: 2,
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.12)" } },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.05)" } },
        axisLabel: { color: "#71717A", fontSize: 8, fontFamily: "monospace" },
      },
      series: [
        { type: "scatter", symbolSize: 5, data: [] },
        {
          type: "line",
          symbol: "none",
          lineStyle: { color: "rgba(245,158,11,0.65)", width: 1, type: "dashed" },
          data: [
            [0, 1 - state.tuners.gateThreshold],
            [1, 1 - state.tuners.gateThreshold],
          ],
        },
      ],
    });

    const resizeObserver = new ResizeObserver(() => {
      if (hmEl.clientWidth > 0 && hmEl.clientHeight > 0) hmChart.resize();
      if (scEl.clientWidth > 0 && scEl.clientHeight > 0) scChart.resize();
    });
    resizeObserver.observe(hmEl);
    resizeObserver.observe(scEl);

    return () => {
      resizeObserver.disconnect();
      hmChart.dispose();
      scChart.dispose();
      heatmapChartRef.current = null;
      scatterChartRef.current = null;
    };
  }, [open, state.tuners.gateThreshold]);

  // Live Heatmap updates
  useEffect(() => {
    const chart = heatmapChartRef.current;
    if (!chart) return;
    const points: Array<[number, number, number]> = [];
    for (let r = 0; r < state.vectorMatrix.length; r++) {
      for (let c = 0; c < state.vectorMatrix[r].length; c++) {
        points.push([c, r, state.vectorMatrix[r][c]]);
      }
    }
    chart.setOption({ series: [{ data: points }] }, { lazyUpdate: true });
  }, [state.vectorMatrix]);

  // Live Scatter & Dynamic Gate Threshold updates
  useEffect(() => {
    const chart = scatterChartRef.current;
    if (!chart) return;
    const minConf = 1 - state.tuners.gateThreshold;
    const styled = state.confidencePoints.map(([entropy, conf]) => ({
      value: [entropy, conf],
      itemStyle: {
        color: conf >= minConf && entropy < state.tuners.surpriseLockThreshold ? "#FBBF24" : "#FFFFFF",
      },
    }));
    chart.setOption(
      {
        series: [
          { data: styled },
          {
            data: [
              [0, minConf],
              [1, minConf],
            ],
          },
        ],
      },
      { lazyUpdate: true }
    );
  }, [state.confidencePoints, state.tuners.gateThreshold, state.tuners.surpriseLockThreshold]);

  if (!open) return null;

  const activeNodeSpec =
    SPATIAL_NODES.find((n) => n.id === (state.selectedNode ?? "core")) ?? SPATIAL_NODES[0];
  const readinessPct = Math.min(
    100,
    Math.round((datasetStats.totalCount / Math.max(1, datasetStats.totalTarget)) * 1000) / 10
  );

  return (
    <aside
      aria-label="Contextual Deep-Dive Glass Inspector"
      className="fixed bottom-20 right-3 top-14 z-30 flex w-[calc(100vw-24px)] flex-col overflow-y-auto border border-white/15 bg-[#0A0A0C]/86 p-4 font-mono shadow-[0_0_50px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:w-[400px]"
    >
      {/* Tactical Corner Brackets */}
      <span className="pointer-events-none absolute -left-[1px] -top-[1px] h-2 w-2 border-l border-t border-white" />
      <span className="pointer-events-none absolute -right-[1px] -top-[1px] h-2 w-2 border-r border-t border-white" />
      <span className="pointer-events-none absolute -bottom-[1px] -left-[1px] h-2 w-2 border-b border-l border-white" />
      <span className="pointer-events-none absolute -bottom-[1px] -right-[1px] h-2 w-2 border-b border-r border-white" />

      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/[0.10] pb-2.5">
        <div className="flex items-center gap-2">
          <Cpu className="h-3.5 w-3.5 text-[#F59E0B]" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white">
            RC-1 DEEP-DIVE INSPECTOR
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-[#8A8A8A] transition-colors hover:text-white cursor-pointer"
          aria-label="Close inspector drawer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* SECTION 1: 3D Node Quick-Jump & Active Module Info */}
      <div className="mt-3 border-b border-white/[0.10] pb-3">
        <div className="grid grid-cols-6 gap-1">
          {SPATIAL_NODES.map((n) => {
            const active = activeNodeSpec.id === n.id;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => onSelectNode(n.id)}
                className={`border py-1 text-[8.5px] tracking-[0.1em] transition-colors cursor-pointer ${
                  active
                    ? "border-amber-500/70 bg-amber-500/15 text-[#FBBF24] font-semibold"
                    : "border-white/[0.08] bg-[#050505] text-[#A1A1AA] hover:border-white/40 hover:text-white"
                }`}
              >
                {n.id.toUpperCase()}
              </button>
            );
          })}
        </div>

        <div className="mt-2.5 flex items-start justify-between gap-2">
          <div>
            <div className="text-xs font-semibold tracking-[0.08em] text-white">
              {activeNodeSpec.label}
            </div>
            <div className="mt-0.5 text-[9.5px] text-[#A1A1AA]">
              {isTh ? activeNodeSpec.subtitleTh : activeNodeSpec.subtitleEn}
            </div>
          </div>
          <span className="shrink-0 border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[8.5px] text-[#FBBF24]">
            {activeNodeSpec.code}
          </span>
        </div>

        <div className="mt-2 border border-white/[0.08] bg-[#050505] px-2.5 py-1.5 text-[9.5px] text-[#FBBF24]">
          {activeNodeSpec.equation}
        </div>
      </div>

      {/* SECTION 2: Live Parameter Tuners */}
      <div className="mt-3 border-b border-white/[0.10] pb-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[9.5px] uppercase tracking-[0.18em] text-[#A1A1AA]">
            <Sliders className="h-3 w-3 text-[#F59E0B]" />
            <span>{isTh ? "จูนพารามิเตอร์ RC-1 สด" : "LIVE PARAMETER TUNERS"}</span>
          </span>
          <button
            type="button"
            onClick={onResetMemory}
            className="inline-flex items-center gap-1 border border-white/15 bg-[#050505] px-2 py-0.5 text-[8.5px] text-[#D4D4D8] transition-colors hover:border-amber-500/60 hover:text-[#FBBF24] cursor-pointer"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            <span>{isTh ? "ล้างความจำ" : "RESET RC-1"}</span>
          </button>
        </div>

        <div className="mt-2.5 space-y-2.5 text-[9.5px] tabular-nums">
          <div>
            <div className="flex justify-between text-[#A1A1AA]">
              <span>DSL GATE THRESHOLD (E &lt; x)</span>
              <span className="text-[#FBBF24]">{state.tuners.gateThreshold.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={0.40}
              step={0.01}
              value={state.tuners.gateThreshold}
              onChange={(e) => onUpdateTuners({ gateThreshold: Number(e.target.value) })}
              className="mt-1 h-1 w-full cursor-pointer accent-[#F59E0B]"
            />
          </div>

          <div>
            <div className="flex justify-between text-[#A1A1AA]">
              <span>MAX DSL ITERATIONS</span>
              <span className="text-white">{state.tuners.maxDslIterations} / 8</span>
            </div>
            <input
              type="range"
              min={1}
              max={8}
              step={1}
              value={state.tuners.maxDslIterations}
              onChange={(e) => onUpdateTuners({ maxDslIterations: Number(e.target.value) })}
              className="mt-1 h-1 w-full cursor-pointer accent-white"
            />
          </div>

          <div>
            <div className="flex justify-between text-[#A1A1AA]">
              <span>PIM SURPRISE LOCK GATE</span>
              <span className="text-white">{state.tuners.surpriseLockThreshold.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.30}
              max={0.90}
              step={0.05}
              value={state.tuners.surpriseLockThreshold}
              onChange={(e) => onUpdateTuners({ surpriseLockThreshold: Number(e.target.value) })}
              className="mt-1 h-1 w-full cursor-pointer accent-white"
            />
          </div>
        </div>
      </div>

      {/* SECTION 3: DSL-Solver Dialectic Loop + Glass-Box Mind Stream */}
      <div className="mt-3 border-b border-white/[0.10] pb-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[9.5px] uppercase tracking-[0.18em] text-[#A1A1AA]">
            <Activity className="h-3 w-3 text-white" />
            <span>{isTh ? "ลูปวิภาษวิธี & จิตสำนึกสด" : "DSL DIALECTIC & MIND STREAM"}</span>
          </span>
          <span className="text-[9px] text-[#FBBF24] tabular-nums">
            {state.dslCompleted}/{state.tuners.maxDslIterations}
          </span>
        </div>

        {/* Iteration bars */}
        <div className="mt-2 space-y-1">
          {state.dslIterations.slice(0, state.tuners.maxDslIterations).map((it) => {
            const pct = Math.min(100, Math.max(0, it.energy * 100));
            const ok = it.energy > 0 && it.energy < state.tuners.gateThreshold;
            return (
              <div key={it.iter} className="grid grid-cols-12 items-center gap-1.5 text-[8.5px] tabular-nums">
                <span className="col-span-2 text-[#71717A]">#{String(it.iter).padStart(2, "0")}</span>
                <div className="col-span-5 h-1.5 bg-white/[0.06]">
                  <div
                    className={`h-full transition-all ${ok ? "bg-[#F59E0B]" : "bg-white/75"}`}
                    style={{ width: `${it.status === "PENDING" ? 0 : Math.max(6, pct)}%` }}
                  />
                </div>
                <span className="col-span-2 text-right text-white">
                  {it.status === "PENDING" ? "—" : it.energy.toFixed(3)}
                </span>
                <span className={`col-span-3 truncate border px-1 text-center text-[7.5px] ${DSL_BADGE_CLASS[it.status]}`}>
                  {it.status}
                </span>
              </div>
            );
          })}
        </div>

        {/* Proposer vs Arbiter + BROCA Preview */}
        <div className="mt-2.5 space-y-1.5 border border-white/[0.08] bg-[#050505] p-2 text-[9px] leading-relaxed">
          <div>
            <span className="font-semibold text-white">[PROPOSER] </span>
            <span className="text-[#D4D4D8]">
              {isTh ? state.mindSnapshot.proposerThoughtTh : state.mindSnapshot.proposerThoughtEn}
            </span>
          </div>
          <div className="border-t border-white/[0.06] pt-1">
            <span className="font-semibold text-[#FBBF24]">[ARBITER] </span>
            <span className="text-[#A1A1AA]">
              {isTh ? state.mindSnapshot.arbiterCritiqueTh : state.mindSnapshot.arbiterCritiqueEn}
            </span>
          </div>
          <div className="border-t border-dashed border-white/[0.10] pt-1">
            <span className="inline-flex items-center gap-1 text-[8px] uppercase tracking-[0.14em] text-white">
              <MessageSquare className="h-2.5 w-2.5 text-[#F59E0B]" /> BROCA-BRIDGE PREVIEW:
            </span>
            <p className="mt-0.5 line-clamp-3 text-[#E4E4E7]">
              {isTh ? state.mindSnapshot.brocaPreviewTh : state.mindSnapshot.brocaPreviewEn}
            </p>
          </div>
        </div>
      </div>

      {/* SECTION 4: Apache ECharts (12x6 Vector Heatmap + Confidence vs Entropy) */}
      <div className="mt-3 space-y-2 border-b border-white/[0.10] pb-3">
        <div className="text-[9px] uppercase tracking-[0.18em] text-[#71717A]">
          384-D VECTOR MANIFOLD &amp; CONFIDENCE SPECTRUM
        </div>
        <div className="relative h-24 border border-white/[0.07] bg-[#050505]">
          <span className="pointer-events-none absolute left-1.5 top-1 z-10 text-[7.5px] tracking-[0.14em] text-[#71717A]">
            PIM / DSL LATENT MATRIX (12×6)
          </span>
          <div ref={heatmapRef} className="h-full w-full" />
        </div>
        <div className="relative h-28 border border-white/[0.07] bg-[#050505]">
          <span className="pointer-events-none absolute right-1.5 top-1 z-10 text-[7.5px] tracking-[0.14em] text-[#71717A]">
            CONFIDENCE VS ENTROPY
          </span>
          <div ref={scatterRef} className="h-full w-full" />
        </div>
      </div>

      {/* SECTION 5: Dataset Readiness + Architecture & 5-Phase Evolution */}
      <div className="mt-3 space-y-2.5">
        <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.16em]">
          <span className="inline-flex items-center gap-1.5 text-[#D4D4D8]">
            <Database className="h-3 w-3 text-white" />
            <span>{isTh ? "ความพร้อมชุดข้อมูล" : "TRAINING DATASET READINESS"}</span>
          </span>
          <span className="text-white tabular-nums">
            {datasetStats.totalCount}/{datasetStats.totalTarget} ({readinessPct}%)
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 text-[8.5px]">
          {DATASET_MODULES.map((mod) => {
            const count = datasetStats.counts[mod] ?? 0;
            const target = datasetStats.targets[mod] ?? MODULE_TARGETS[mod];
            const pct = Math.min(100, Math.round((count / Math.max(1, target)) * 100));
            return (
              <div key={mod} className="border border-white/[0.08] bg-[#050505] p-1.5">
                <div className="flex justify-between text-[#D4D4D8] tabular-nums">
                  <span className="truncate">{mod}</span>
                  <span>{count}/{target}</span>
                </div>
                <div className="mt-1 h-1 bg-white/[0.06]">
                  <div className="h-full bg-white/80" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Online L1-L5 & Blueprint L6-L8 */}
        <div className="grid grid-cols-2 gap-1.5 text-[8px]">
          <div className="border border-white/[0.08] bg-[#050505] p-2">
            <div className="text-white">● ONLINE (L1–L5)</div>
            <ul className="mt-1 space-y-0.5 text-[#A1A1AA]">
              {ONLINE_MODULES.map((m) => (
                <li key={m} className="truncate">{m}</li>
              ))}
            </ul>
          </div>
          <div className="border border-dashed border-white/15 bg-[#050505] p-2">
            <div className="text-[#FBBF24]">◌ CARDINAL STACK</div>
            <ul className="mt-1 space-y-0.5 text-[#A1A1AA]">
              {BLUEPRINT_MODULES.map((m) => (
                <li key={m.label} className="flex justify-between">
                  <span className="truncate">{m.label}</span>
                  <span className="text-[#71717A]">{m.tag}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* 5-Phase Progress */}
        <div className="grid grid-cols-5 gap-1 text-[7.5px] tabular-nums">
          {PHASE_SEGMENTS.map((seg) => (
            <div key={seg.code}>
              <div className="h-1 bg-white/10">
                <div
                  className={`h-full ${
                    seg.status === "IN PROGRESS" ? "bg-[#F59E0B]" : seg.pct === 100 ? "bg-white" : "bg-white/20"
                  }`}
                  style={{ width: `${seg.pct}%` }}
                />
              </div>
              <div className="mt-0.5 flex justify-between text-[#71717A]">
                <span className="text-[#D4D4D8]">{seg.code}</span>
                <span>{seg.pct}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
