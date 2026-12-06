"use client";

import React, { useState } from "react";
import { Activity, ChevronDown, ChevronUp } from "lucide-react";
import type { CortexEngineState, DataStreamId, StreamPacket } from "./useCortexEngine";

interface LiveSignalStripProps {
  state: CortexEngineState;
  isTh: boolean;
}

function pickActivePacket(state: CortexEngineState): StreamPacket {
  if (state.selectedStream && state.streamPackets[state.selectedStream]?.hasData) {
    return state.streamPackets[state.selectedStream];
  }
  const phaseToBus: Partial<Record<CortexEngineState["phase"], DataStreamId>> = {
    PRG: "bus-prg-pim",
    PIM: "bus-pim-dsl",
    DSL: "bus-dsl-core",
    BROCA: "bus-core-broca",
    AIC: "bus-aic-prg",
  };
  const phaseBus = phaseToBus[state.phase];
  if (phaseBus && state.streamPackets[phaseBus]?.hasData) {
    return state.streamPackets[phaseBus];
  }
  const priority: DataStreamId[] = [
    "bus-dsl-core",
    "bus-pim-dsl",
    "bus-prg-pim",
    "bus-aic-prg",
    "bus-broca-aic",
    "bus-core-broca",
  ];
  for (const id of priority) {
    if (state.streamPackets[id]?.hasData) {
      return state.streamPackets[id];
    }
  }
  return state.streamPackets["bus-prg-pim"];
}

export function LiveSignalStrip({ state, isTh }: LiveSignalStripProps) {
  const [collapsed, setCollapsed] = useState(true);
  const pkt = pickActivePacket(state);

  return (
    <aside
      aria-label={isTh ? "แถบสัญญาณเวกเตอร์สด 384 มิติ" : "Live 384-d Signal Telemetry Strip"}
      className="pointer-events-auto fixed left-3 top-16 z-20 hidden w-[264px] border border-white/[0.10] bg-[#020203]/92 shadow-[0_0_28px_rgba(0,0,0,0.92)] backdrop-blur-xl 2xl:block"
    >
      {/* Tactical Corner Brackets */}
      <span className="pointer-events-none absolute -left-[1px] -top-[1px] h-2 w-2 border-l-2 border-t-2 border-white/50" />
      <span className="pointer-events-none absolute -right-[1px] -top-[1px] h-2 w-2 border-r-2 border-t-2 border-white/50" />
      <span className="pointer-events-none absolute -bottom-[1px] -left-[1px] h-2 w-2 border-b-2 border-l-2 border-white/50" />
      <span className="pointer-events-none absolute -bottom-[1px] -right-[1px] h-2 w-2 border-b-2 border-r-2 border-white/50" />

      {/* Header */}
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-white/[0.04] cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Activity
            className={`h-3.5 w-3.5 shrink-0 ${
              state.isRunning
                ? "text-[#93B9E8] animate-pulse"
                : pkt.hasData
                ? "text-white"
                : "text-[#94A3B8]"
            }`}
          />
          <span className="truncate text-[12px] font-semibold text-white">
            {isTh ? "สัญญาณเวกเตอร์สด 384-d" : "LIVE 384-D SIGNAL STRIP"}
          </span>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-[#CBD5E1]">
          <span>{collapsed ? (isTh ? "ขยาย" : "SHOW") : isTh ? "ย่อ" : "HIDE"}</span>
          {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
        </span>
      </button>

      {!collapsed && (
        <div className="border-t border-white/10 px-3 py-2.5">
          {/* Active Bus Source & Stats */}
          <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
            <span className="truncate font-semibold text-white">
              {pkt.code} · {pkt.fromLabel}
            </span>
            <span className="shrink-0 text-[#CBD5E1]">
              {pkt.hasData ? `${pkt.activeDims}/384` : "0/384"}
            </span>
          </div>

          {/* Top 8 Active Dims Bars */}
          {pkt.hasData && pkt.topK.length > 0 ? (
            <div className="mt-2 space-y-1.5 text-[11px] tabular-nums">
              {pkt.topK.slice(0, 8).map((item) => {
                const pct = Math.min(100, Math.max(8, Math.round(Math.abs(item.val) * 420)));
                const isPos = item.val >= 0;
                return (
                  <div key={item.dim} className="grid grid-cols-12 items-center gap-1.5">
                    <span className="col-span-4 text-[#CBD5E1]">
                      d[{String(item.dim).padStart(3, "0")}]
                    </span>
                    <div className="col-span-5 h-1.5 bg-white/[0.08]">
                      <div
                        className={`h-full transition-all duration-300 ${
                          isPos ? "bg-white/95" : "bg-white/40"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span
                      className={`col-span-3 text-right font-medium ${
                        isPos ? "text-white" : "text-[#A1A1AA]"
                      }`}
                    >
                      {isPos ? "+" : ""}
                      {item.val.toFixed(3)}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-2 border border-dashed border-white/15 bg-[#050505] p-2.5 text-center text-[11px] text-[#94A3B8]">
              {isTh
                ? "รอส่งคำสั่งแรกเพื่อแสดง Top Active Dims จริง"
                : "Dispatch a prompt to stream live Top Active Dims."}
            </div>
          )}

          <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-1.5 text-[10.5px] text-[#94A3B8] tabular-nums">
            <span>{isTh ? "ขนาดเวกเตอร์ L2" : "L2 NORM"}: {pkt.hasData ? pkt.norm.toFixed(4) : "—"}</span>
            <span>{pkt.hasData ? `${pkt.latencyMs.toFixed(1)} ms` : "—"}</span>
          </div>
        </div>
      )}
    </aside>
  );
}
