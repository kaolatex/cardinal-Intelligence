"use client";

import React, { useState } from "react";
import { Activity, ChevronDown, ChevronUp, Code2, X } from "lucide-react";
import type { StreamPacket } from "./useCortexEngine";
import type { StreamAnchorScreenPos } from "./SpatialWhiteboard3D";

interface LivePacketInspectorProps {
  anchor: StreamAnchorScreenPos | null;
  packet: StreamPacket | null;
  isTh: boolean;
  onClose: () => void;
}

const METRIC_LABELS_TH: Record<string, string> = {
  resonance_pct: "ความสอดคล้อง (Resonance)",
  surprise_entropy: "ค่า Surprise Entropy",
  cosine_similarity: "Cosine Similarity",
  gate_status: "สถานะเกต PRG",
  encode_ms: "เวลาเข้ารหัส (ms)",
  pim_alpha: "อัตราเรียนรู้ EMA (α_t)",
  lock_mode: "โหมดล็อกเจตนา",
  anchor_retention: "อัตราคงเจตนาหลัก",
  manifold_shift: "การขยับ Manifold",
  turn_count: "จำนวนเทิร์น",
  iter: "รอบวิภาษวิธี",
  logic_energy: "พลังงานตรรกะ (E)",
  gate_threshold: "เกณฑ์ผ่าน (Gate)",
  critique_norm: "ขนาดเวกเตอร์วิจารณ์",
  verdict: "ผลประเมินรอบนี้",
  target_model: "โมเดลภาษาเป้าหมาย",
  model_ready: "สถานะ Ollama",
  final_energy: "พลังงานสุดท้าย (E)",
  prompt_chars: "ความยาวคำสั่ง (ตัวอักษร)",
  tokens_streamed: "โทเคนที่สตรีมแล้ว",
  source: "แหล่งสร้างคำตอบ",
  tokens: "จำนวนโทเคนทั้งหมด",
  broca_ms: "เวลาสร้างคำตอบ (ms)",
  intent_alignment: "ความสอดคล้องกับเจตนา",
  cycle_count: "รอบการทำงาน AIC",
  intent_weight: "น้ำหนักเจตนาหลัก",
  state_weight: "น้ำหนักสถานะล่าสุด",
};

