"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Cpu,
  Grid,
  Terminal,
  X,
} from "lucide-react";
import type { CortexEngineState, DataStreamId, StreamPacket } from "./useCortexEngine";

interface CortexTelemetryDeckProps {
  open: boolean;
  onClose: () => void;
  state: CortexEngineState;
  isTh: boolean;
  onOpenInspector: () => void;
}

const MATRIX_ROWS = 16;
const MATRIX_COLS = 24; // 16 × 24 = 384 exact dimensions!

function selectActivePacket(state: CortexEngineState): StreamPacket {
  if (state.selectedStream && state.streamPackets[state.selectedStream]?.hasData) {
    return state.streamPackets[state.selectedStream];
  }
  const byPhase: Partial<Record<CortexEngineState["phase"], DataStreamId>> = {
    PRG: "bus-prg-pim",
    PIM: "bus-pim-dsl",
    DSL: "bus-dsl-core",
    BROCA: "bus-core-broca",
    AIC: "bus-aic-prg",
  };
  const phaseBus = byPhase[state.phase];
  if (phaseBus && state.streamPackets[phaseBus]?.hasData) {
    return state.streamPackets[phaseBus];
  }
  const fallbackOrder: DataStreamId[] = [
    "bus-dsl-core",
    "bus-pim-dsl",
    "bus-prg-pim",
    "bus-aic-prg",
    "bus-broca-aic",
  ];
  for (const id of fallbackOrder) {
    if (state.streamPackets[id]?.hasData) {
      return state.streamPackets[id];
    }
  }
  return state.streamPackets["bus-prg-pim"];
}

