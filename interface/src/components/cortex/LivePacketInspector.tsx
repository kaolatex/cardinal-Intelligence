"use client";

import React from "react";
import { Activity, X } from "lucide-react";
import type { StreamPacket } from "./useCortexEngine";
import type { StreamAnchorScreenPos } from "./SpatialWhiteboard3D";

interface LivePacketInspectorProps {
  anchor: StreamAnchorScreenPos | null;
  packet: StreamPacket | null;
  isTh: boolean;
  onClose: () => void;
}

export function LivePacketInspector({
  anchor,
  packet,
  isTh,
  onClose,
}: LivePacketInspectorProps) {
  if (!anchor || !packet) return null;

  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 720;
  const left = Math.min(Math.max(12, anchor.x + 14), Math.max(12, vw - 332));
  const top = Math.min(Math.max(56, anchor.y - 20), Math.max(56, vh - 290));

  return (
    <div
      style={{ left, top }}
      className={`fixed z-40 w-[312px] border bg-[#0A0A0C]/92 p-3 font-mono shadow-[0_0_32px_rgba(0,0,0,0.85)] backdrop-blur-xl ${
        anchor.pinned
          ? "pointer-events-auto border-amber-500/60"
          : "pointer-events-none border-white/20"
      }`}
    >
      {/* Tactical Corner Brackets */}
      <span className="pointer-events-none absolute -left-[1px] -top-[1px] h-1.5 w-1.5 border-l border-t border-amber-400" />
      <span className="pointer-events-none absolute -right-[1px] -top-[1px] h-1.5 w-1.5 border-r border-t border-amber-400" />
      <span className="pointer-events-none absolute -bottom-[1px] -left-[1px] h-1.5 w-1.5 border-b border-l border-amber-400" />
      <span className="pointer-events-none absolute -bottom-[1px] -right-[1px] h-1.5 w-1.5 border-b border-r border-amber-400" />

      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2">
        <div className="flex items-center gap-1.5 truncate text-[9.5px] tracking-[0.14em] text-white">
          <Activity
            className={`h-3 w-3 shrink-0 ${
              packet.active ? "text-[#F59E0B] animate-pulse" : "text-[#A1A1AA]"
            }`}
          />
          <span className="truncate">
            {packet.fromLabel} ──▶ {packet.toLabel}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className={`border px-1.5 py-0.5 text-[8px] uppercase tracking-[0.14em] ${
              packet.active
                ? "border-amber-500/50 bg-amber-500/15 text-[#FBBF24]"
                : "border-white/15 text-[#A1A1AA]"
            }`}
          >
            {packet.active ? "ACTIVE PULSE" : "CARRIER"}
          </span>
          {anchor.pinned && (
            <button
              type="button"
              onClick={onClose}
              className="border border-white/15 p-0.5 text-[#A1A1AA] transition-colors hover:border-white/50 hover:text-white cursor-pointer"
              aria-label="Close packet inspector"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Equation + Shape */}
      <div className="mt-2 border border-white/[0.08] bg-[#050505] px-2 py-1.5 text-[9.5px] text-[#FBBF24]">
        {packet.equation}
      </div>

      <div className="mt-2 flex items-center justify-between text-[9px] text-[#71717A] tabular-nums">
        <span>SHAPE: {packet.tensorShape}</span>
        <span>L2 NORM: {packet.norm.toFixed(4)}</span>
      </div>

      {/* Live 8-dim Vector Preview Bars */}
      <div className="mt-2.5 border-t border-white/[0.08] pt-2">
        <div className="flex items-center justify-between text-[8.5px] uppercase tracking-[0.16em] text-[#71717A]">
          <span>{isTh ? "ตัวอย่างเวกเตอร์สด VEC[:8]" : "LIVE VECTOR SLICE VEC[:8]"}</span>
          {anchor.pinned && <span className="text-[#FBBF24]">[PINNED]</span>}
        </div>
        <div className="mt-1.5 grid grid-cols-8 gap-1">
          {packet.vectorPreview.slice(0, 8).map((val, idx) => {
            const mag = Math.min(100, Math.round(Math.abs(val) * 380));
            const isPos = val >= 0;
            return (
              <div key={idx} className="flex flex-col items-center">
                <div className="relative flex h-8 w-full items-center justify-center bg-white/[0.04]">
                  <div
                    className={`w-full transition-all ${
                      isPos ? "bg-white/85" : "bg-[#F59E0B]/80"
                    }`}
                    style={{ height: `${Math.max(10, mag)}%` }}
                  />
                </div>
                <span className="mt-0.5 text-[7.5px] text-[#A1A1AA] tabular-nums">
                  {val >= 0 ? "+" : ""}
                  {val.toFixed(2)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Raw Metrics */}
      <div className="mt-2.5 space-y-1 border-t border-white/[0.08] pt-2 text-[9px] tabular-nums">
        {Object.entries(packet.metrics).map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-2">
            <span className="uppercase text-[#71717A]">{k}</span>
            <span className="truncate text-[#E4E4E7]">{String(v)}</span>
          </div>
        ))}
        <div className="flex items-center justify-between pt-1 text-[8px] text-[#52525B]">
          <span>UPDATED</span>
          <span>{packet.updatedAt}</span>
        </div>
      </div>
    </div>
  );
}