export function LivePacketInspector({
  anchor,
  packet,
  isTh,
  onClose,
}: LivePacketInspectorProps) {
  const [showJson, setShowJson] = useState(true);

  if (!anchor || !packet) return null;

  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 720;
  const cardW = anchor.pinned ? 404 : 310;
  const cardH = anchor.pinned ? 480 : 185;
  const left = Math.min(Math.max(14, anchor.x + 16), Math.max(14, vw - cardW - 14));
  const top = Math.min(Math.max(68, anchor.y - 24), Math.max(68, vh - cardH - 16));

  const statusText = packet.active
    ? isTh
      ? "กำลังส่งข้อมูลสด"
      : "TRANSMITTING"
    : packet.hasData
    ? isTh
      ? "ข้อมูลรอบล่าสุด"
      : "CAPTURED"
    : isTh
    ? "รอคำสั่งแรก"
    : "AWAITING DATA";

  // Hover mode: compact tooltip
  if (!anchor.pinned) {
    return (
      <div
        style={{ left, top, width: cardW }}
        className="pointer-events-none fixed z-40 border border-white/30 bg-[#050506]/95 p-3.5 shadow-[0_0_32px_rgba(0,0,0,0.9)] backdrop-blur-xl"
      >
        <span className="pointer-events-none absolute -left-[1px] -top-[1px] h-2 w-2 border-l-2 border-t-2 border-white/75" />
        <span className="pointer-events-none absolute -right-[1px] -top-[1px] h-2 w-2 border-r-2 border-t-2 border-white/75" />
        <span className="pointer-events-none absolute -bottom-[1px] -left-[1px] h-2 w-2 border-b-2 border-l-2 border-white/75" />
        <span className="pointer-events-none absolute -bottom-[1px] -right-[1px] h-2 w-2 border-b-2 border-r-2 border-white/75" />

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-white">{packet.code}</span>
          <span className="border border-white/20 px-1.5 py-0.5 text-[10.5px] text-[#E4E4E7]">
            {statusText}
          </span>
        </div>

        <div className="mt-1 text-[13px] font-semibold text-white">
          {isTh ? packet.titleTh : packet.titleEn}
        </div>
        <div className="mt-0.5 text-[11.5px] text-[#CBD5E1] leading-snug">
          {isTh ? packet.descTh : packet.descEn}
        </div>

        <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-white/10 pt-2 text-[11px] tabular-nums">
          <div>
            <div className="text-[#94A3B8]">{isTh ? "มิติที่ทำงาน" : "ACTIVE DIMS"}</div>
            <div className="font-semibold text-white">
              {packet.hasData ? `${packet.activeDims}/384` : "0/384"}
            </div>
          </div>
          <div>
            <div className="text-[#94A3B8]">{isTh ? "ขนาด L2" : "L2 NORM"}</div>
            <div className="font-semibold text-white">
              {packet.hasData ? packet.norm.toFixed(4) : "—"}
            </div>
          </div>
          <div>
            <div className="text-[#94A3B8]">{isTh ? "เวลา (ms)" : "LATENCY"}</div>
            <div className="font-semibold text-white">
              {packet.hasData ? `${packet.latencyMs.toFixed(1)} ms` : "—"}
            </div>
          </div>
        </div>

        <div className="mt-2 border-t border-white/10 pt-1.5 text-[11px] text-[#A1A1AA]">
          {isTh ? "คลิกมัดเส้นใยเพื่อเปิด Live Stream Inspector" : "Click fiber bus to open Live Stream Inspector"}
        </div>
      </div>
    );
  }

  // Pinned mode: full Live Stream Inspector
  return (
    <div
      style={{ left, top, width: cardW }}
      className="pointer-events-auto fixed z-40 max-h-[calc(100vh-140px)] overflow-y-auto border border-white/30 bg-[#050506]/96 p-4 shadow-[0_0_42px_rgba(0,0,0,0.92)] backdrop-blur-xl"
    >
      <span className="pointer-events-none absolute -left-[1px] -top-[1px] h-2 w-2 border-l-2 border-t-2 border-white/75" />
      <span className="pointer-events-none absolute -right-[1px] -top-[1px] h-2 w-2 border-r-2 border-t-2 border-white/75" />
      <span className="pointer-events-none absolute -bottom-[1px] -left-[1px] h-2 w-2 border-b-2 border-l-2 border-white/75" />
      <span className="pointer-events-none absolute -bottom-[1px] -right-[1px] h-2 w-2 border-b-2 border-r-2 border-white/75" />

      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-white/12 pb-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] text-white">
            <Activity className={`h-3.5 w-3.5 shrink-0 ${packet.active ? "text-[#93B9E8] animate-pulse" : "text-white/70"}`} />
            <span className="font-semibold">{packet.code}</span>
            <span className={`border px-1.5 py-0.5 text-[10.5px] ${packet.active ? "border-[#93B9E8]/60 text-[#93B9E8]" : "border-white/20 text-[#D4D4D8]"}`}>
              {statusText}
            </span>
          </div>
          <div className="mt-1 text-[13.5px] font-semibold text-white">
            {isTh ? packet.titleTh : packet.titleEn}
          </div>
          <div className="mt-0.5 text-[12px] text-[#CBD5E1] leading-snug">
            {isTh ? packet.descTh : packet.descEn}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="shrink-0 border border-white/20 p-1 text-[#CBD5E1] transition-colors hover:border-white/60 hover:text-white cursor-pointer"
          aria-label={isTh ? "ปิดหน้าต่างตรวจสอบเส้นข้อมูล" : "Close stream inspector"}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Equation + Shape */}
      <div className="mt-3 border border-white/10 bg-[#000000] px-2.5 py-2 text-[11.5px] text-[#E4E4E7]">
        {packet.equation}
      </div>

      <div className="mt-2.5 grid grid-cols-3 gap-2 text-[11.5px] tabular-nums">
        <div className="border border-white/10 bg-[#000000] p-2">
          <div className="text-[10.5px] text-[#94A3B8]">{isTh ? "เทนเซอร์" : "TENSOR"}</div>
          <div className="mt-0.5 truncate font-semibold text-white">{packet.tensorShape}</div>
        </div>
        <div className="border border-white/10 bg-[#000000] p-2">
          <div className="text-[10.5px] text-[#94A3B8]">{isTh ? "ขนาด L2" : "L2 NORM"}</div>
          <div className="mt-0.5 font-semibold text-white">
            {packet.hasData ? packet.norm.toFixed(4) : "—"}
          </div>
        </div>
        <div className="border border-white/10 bg-[#000000] p-2">
          <div className="text-[10.5px] text-[#94A3B8]">{isTh ? "เวลาจริง" : "LATENCY"}</div>
          <div className="mt-0.5 font-semibold text-white">
            {packet.hasData ? `${packet.latencyMs.toFixed(2)} ms` : "—"}
          </div>
        </div>
      </div>

      {/* Top-K Real Active Vector Dimensions */}
      <div className="mt-3 border-t border-white/10 pt-2.5">
        <div className="flex items-center justify-between text-[11.5px]">
          <span className="font-semibold text-[#E4E4E7]">
            {isTh ? "มิติเวกเตอร์ที่ทำงานสูงสุด (Top-8)" : "TOP-8 ACTIVE VECTOR DIMS"}
          </span>
          <span className="text-[#CBD5E1] tabular-nums">
            {packet.hasData ? `${packet.activeDims}/384` : isTh ? "ยังไม่มีข้อมูล" : "NO DATA"}
          </span>
        </div>

        {packet.hasData && packet.topK.length > 0 ? (
          <div className="mt-2 space-y-1.5 text-[11px] tabular-nums">
            {packet.topK.slice(0, 8).map((item) => {
              const pct = Math.min(100, Math.max(8, Math.round(Math.abs(item.val) * 420)));
              const isPos = item.val >= 0;
              return (
                <div key={item.dim} className="grid grid-cols-12 items-center gap-2">
                  <span className="col-span-3 text-[#CBD5E1]">dim[{String(item.dim).padStart(3, "0")}]</span>
                  <div className="col-span-6 h-2 bg-white/[0.07]">
                    <div
                      className={`h-full ${isPos ? "bg-white/95" : "bg-white/40"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className={`col-span-3 text-right font-medium ${isPos ? "text-white" : "text-[#A1A1AA]"}`}>
                    {isPos ? "+" : ""}
                    {item.val.toFixed(4)}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-2 border border-dashed border-white/15 bg-[#050505] p-3 text-center text-[11.5px] text-[#94A3B8]">
            {isTh
              ? "ส่งคำสั่งผ่านช่องด้านล่างเพื่อดึงค่าเวกเตอร์ 384 มิติจริงจาก RC-1"
              : "Dispatch a prompt below to capture real 384-d PyTorch activations."}
          </div>
        )}
      </div>

      {/* Real Pathway Metrics */}
      {Object.keys(packet.metrics).length > 0 && (
        <div className="mt-3 space-y-1.5 border-t border-white/10 pt-2.5 text-[11.5px] tabular-nums">
          {Object.entries(packet.metrics).map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-2">
              <span className="text-[#CBD5E1]">{isTh ? METRIC_LABELS_TH[k] || k : k}</span>
              <span className="truncate font-semibold text-white">{String(v)}</span>
            </div>
          ))}
        </div>
      )}

      {/* Raw JSON Payload from rc1/ */}
      <div className="mt-3 border-t border-white/10 pt-2.5">
        <button
          type="button"
          onClick={() => setShowJson((v) => !v)}
          className="flex w-full items-center justify-between text-[11.5px] font-semibold text-[#E4E4E7] hover:text-white cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Code2 className="h-3.5 w-3.5 text-white/75" />
            <span>{isTh ? "ข้อมูลดิบ JSON จาก rc1/" : "RAW PAYLOAD JSON (rc1/)"}</span>
          </span>
          {showJson ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>

        {showJson && (
          <pre className="mt-2 max-h-44 overflow-auto border border-white/10 bg-[#050505] p-2.5 text-[10.5px] leading-relaxed text-[#D4D4D8] whitespace-pre-wrap break-all">
            {packet.hasData
              ? JSON.stringify(packet.rawPayload, null, 2)
              : isTh
              ? "// รอข้อมูลจริงจาก rc1/api_server.py"
              : "// Awaiting live payload from rc1/api_server.py"}
          </pre>
        )}

        <div className="mt-2 flex items-center justify-between text-[11px] text-[#94A3B8] tabular-nums">
          <span>{isTh ? "อัปเดตล่าสุด" : "UPDATED"}</span>
          <span>{packet.updatedAt}</span>
        </div>
      </div>
    </div>
  );
}