export function CortexTelemetryDeck({
  open,
  onClose,
  state,
  isTh,
  onOpenInspector,
}: CortexTelemetryDeckProps) {
  const [hoverDim, setHoverDim] = useState<{ idx: number; val: number } | null>(null);
  const logContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const activePkt = useMemo(() => selectActivePacket(state), [state]);
  const dims384 = activePkt.dims384;
  const hasRealDims = activePkt.hasData && dims384.length === 384;

  // Auto-scroll execution trace on new logs
  useEffect(() => {
    if (!open) return;
    const el = logContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [state.eventLogs.length, open]);

  // Draw crisp 16 × 24 = 384 cell heatmap on <canvas> whenever real dims384 changes
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const cellW = 10;
    const cellH = 6;
    const gap = 1;
    const w = MATRIX_COLS * (cellW + gap) - gap;
    const h = MATRIX_ROWS * (cellH + gap) - gap;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);

    let maxAbs = 0.08;
    if (hasRealDims) {
      for (let i = 0; i < 384; i++) {
        const a = Math.abs(dims384[i] || 0);
        if (a > maxAbs) maxAbs = a;
      }
    }

    for (let r = 0; r < MATRIX_ROWS; r++) {
      for (let c = 0; c < MATRIX_COLS; c++) {
        const idx = r * MATRIX_COLS + c;
        const val = hasRealDims ? dims384[idx] || 0 : 0;
        const mag = hasRealDims ? Math.min(1, Math.abs(val) / maxAbs) : 0;

        if (!hasRealDims || mag < 0.04) {
          ctx.fillStyle = "#09090B";
        } else if (val >= 0) {
          // Crisp Monochrome Silver -> Pure White
          const lum = Math.round(52 + Math.pow(mag, 0.85) * 203);
          ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
        } else {
          // Subtle Muted Slate-Ice for negative activations
          const rCh = Math.round(28 + Math.pow(mag, 1.0) * 90);
          const gCh = Math.round(34 + Math.pow(mag, 0.95) * 116);
          const bCh = Math.round(44 + Math.pow(mag, 0.85) * 144);
          ctx.fillStyle = `rgb(${rCh},${gCh},${bCh})`;
        }

        const x = c * (cellW + gap);
        const y = r * (cellH + gap);
        ctx.fillRect(x, y, cellW, cellH);
      }
    }
  }, [dims384, open, hasRealDims]);

  const handleCanvasMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const col = Math.min(
      MATRIX_COLS - 1,
      Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * MATRIX_COLS))
    );
    const row = Math.min(
      MATRIX_ROWS - 1,
      Math.max(0, Math.floor(((e.clientY - rect.top) / rect.height) * MATRIX_ROWS))
    );
    const idx = row * MATRIX_COLS + col;
    setHoverDim({ idx, val: hasRealDims ? dims384[idx] || 0 : 0 });
  };

  if (!open) return null;

  const isLive = state.connectionStatus === "LIVE";

  return (
    <section
      aria-label={isTh ? "แผงวิเคราะห์และข้อมูลการวิ่งประสาท" : "Dedicated Analytics & Telemetry Panel"}
      className="pointer-events-auto fixed inset-x-3 top-16 z-30 mx-auto max-w-6xl border border-white/[0.12] bg-[#020203]/96 backdrop-blur-xl shadow-[0_16px_50px_rgba(0,0,0,0.95)]"
    >
      {/* Top Hairline Control Strip */}
      <div className="flex items-center justify-between border-b border-white/[0.08] px-3.5 py-2 text-[11.5px]">
        <div className="flex items-center gap-2.5">
          <Activity
            className={`h-3.5 w-3.5 ${
              state.isRunning
                ? "text-[#93B9E8] animate-pulse"
                : isLive
                ? "text-white"
                : "text-rose-400"
            }`}
          />
          <span className="font-semibold text-white">
            {isTh
              ? "TELEMETRY // แผงข้อมูลสดประสาท 4 ช่องสัญญาณ"
              : "TELEMETRY // 4-CHANNEL NEURAL COMMAND PANEL"}
          </span>
          <span className="hidden text-[#94A3B8] sm:inline">
            [{activePkt.code} · {activePkt.fromLabel} → {activePkt.toLabel}]
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 border border-white/15 px-2 py-0.5 text-[11px] text-[#CBD5E1] transition-colors hover:border-white/50 hover:text-white cursor-pointer"
          aria-label={isTh ? "ปิดแผงวิเคราะห์" : "Close analytics panel"}
        >
          <span>{isTh ? "ปิด" : "CLOSE"}</span>
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-1 divide-y divide-white/[0.07] md:grid-cols-2 md:divide-x md:divide-y-0 xl:grid-cols-4">
          {/* COL 1: LIVE EXECUTION TRACE */}
          <div className="flex flex-col p-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[10.5px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#E2E8F0]">
                <Terminal className="h-3 w-3 text-white/75" />
                <span>{isTh ? "01 · บันทึกการทำงานสด" : "01 · LIVE EXECUTION TRACE"}</span>
              </span>
              <span className="text-[#94A3B8] tabular-nums">{state.eventLogs.length} EV</span>
            </div>

            <div
              ref={logContainerRef}
              className="h-[112px] overflow-y-auto border border-white/[0.06] bg-[#000000] px-2 py-1.5 text-[10.5px] leading-relaxed"
            >
              {state.eventLogs.length > 0 ? (
                state.eventLogs.slice(-18).map((entry) => (
                  <div key={entry.id} className="flex gap-1.5 py-0.5">
                    <span className="shrink-0 text-[#64748B] tabular-nums">
                      {entry.time.slice(0, 8)}
                    </span>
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
                    <span className="truncate text-[#D4D4D8]">
                      {isTh ? entry.textTh : entry.textEn}
                    </span>
                  </div>
                ))
              ) : (
                <div className="flex h-full items-center justify-center text-[#64748B]">
                  {isTh ? "รอรับสตรีม SSE จากแกน RC-1..." : "Awaiting live RC-1 SSE trace..."}
                </div>
              )}
            </div>
          </div>

          {/* COL 2: 384-D ACTIVATION MATRIX (16 × 24 = 384 exact cells) */}
          <div className="flex flex-col p-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[10.5px] tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#E2E8F0]">
                <Grid className="h-3 w-3 text-white/75" />
                <span>{isTh ? "02 · เมทริกซ์ 384 มิติ (16×24)" : "02 · 384-D MATRIX (16×24)"}</span>
              </span>
              <span className="text-white">
                {hoverDim
                  ? `d[${String(hoverDim.idx).padStart(3, "0")}]=${hoverDim.val >= 0 ? "+" : ""}${hoverDim.val.toFixed(3)}`
                  : hasRealDims
                  ? `${activePkt.activeDims}/384`
                  : "0/384"}
              </span>
            </div>

            <div className="relative flex h-[112px] items-center justify-center border border-white/[0.06] bg-[#000000] p-1">
              <canvas
                ref={canvasRef}
                onMouseMove={handleCanvasMove}
                onMouseLeave={() => setHoverDim(null)}
                className="h-full w-full cursor-crosshair"
                style={{ imageRendering: "pixelated" }}
              />
              {!hasRealDims && (
                <span className="pointer-events-none absolute text-[10.5px] text-[#64748B]">
                  {isTh ? "ส่งคำสั่งเพื่อปลุกเซลล์ 384 มิติจริง" : "384 cells idle — dispatch prompt"}
                </span>
              )}
            </div>
          </div>

          {/* COL 3: ENERGY & SURPRISE HISTOGRAM */}
          <div className="flex flex-col p-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[10.5px] tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#E2E8F0]">
                <BarChart3 className="h-3 w-3 text-white/75" />
                <span>{isTh ? "03 · กราฟพลังงาน & SURPRISE" : "03 · ENERGY & SURPRISE"}</span>
              </span>
              <span className="text-[#CBD5E1]">
                {state.hasTelemetry ? `E=${state.logicEnergy.toFixed(3)}` : "—"}
              </span>
            </div>

            <div className="flex h-[112px] flex-col justify-between border border-white/[0.06] bg-[#000000] p-2">
              {/* Top Micro-Bar Row: DSL Energy per Pass (1..8) */}
              <div>
                <div className="flex justify-between text-[9.5px] text-[#94A3B8] tabular-nums">
                  <span>{isTh ? "พลังงานตรรกะ DSL (รอบ 1–8)" : "DSL LOGIC ENERGY (1–8)"}</span>
                  <span>&lt;{state.tuners.gateThreshold.toFixed(2)}</span>
                </div>
                <div className="mt-1 grid h-8 grid-cols-8 items-end gap-1 border-b border-white/[0.07] pb-0.5">
                  {state.dslIterations.map((it) => {
                    const active = it.status !== "PENDING";
                    const hPct = active ? Math.min(100, Math.max(14, Math.round(it.energy * 100))) : 8;
                    const conv = active && it.energy < state.tuners.gateThreshold;
                    return (
                      <div key={it.iter} className="flex h-full items-end bg-white/[0.03]">
                        <div
                          className={`w-full transition-all duration-300 ${
                            !active
                              ? "bg-white/[0.08]"
                              : conv
                              ? "bg-white"
                              : "bg-white/40"
                          }`}
                          style={{ height: `${hPct}%` }}
                          title={`Pass #${it.iter}: ${active ? it.energy.toFixed(4) : "PENDING"}`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Micro-Bar Row: Surprise History across Real Turns */}
              <div>
                <div className="flex justify-between text-[9.5px] text-[#94A3B8] tabular-nums">
                  <span>{isTh ? "ประวัติ Surprise (s_t)" : "SURPRISE HISTORY (s_t)"}</span>
                  <span>
                    {state.hasTelemetry ? `s=${state.surpriseEntropy.toFixed(3)}` : "0 TURNS"}
                  </span>
                </div>
                <div className="mt-1 grid h-7 grid-cols-16 items-end gap-0.5">
                  {Array.from({ length: 16 }, (_, idx) => {
                    const offset = Math.max(0, state.surpriseHistory.length - 16);
                    const val = state.surpriseHistory[offset + idx];
                    const hasVal = typeof val === "number";
                    const hPct = hasVal ? Math.min(100, Math.max(14, Math.round(val * 100))) : 8;
                    const high = hasVal && val > state.tuners.surpriseLockThreshold;
                    return (
                      <div key={idx} className="flex h-full items-end bg-white/[0.03]">
                        <div
                          className={`w-full transition-all ${
                            !hasVal
                              ? "bg-white/[0.06]"
                              : high
                              ? "bg-[#93B9E8]"
                              : "bg-white/60"
                          }`}
                          style={{ height: `${hPct}%` }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* COL 4: LIVE ENGINE METRICS */}
          <div className="flex flex-col justify-between p-2.5">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[10.5px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#E2E8F0]">
                  <Cpu className="h-3 w-3 text-white/75" />
                  <span>{isTh ? "04 · สถานะเอนจินสด" : "04 · LIVE ENGINE METRICS"}</span>
                </span>
                <span
                  className={`font-semibold ${
                    isLive ? "text-[#93B9E8]" : "text-rose-400"
                  }`}
                >
                  {isLive ? "LIVE RC-1" : "OFFLINE"}
                </span>
              </div>

              <div className="space-y-1 border border-white/[0.06] bg-[#000000] px-2.5 py-1.5 text-[10.5px] tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">MODEL</span>
                  <span className="truncate font-semibold text-white">
                    {state.brocaModelReady ? state.brocaTargetModel : "OFFLINE"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">ACTIVE DIMS</span>
                  <span className="font-semibold text-white">
                    {hasRealDims ? `${activePkt.activeDims} / 384` : "0 / 384"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">DSL GATE</span>
                  <span className="font-semibold text-white">
                    {state.hasTelemetry ? state.logicEnergy.toFixed(3) : "—"} / &lt;
                    {state.tuners.gateThreshold.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">LATENCY</span>
                  <span className="font-semibold text-[#E4E4E7]">
                    {state.latencyMs > 0 ? `${state.latencyMs} ms` : "—"}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenInspector}
              className="mt-1.5 flex w-full items-center justify-between border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[10.5px] font-semibold text-white transition-colors hover:border-white/60 hover:bg-white/[0.08] cursor-pointer"
            >
              <span>{isTh ? "เปิดเจาะลึกโหนด RC-1" : "OPEN NODE INSPECTOR"}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
    </section>
  );
}
