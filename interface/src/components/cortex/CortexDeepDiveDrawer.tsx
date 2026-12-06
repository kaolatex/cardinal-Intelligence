"use client";

import React, { useEffect, useRef, useState } from "react";
import * as echarts from "echarts";
import { Activity, Cpu, Database, RotateCcw, Sliders, Terminal, X } from "lucide-react";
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

const PHASE_SEGMENTS = [
  { code: "P1", statusEn: "COMPLETED", statusTh: "เสร็จสมบูรณ์", pct: 100 },
  { code: "P2", statusEn: "COMPLETED", statusTh: "เสร็จสมบูรณ์", pct: 100 },
  { code: "P3", statusEn: "IN PROGRESS", statusTh: "กำลังพัฒนา", pct: 85 },
  { code: "P4", statusEn: "PLANNED", statusTh: "ตามแผน", pct: 0 },
  { code: "P5", statusEn: "PLANNED", statusTh: "ตามแผน", pct: 0 },
];

const DSL_BADGE_CLASS: Record<DslStatus, string> = {
  PENDING: "border-white/15 text-[#94A3B8]",
  RUNNING: "border-white/65 text-white animate-pulse",
  REJECTED: "border-white/25 text-[#D4D4D8]",
  PLATEAU: "border-white/35 text-[#E4E4E7]",
  CONVERGED: "border-[#93B9E8]/70 bg-white/[0.08] text-white",
  MAX_STEPS: "border-white/40 bg-white/[0.06] text-white",
};

