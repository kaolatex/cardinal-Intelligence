"use client";

import React, { FormEvent, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Brain,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Send,
  Trash2,
} from "lucide-react";
import {
  CORTEX_PRESETS,
  type ChatTurnRecord,
  type CortexEngineState,
  type PresetId,
} from "./useCortexEngine";

interface SpatialCommandBarProps {
  state: CortexEngineState;
  isTh: boolean;
  onSubmitPrompt: (text: string) => void;
  onRunPreset: (id: PresetId) => void;
  onReconnect: () => void;
  onNewSession: () => void;
}

function TurnThoughtTracePanel({
  turn,
  isTh,
}: {
  turn: ChatTurnRecord;
  isTh: boolean;
}) {
  const th = turn.thought;
  if (!th) return null;

  const deltaSign = th.surpriseDelta > 0 ? "+" : "";
  const deltaTone =
    th.surpriseDelta > 0.15
      ? "text-white"
      : th.surpriseDelta < -0.1
      ? "text-[#93B9E8]"
      : "text-[#CBD5E1]";

  return (
    <div className="mt-2 space-y-2 border border-white/[0.08] bg-[#000000] p-2.5 text-[11px] tabular-nums">
      {/* Row 1: PRG + PIM */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="border border-white/[0.06] bg-[#040406] p-2">
          <div className="font-semibold text-[#E2E8F0]">
            PRG-Engine · {isTh ? "ความสอดคล้อง & ความประหลาดใจ" : "Resonance & Surprise"}
          </div>
          {th.prg ? (
            <div className="mt-1 space-y-0.5 text-[#CBD5E1]">
              <div className="flex justify-between">
                <span>Resonance</span>
                <span className="font-semibold text-white">{th.prg.resonanceScore.toFixed(1)}%</span>
              </div>
              <div className="flex justify-between">
                <span>Surprise (s_t)</span>
                <span className="font-semibold text-white">
                  {th.prg.surpriseEntropy.toFixed(3)}{" "}
                  <span className={deltaTone}>
                    (Δ{deltaSign}
                    {th.surpriseDelta.toFixed(3)})
                  </span>
                </span>
              </div>
              <div className="flex justify-between">
                <span>{isTh ? "สถานะเกต" : "Gate"}</span>
                <span className="truncate text-[#E2E8F0]">{th.prg.gateStatus}</span>
              </div>
              <div className="flex justify-between text-[#94A3B8]">
                <span>{isTh ? "เวลาเข้ารหัส + PRG" : "Encode + PRG"}</span>
                <span>{(th.prg.encodeMs + th.prg.prgMs).toFixed(1)} ms</span>
              </div>
            </div>
          ) : (
            <div className="mt-1 text-[#64748B]">—</div>
          )}
        </div>

        <div className="border border-white/[0.06] bg-[#040406] p-2">
          <div className="font-semibold text-white">
            PIM-Core · {isTh ? "ความจำเจตนาหลัก (Dynamic EMA)" : "Intent Memory (Dynamic EMA)"}
          </div>
          {th.pim ? (
            <div className="mt-1 space-y-0.5 text-[#CBD5E1]">
              <div className="flex justify-between">
                <span>Dynamic EMA α_t</span>
                <span className="font-semibold text-white">{th.pim.alpha.toFixed(4)}</span>
              </div>
              <div className="flex justify-between">
                <span>{isTh ? "โหมดล็อกเจตนา" : "Lock Mode"}</span>
                <span className="truncate text-white">{th.pim.lockMode}</span>
              </div>
              <div className="flex justify-between">
                <span>{isTh ? "คงเจตนาเดิม" : "Anchor Retention"}</span>
                <span className="text-white">{th.pim.anchorRetentionPct.toFixed(1)}%</span>
              </div>
              <div className="flex justify-between text-[#94A3B8]">
                <span>{isTh ? "เวลา PIM" : "PIM Latency"}</span>
                <span>{th.pim.pimMs.toFixed(2)} ms</span>
              </div>
            </div>
          ) : (
            <div className="mt-1 text-[#64748B]">—</div>
          )}
        </div>
      </div>

      {/* Row 2: DSL-Solver Iterative Trace */}
      {th.dsl && (
        <div className="border border-white/[0.06] bg-[#040406] p-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-white">
              DSL-Solver · {isTh ? "ลำดับรอบวิภาษวิธี" : "Dialectic Pass Trace"} ({th.dsl.stepsUsed}/{th.dsl.maxSteps})
            </span>
            <span className="text-[#94A3B8]">
              {th.dsl.status} · {th.dsl.latencyMs.toFixed(1)} ms
            </span>
          </div>
          {th.dslIterations.length > 0 && (
            <div className="mt-1.5 space-y-1">
              {th.dslIterations.map((it) => {
                const ok = it.status === "CONVERGED";
                return (
                  <div key={it.iter} className="grid grid-cols-12 items-center gap-1.5 text-[10.5px]">
                    <span className="col-span-2 text-[#94A3B8]">#{String(it.iter).padStart(2, "0")}</span>
                    <div className="col-span-4 h-1.5 bg-white/[0.06]">
                      <div
                        className={`h-full ${ok ? "bg-white" : "bg-white/40"}`}
                        style={{ width: `${Math.min(100, Math.max(8, Math.round(it.energy * 100)))}%` }}
                      />
                    </div>
                    <span className="col-span-3 text-right text-white">E={it.energy.toFixed(3)}</span>
                    <span className={`col-span-3 text-right font-medium ${ok ? "text-white" : "text-[#A1A1AA]"}`}>
                      {it.status}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Row 3: AIC & BROCA Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-1.5 text-[10.5px] text-[#94A3B8]">
        <span>
          AIC: <strong className="text-white">{th.aic ? `${th.aic.intentAlignmentPct.toFixed(1)}%` : "—"}</strong>{" "}
          ({th.aic ? `${th.aic.latencyMs.toFixed(1)} ms` : "—"})
        </span>
        <span>
          BROCA: <strong className="text-white">{th.broca ? `${th.broca.tokenCount} tok` : "—"}</strong>{" "}
          ({th.broca ? `${Math.round(th.broca.latencyMs)} ms` : "—"})
        </span>
        <span>
          ACTIVE DIMS: <strong className="text-white">{th.activeDims}/384</strong>
        </span>
        <span>
          TOTAL: <strong className="text-white">{th.totalLatencyMs} ms</strong>
        </span>
      </div>
    </div>
  );
}

export function SpatialCommandBar({
  state,
  isTh,
  onSubmitPrompt,
  onRunPreset,
  onReconnect,
  onNewSession,
}: SpatialCommandBarProps) {
  const [input, setInput] = useState("");
  const [historyExpanded, setHistoryExpanded] = useState(true);
  const [openTraceIds, setOpenTraceIds] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (state.isRunning || state.chatHistory.length > 0) {
      setHistoryExpanded(true);
    }
  }, [state.isRunning, state.chatHistory.length]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [state.chatHistory.length, state.streamText, historyExpanded]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    onSubmitPrompt(input);
    setInput("");
  };

  const toggleTrace = (id: string) => {
    setOpenTraceIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isOffline = state.connectionStatus === "OFFLINE";
  const hasHistory = state.chatHistory.length > 0;

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-3 z-30 mx-auto flex max-w-3xl flex-col gap-1.5">
      {/* Honest Offline Banner */}
      {isOffline && (
        <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 border border-rose-500/60 bg-rose-950/85 px-3.5 py-2 text-[11.5px] text-rose-100 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-300" />
            <span>
              {isTh
                ? `ยังไม่เชื่อมต่อ RC-1 Backend (${state.apiBaseUrl || "http://localhost:8000"}) — กรุณาเปิดเซิร์ฟเวอร์ก่อนส่งคำสั่ง`
                : `RC-1 Backend Offline (${state.apiBaseUrl || "http://localhost:8000"}) — Start backend to dispatch prompts.`}
            </span>
          </div>
          <button
            type="button"
            onClick={onReconnect}
            className="inline-flex items-center gap-1.5 border border-rose-300/50 bg-rose-900/60 px-2.5 py-0.5 text-[11px] font-semibold text-white transition-colors hover:bg-rose-800 cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            <span>{isTh ? "เชื่อมต่อใหม่" : "RECONNECT"}</span>
          </button>
        </div>
      )}

      {/* Clean Main Output Console (Conversation History + Click-to-Inspect Thought Trace) */}
      {hasHistory && (
        <div className="pointer-events-auto relative border border-white/[0.12] bg-[#020203]/94 backdrop-blur-xl shadow-[0_0_40px_rgba(0,0,0,0.92)]">
          <span className="pointer-events-none absolute -left-[1px] -top-[1px] h-2 w-2 border-l-2 border-t-2 border-white/50" />
          <span className="pointer-events-none absolute -right-[1px] -top-[1px] h-2 w-2 border-r-2 border-t-2 border-white/50" />

          <div className="flex items-center justify-between border-b border-white/[0.08] px-3.5 py-1.5 text-[11.5px]">
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  state.isRunning ? "bg-[#93B9E8] animate-pulse" : "bg-white/80"
                }`}
              />
              <span className="font-semibold text-white">
                {isTh
                  ? `RAPHAEL CONSOLE · ประวัติล่าสุด (${state.chatHistory.length})`
                  : `RAPHAEL CONSOLE · RECENT DIALOGUE (${state.chatHistory.length})`}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onNewSession}
                disabled={state.isRunning}
                className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] transition-colors hover:text-white disabled:opacity-40 cursor-pointer"
                title={isTh ? "ล้างประวัติและเริ่มเซสชันใหม่" : "Clear history & start new session"}
              >
                <Trash2 className="h-3 w-3" />
                <span>{isTh ? "ล้างประวัติ" : "NEW SESSION"}</span>
              </button>

              <button
                type="button"
                onClick={() => setHistoryExpanded((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] text-[#CBD5E1] transition-colors hover:text-white cursor-pointer"
              >
                <span>{historyExpanded ? (isTh ? "ย่อ" : "HIDE") : isTh ? "ขยาย" : "SHOW"}</span>
                {historyExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {historyExpanded && (
            <div
              ref={scrollRef}
              className="max-h-60 space-y-3 overflow-y-auto px-3.5 py-3"
            >
              {state.chatHistory.map((turn) => {
                const traceOpen = Boolean(openTraceIds[turn.id]);
                const th = turn.thought;
                const dSign = th && th.surpriseDelta > 0 ? "+" : "";
                return (
                  <div key={turn.id} className="space-y-1.5 border-b border-white/[0.06] pb-3 last:border-b-0 last:pb-0">
                    {/* User Message */}
                    <div className="flex items-start justify-between gap-2 text-[12.5px]">
                      <div className="cortex-thai-copy text-[#CBD5E1]">
                        <span className="mr-1.5 font-mono text-[11px] font-semibold text-[#94A3B8]">
                          {isTh ? "คุณ:" : "YOU:"}
                        </span>
                        <span>{turn.prompt}</span>
                      </div>
                      <span className="shrink-0 text-[10px] text-[#64748B] tabular-nums">
                        {turn.timestamp.slice(0, 8)}
                      </span>
                    </div>

                    {/* Raphael Clean Output */}
                    <div className="cortex-thai-copy pl-2 border-l-2 border-white/35 text-[13.5px] text-[#F4F4F5] whitespace-pre-wrap">
                      {turn.reply ? (
                        <>
                          {turn.reply}
                          {turn.isStreaming && (
                            <span className="ml-1 inline-block h-3.5 w-1.5 bg-[#93B9E8] align-middle animate-pulse" />
                          )}
                        </>
                      ) : turn.brocaError ? (
                        <span className="text-[12px] text-rose-300">
                          {isTh ? `BROCA-BRIDGE ขัดข้อง: ${turn.brocaError}` : `BROCA-BRIDGE Error: ${turn.brocaError}`}
                        </span>
                      ) : (
                        <span className="text-[12px] text-[#94A3B8]">
                          {isTh ? "Raphael กำลังตอบ..." : "Raphael is composing..."}
                        </span>
                      )}
                    </div>

                    {/* Compact Click-to-Inspect Thought Trace Pill */}
                    {th && (
                      <div className="pl-2">
                        <button
                          type="button"
                          onClick={() => toggleTrace(turn.id)}
                          className={`inline-flex items-center gap-1.5 border px-2 py-0.5 text-[10.5px] tabular-nums transition-colors cursor-pointer ${
                            traceOpen
                              ? "border-[#93B9E8]/70 bg-white/[0.08] text-white"
                              : "border-white/[0.10] bg-[#060608] text-[#A1A1AA] hover:border-white/40 hover:text-white"
                          }`}
                        >
                          <Brain className="h-3 w-3 text-white/75" />
                          <span>
                            {isTh ? "ดู Log การคิด" : "Thought Trace"} · ΔSurprise {dSign}
                            {th.surpriseDelta.toFixed(2)} · DSL {th.dsl?.stepsUsed ?? 0}/{th.dsl?.maxSteps ?? 8} ·{" "}
                            {th.totalLatencyMs}ms
                          </span>
                          {traceOpen ? (
                            <ChevronUp className="h-3 w-3" />
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          )}
                        </button>

                        {traceOpen && <TurnThoughtTracePanel turn={turn} isTh={isTh} />}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Clean Prompt Input Dock */}
      <div className="pointer-events-auto border border-white/[0.12] bg-[#020203]/95 p-2 backdrop-blur-xl shadow-[0_0_40px_rgba(0,0,0,0.95)]">
        <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
          {CORTEX_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={state.isRunning}
              onClick={() => onRunPreset(preset.id)}
              className="border border-white/[0.10] bg-[#000000] px-2.5 py-0.5 text-[11px] text-[#D4D4D8] transition-colors hover:border-white/55 hover:text-white disabled:opacity-40 cursor-pointer"
            >
              [{preset.code}] {isTh ? preset.labelTh : preset.labelEn}
            </button>
          ))}
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2.5 border border-white/[0.12] bg-[#000000] px-3 py-1.5"
        >
          <span className="text-[13.5px] font-semibold text-white">&gt;</span>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isTh
                ? "สนทนากับ Raphael (RC-1)..."
                : "Ask Raphael (RC-1)..."
            }
            className="w-full bg-transparent text-[13.5px] text-white placeholder:text-[#64748B] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || state.isRunning}
            className="inline-flex shrink-0 items-center gap-1.5 border border-white/20 bg-white/[0.06] px-3.5 py-1 text-[11.5px] font-semibold text-white transition-colors hover:border-white/70 hover:bg-white/[0.12] disabled:opacity-35 cursor-pointer"
          >
            <span>{isTh ? "ส่ง" : "SEND"}</span>
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