function dslStatusLabel(status: DslStatus, isTh: boolean): string {
  if (!isTh) return status;
  switch (status) {
    case "PENDING":
      return "รอประมวลผล";
    case "RUNNING":
      return "กำลังคิด";
    case "REJECTED":
      return "ปรับแก้ต่อ";
    case "PLATEAU":
      return "พลังงานนิ่ง";
    case "CONVERGED":
      return "ลู่เข้าสำเร็จ";
    case "MAX_STEPS":
      return "ครบรอบสูงสุด";
  }
}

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
        // ignore if offline
      } finally {
        window.clearTimeout(timeoutId);
      }
    })();

    return () => {
      controller.abort();
      window.clearTimeout(timeoutId);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const hmEl = heatmapRef.current;
    const scEl = scatterRef.current;
    if (!hmEl || !scEl) return;

    const hmChart = echarts.init(hmEl, undefined, {
      renderer: "canvas",
      width: hmEl.clientWidth || 380,
      height: hmEl.clientHeight || 108,
    });
    const scChart = echarts.init(scEl, undefined, {
      renderer: "canvas",
      width: scEl.clientWidth || 380,
      height: scEl.clientHeight || 124,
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
        inRange: { color: ["#050506", "#18181B", "#3F3F46", "#71717A", "#D4D4D8", "#FFFFFF"] },
      },
      series: [{ type: "heatmap", data: [], itemStyle: { borderColor: "#000000", borderWidth: 1 } }],
    });

    scChart.setOption({
      animation: false,
      backgroundColor: "transparent",
      grid: { top: 18, right: 12, bottom: 22, left: 32 },
      xAxis: {
        type: "value",
        min: 0,
        max: 1,
        splitNumber: 2,
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.18)" } },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
        axisLabel: { color: "#CBD5E1", fontSize: 10, fontFamily: "monospace" },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 1,
        splitNumber: 2,
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.18)" } },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
        axisLabel: { color: "#CBD5E1", fontSize: 10, fontFamily: "monospace" },
      },
      series: [
        { type: "scatter", symbolSize: 7, data: [] },
        {
          type: "line",
          symbol: "none",
          lineStyle: { color: "rgba(255,255,255,0.45)", width: 1.2, type: "dashed" },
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

  useEffect(() => {
    const chart = scatterChartRef.current;
    if (!chart) return;
    const minConf = 1 - state.tuners.gateThreshold;
    const styled = state.confidencePoints.map(([entropy, conf]) => ({
      value: [entropy, conf],
      itemStyle: {
        color: conf >= minConf && entropy < state.tuners.surpriseLockThreshold ? "#93B9E8" : "#FFFFFF",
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

  // Build real latest-turn key-value rows for whichever 3D node is selected
  const nodeMetrics: Array<{ label: string; value: string }> = (() => {
    const nt = state.nodeTelemetry;
    switch (activeNodeSpec.id) {
      case "prg":
        return nt.prg
          ? [
              { label: isTh ? "ความสอดคล้อง (Resonance)" : "Resonance Score", value: `${nt.prg.resonanceScore.toFixed(2)}%` },
              { label: "Surprise Entropy (s_t)", value: nt.prg.surpriseEntropy.toFixed(4) },
              { label: "Cosine Similarity", value: nt.prg.cosineSimilarity.toFixed(4) },
              { label: isTh ? "สถานะเกต" : "Gate Status", value: nt.prg.gateStatus },
              { label: isTh ? "เวลาเข้ารหัส + PRG" : "Encode + PRG Latency", value: `${(nt.prg.encodeMs + nt.prg.prgMs).toFixed(2)} ms` },
            ]
          : [];
      case "pim":
        return nt.pim
          ? [
              { label: isTh ? "จำนวนเทิร์น" : "Turn Count", value: `#${nt.pim.turnCount}` },
              { label: "Dynamic EMA α_t", value: nt.pim.alpha.toFixed(4) },
              { label: isTh ? "คงเจตนาหลักเดิม" : "Anchor Retention", value: `${nt.pim.anchorRetentionPct.toFixed(2)}%` },
              { label: isTh ? "การขยับ Manifold" : "Manifold Shift", value: nt.pim.manifoldShift.toFixed(5) },
              { label: isTh ? "โหมดล็อกเจตนา" : "Lock Mode", value: nt.pim.lockMode },
            ]
          : [];
      case "dsl":
        return nt.dsl
          ? [
              { label: isTh ? "รอบที่ใช้" : "Steps Used", value: `${nt.dsl.stepsUsed} / ${nt.dsl.maxSteps}` },
              { label: isTh ? "พลังงานเริ่มต้น → สุดท้าย" : "Initial → Final Energy", value: `${nt.dsl.initialEnergy.toFixed(4)} → ${nt.dsl.finalEnergy.toFixed(4)}` },
              { label: isTh ? "สถานะการลู่เข้า" : "Convergence Status", value: nt.dsl.status },
              {
                label: isTh ? "น้ำหนัก dsl_phase2.pt" : "Weights Loaded",
                value: nt.dsl.weightsLoaded
                  ? isTh
                    ? "โหลดแล้ว"
                    : "LOADED"
                  : isTh
                  ? "ยังไม่โหลด"
                  : "UNTRAINED",
              },
              { label: isTh ? "เวลาประมวลผล DSL" : "DSL Latency", value: `${nt.dsl.latencyMs.toFixed(2)} ms` },
            ]
          : [];
      case "broca":
        return nt.broca
          ? [
              { label: isTh ? "โมเดล Ollama ที่เชื่อมต่อ" : "Connected Ollama Model", value: state.brocaTargetModel },
              { label: isTh ? "แหล่งสร้างคำตอบ" : "Generation Source", value: nt.broca.source },
              { label: isTh ? "จำนวนโทเคน" : "Tokens Generated", value: String(nt.broca.tokenCount) },
              { label: isTh ? "ความสอดคล้องกับเจตนา" : "Output ↔ Intent Align", value: `${nt.broca.intentAlignmentPct.toFixed(1)}%` },
              { label: isTh ? "เวลาสร้างคำตอบ" : "BROCA Latency", value: `${Math.round(nt.broca.latencyMs)} ms` },
            ]
          : [
              { label: isTh ? "โมเดล Ollama ที่เชื่อมต่อ" : "Connected Ollama Model", value: state.brocaTargetModel },
              {
                label: isTh ? "สถานะ BROCA-BRIDGE 7B" : "BROCA-BRIDGE 7B Status",
                value: state.brocaModelReady
                  ? isTh
                    ? "พร้อมใช้งาน (ออนไลน์)"
                    : "READY (ONLINE)"
                  : isTh
                  ? "ออฟไลน์"
                  : "OFFLINE",
              },
            ];
      case "aic":
        return nt.aic
          ? [
              { label: isTh ? "รอบการทำงาน AIC" : "Idle Cycle Count", value: `#${nt.aic.cycleCount}` },
              { label: isTh ? "ความสอดคล้องกับเจตนา" : "Intent Alignment", value: `${nt.aic.intentAlignmentPct.toFixed(2)}%` },
              { label: isTh ? "ความสอดคล้องกับสถานะล่าสุด" : "State Alignment", value: `${nt.aic.stateAlignmentPct.toFixed(2)}%` },
              { label: isTh ? "น้ำหนักเจตนา / สถานะ" : "Intent / State Weight", value: `${nt.aic.intentWeight.toFixed(2)} / ${nt.aic.stateWeight.toFixed(2)}` },
              { label: isTh ? "เวลาสังเคราะห์ AIC" : "AIC Latency", value: `${nt.aic.latencyMs.toFixed(2)} ms` },
            ]
          : [];
      default:
        return [
          { label: isTh ? "อุปกรณ์ประมวลผล" : "Compute Device", value: state.rc1Device?.toUpperCase() || "—" },
          { label: isTh ? "จำนวนเทิร์นจริง" : "Live Turns", value: String(state.turnCount) },
          { label: isTh ? "เวลาทั้งรอบล่าสุด" : "Last Cycle Latency", value: state.latencyMs > 0 ? `${state.latencyMs} ms` : "—" },
          { label: isTh ? "เจตนาหลักที่ล็อกไว้" : "Locked Core Intent", value: state.intent || (isTh ? "(ยังไม่ได้ตั้งค่า)" : "(cold start)") },
        ];
    }
  })();

  return (
    <aside
      aria-label={isTh ? "เจาะลึกโหนด RC-1" : "RC-1 Node Inspector"}
      className="fixed bottom-24 right-3 top-16 z-30 flex w-[calc(100vw-24px)] flex-col overflow-y-auto border border-white/18 bg-[#020204]/95 p-4 shadow-[0_0_50px_rgba(0,0,0,0.92)] backdrop-blur-xl sm:w-[440px]"
    >
      <span className="pointer-events-none absolute -left-[1px] -top-[1px] h-2.5 w-2.5 border-l-2 border-t-2 border-white/75" />
      <span className="pointer-events-none absolute -right-[1px] -top-[1px] h-2.5 w-2.5 border-r-2 border-t-2 border-white/75" />
      <span className="pointer-events-none absolute -bottom-[1px] -left-[1px] h-2.5 w-2.5 border-b-2 border-l-2 border-white/75" />
      <span className="pointer-events-none absolute -bottom-[1px] -right-[1px] h-2.5 w-2.5 border-b-2 border-r-2 border-white/75" />

      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/12 pb-3">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-white/80" />
          <span className="text-[13.5px] font-semibold text-white">
            {isTh ? "เจาะลึกโหนด RC-1" : "RC-1 NODE INSPECTOR"}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-[#CBD5E1] transition-colors hover:text-white cursor-pointer"
          aria-label={isTh ? "ปิดแผงวิเคราะห์" : "Close inspector drawer"}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* SECTION 1: Selected 3D Node Real Telemetry */}
      <div className="mt-3.5 border-b border-white/12 pb-3.5">
        <div className="grid grid-cols-6 gap-1">
          {SPATIAL_NODES.map((n) => {
            const active = activeNodeSpec.id === n.id;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => onSelectNode(n.id)}
                className={`border py-1.5 text-[11px] transition-colors cursor-pointer ${
                  active
                    ? "border-[#93B9E8]/75 bg-white/[0.10] text-white font-semibold"
                    : "border-white/12 bg-[#000000] text-[#A1A1AA] hover:border-white/50 hover:text-white"
                }`}
              >
                {n.id.toUpperCase()}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex items-start justify-between gap-2">
          <div>
            <div className="text-[14px] font-semibold text-white">{activeNodeSpec.label}</div>
            <div className="mt-0.5 text-[12px] text-[#CBD5E1]">
              {isTh ? activeNodeSpec.subtitleTh : activeNodeSpec.subtitleEn}
            </div>
          </div>
          <span className="shrink-0 border border-white/25 bg-white/[0.06] px-2 py-0.5 text-[11px] font-semibold text-white">
            {activeNodeSpec.code}
          </span>
        </div>

        <div className="mt-2.5 border border-white/10 bg-[#000000] px-2.5 py-2 text-[11.5px] text-[#E4E4E7]">
          {activeNodeSpec.equation}
        </div>

        {/* Real Latest-Turn Metrics for This Selected Node */}
        <div className="mt-2.5 border border-white/10 bg-[#050505] p-2.5 text-[11.5px] tabular-nums">
          {nodeMetrics.length > 0 ? (
            <div className="space-y-1.5">
              {nodeMetrics.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3">
                  <span className="text-[#CBD5E1]">{row.label}</span>
                  <span className="truncate font-semibold text-white">{row.value}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center text-[#94A3B8]">
              {isTh
                ? "ยังไม่มีข้อมูลรอบประมวลผลของโมดูลนี้ — ส่งคำสั่งเพื่อเก็บค่าจริง"
                : "No live turn captured for this module yet — dispatch a prompt."}
            </div>
          )}
        </div>
      </div>

      {/* SECTION 2: Live Parameter Tuners (Synced to rc1/api_server.py) */}
      <div className="mt-3.5 border-b border-white/12 pb-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-white">
            <Sliders className="h-3.5 w-3.5 text-white/80" />
            <span>{isTh ? "ปรับจูนพารามิเตอร์ RC-1 สด" : "LIVE PARAMETER TUNERS"}</span>
          </span>
          <button
            type="button"
            onClick={onResetMemory}
            className="inline-flex items-center gap-1 border border-white/20 bg-[#000000] px-2.5 py-1 text-[11px] text-[#E4E4E7] transition-colors hover:border-white/60 hover:text-white cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{isTh ? "ล้างความจำ" : "RESET RC-1"}</span>
          </button>
        </div>

        <div className="mt-1.5 text-[11px]">
          {state.tunersSynced ? (
            <span className="text-[#93B9E8]">
              ● {isTh ? "ซิงก์ค่าพารามิเตอร์กับเซิร์ฟเวอร์ RC-1 จริงแล้ว" : "Synced directly to live rc1/api_server.py"}
            </span>
          ) : (
            <span className="text-[#94A3B8]">
              ○ {isTh ? "รอเชื่อมต่อ RC-1 เพื่อส่งค่าพารามิเตอร์" : "Awaiting live RC-1 backend sync"}
            </span>
          )}
        </div>

        <div className="mt-3 space-y-3 text-[12px] tabular-nums">
          <div>
            <div className="flex justify-between text-[#E4E4E7]">
              <span>{isTh ? "เกณฑ์ผ่านพลังงานตรรกะ DSL (E < x)" : "DSL GATE THRESHOLD (E < x)"}</span>
              <span className="font-semibold text-white">{state.tuners.gateThreshold.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={0.4}
              step={0.01}
              value={state.tuners.gateThreshold}
              onChange={(e) => onUpdateTuners({ gateThreshold: Number(e.target.value) })}
              className="mt-1.5 h-1.5 w-full cursor-pointer accent-[#93B9E8]"
            />
          </div>

          <div>
            <div className="flex justify-between text-[#E4E4E7]">
              <span>{isTh ? "จำนวนรอบวิภาษวิธีสูงสุด (DSL)" : "MAX DSL ITERATIONS"}</span>
              <span className="font-semibold text-white">{state.tuners.maxDslIterations} / 8</span>
            </div>
            <input
              type="range"
              min={1}
              max={8}
              step={1}
              value={state.tuners.maxDslIterations}
              onChange={(e) => onUpdateTuners({ maxDslIterations: Number(e.target.value) })}
              className="mt-1.5 h-1.5 w-full cursor-pointer accent-white"
            />
          </div>

          <div>
            <div className="flex justify-between text-[#E4E4E7]">
              <span>{isTh ? "เกณฑ์ล็อกเจตนาเมื่อนอกเรื่อง (PIM)" : "PIM SURPRISE LOCK GATE"}</span>
              <span className="font-semibold text-white">{state.tuners.surpriseLockThreshold.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.3}
              max={0.9}
              step={0.05}
              value={state.tuners.surpriseLockThreshold}
              onChange={(e) => onUpdateTuners({ surpriseLockThreshold: Number(e.target.value) })}
              className="mt-1.5 h-1.5 w-full cursor-pointer accent-white"
            />
          </div>
        </div>
      </div>

      {/* SECTION 3: Real DSL Dialectic Iterations + Live Execution Log */}
      <div className="mt-3.5 border-b border-white/12 pb-3.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-white">
            <Activity className="h-3.5 w-3.5 text-white/80" />
            <span>{isTh ? "ลูปวิภาษวิธี DSL-Solver ทีละรอบ" : "DSL-SOLVER PER-ITERATION TRACE"}</span>
          </span>
          <span className="text-[11.5px] font-semibold text-white tabular-nums">
            {state.dslCompleted}/{state.tuners.maxDslIterations}
          </span>
        </div>

        <div className="mt-2.5 space-y-1.5">
          {state.dslIterations.slice(0, state.tuners.maxDslIterations).map((it) => {
            const pct = Math.min(100, Math.max(0, it.energy * 100));
            const ok = it.status === "CONVERGED";
            return (
              <div key={it.iter} className="grid grid-cols-12 items-center gap-1.5 text-[11px] tabular-nums">
                <span className="col-span-2 text-[#CBD5E1]">#{String(it.iter).padStart(2, "0")}</span>
                <div className="col-span-4 h-2 bg-white/[0.07]">
                  <div
                    className={`h-full transition-all ${ok ? "bg-white" : "bg-white/45"}`}
                    style={{ width: `${it.status === "PENDING" ? 0 : Math.max(6, pct)}%` }}
                  />
                </div>
                <span className="col-span-2 text-right font-medium text-white">
                  {it.status === "PENDING" ? "—" : it.energy.toFixed(3)}
                </span>
                <span className={`col-span-4 truncate border px-1.5 py-0.5 text-center text-[10.5px] ${DSL_BADGE_CLASS[it.status]}`}>
                  {dslStatusLabel(it.status, isTh)}
                </span>
              </div>
            );
          })}
        </div>

        {/* Real Timestamped Execution Log */}
        <div className="mt-3">
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#CBD5E1]">
            <Terminal className="h-3.5 w-3.5 text-white/75" />
            <span>{isTh ? "บันทึกการทำงานจริงของ RC-1" : "REAL RC-1 EXECUTION LOG"}</span>
          </div>
          <div className="mt-1.5 max-h-36 overflow-y-auto border border-white/10 bg-[#000000] p-2.5 space-y-1 text-[11px] leading-snug">
            {state.eventLogs.length > 0 ? (
              state.eventLogs.slice(-14).map((entry) => (
                <div key={entry.id} className="flex gap-1.5">
                  <span className="shrink-0 text-[#94A3B8] tabular-nums">{entry.time.slice(0, 8)}</span>
                  <span
                    className={`shrink-0 font-semibold ${
                      entry.tone === "ok"
                        ? "text-white"
                        : entry.tone === "warn"
                        ? "text-[#93B9E8]"
                        : "text-[#A1A1AA]"
                    }`}
                  >
                    [{entry.tag}]
                  </span>
                  <span className="text-[#E4E4E7] break-words">
                    {isTh ? entry.textTh : entry.textEn}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-[#94A3B8]">
                {isTh ? "กำลังรอเหตุการณ์จากแกน RC-1..." : "Waiting for RC-1 events..."}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 4: Apache ECharts (Real 12×6 Vector Matrix & Live Confidence vs Entropy) */}
      <div className="mt-3.5 space-y-2.5 border-b border-white/12 pb-3.5">
        <div className="text-[12px] font-semibold text-[#E4E4E7]">
          {isTh ? "กราฟเวกเตอร์แฝง 384 มิติ และความมั่นใจรายรอบจริง" : "384-D REAL LATENT MATRIX & CONFIDENCE SPECTRUM"}
        </div>

        <div className="relative h-28 border border-white/10 bg-[#050505]">
          <span className="pointer-events-none absolute left-2 top-1.5 z-10 text-[10.5px] text-[#CBD5E1]">
            {isTh ? "เมทริกซ์ PIM / DSL (12×6)" : "PIM / DSL LATENT MATRIX (12×6)"}
          </span>
          <div ref={heatmapRef} className="h-full w-full" />
          {!state.hasTelemetry && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#050505]/70 text-[11px] text-[#94A3B8]">
              {isTh ? "รอข้อมูลเวกเตอร์จริงจากรอบแรก" : "Awaiting real PyTorch tensor"}
            </div>
          )}
        </div>

        <div className="relative h-32 border border-white/10 bg-[#050505]">
          <span className="pointer-events-none absolute right-2 top-1.5 z-10 text-[10.5px] text-[#CBD5E1]">
            {isTh ? "ความมั่นใจ เทียบ Surprise" : "CONFIDENCE VS SURPRISE"}
          </span>
          <div ref={scatterRef} className="h-full w-full" />
          {state.confidencePoints.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#050505]/65 text-[11px] text-[#94A3B8]">
              {isTh ? "จะพล็อตจุดเมื่อมีรอบประมวลผลจริง" : "Points plot after real turns"}
            </div>
          )}
        </div>
      </div>

      {/* SECTION 5: Dataset Readiness + 5-Phase Roadmap */}
      <div className="mt-3.5 space-y-3">
        <div className="flex items-center justify-between text-[12px]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-white">
            <Database className="h-3.5 w-3.5 text-white/80" />
            <span>{isTh ? "ความพร้อมชุดข้อมูลฝึกสอน" : "TRAINING DATASET READINESS"}</span>
          </span>
          <span className="font-semibold text-white tabular-nums">
            {datasetStats.totalCount}/{datasetStats.totalTarget} ({readinessPct}%)
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-[11.5px]">
          {DATASET_MODULES.map((mod) => {
            const count = datasetStats.counts[mod] ?? 0;
            const target = datasetStats.targets[mod] ?? MODULE_TARGETS[mod];
            const pct = Math.min(100, Math.round((count / Math.max(1, target)) * 100));
            return (
              <div key={mod} className="border border-white/10 bg-[#050505] p-2">
                <div className="flex justify-between text-[#E4E4E7] tabular-nums">
                  <span className="truncate font-medium">{mod}</span>
                  <span>
                    {count}/{target}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 bg-white/[0.08]">
                  <div className="h-full bg-white/85" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        {/* 5-Phase Progress */}
        <div className="grid grid-cols-5 gap-1.5 text-[11px] tabular-nums">
          {PHASE_SEGMENTS.map((seg) => (
            <div key={seg.code}>
              <div className="h-1.5 bg-white/10">
                <div
                  className={`h-full ${
                    seg.statusEn === "IN PROGRESS"
                      ? "bg-[#93B9E8]"
                      : seg.pct === 100
                      ? "bg-white"
                      : "bg-white/20"
                  }`}
                  style={{ width: `${seg.pct}%` }}
                />
              </div>
              <div className="mt-1 flex justify-between text-[#CBD5E1]">
                <span className="font-semibold text-white">{seg.code}</span>
                <span>{seg.pct}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
