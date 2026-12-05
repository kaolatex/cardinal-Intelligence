"use client";

import React, { FormEvent, useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Send } from "lucide-react";
import {
  CORTEX_PRESETS,
  type CortexEngineState,
  type PipelinePhase,
  type PresetId,
} from "./useCortexEngine";

interface SpatialCommandBarProps {
  state: CortexEngineState;
  isTh: boolean;
  onSubmitPrompt: (text: string) => void;
  onRunPreset: (id: PresetId) => void;
}

const PHASE_STEPS: PipelinePhase[] = ["PRG", "PIM", "DSL", "BROCA", "AIC"];

export function SpatialCommandBar({
  state,
  isTh,
  onSubmitPrompt,
  onRunPreset,
}: SpatialCommandBarProps) {
  const [input, setInput] = useState("");
  const [streamExpanded, setStreamExpanded] = useState(true);

  useEffect(() => {
    if (state.isRunning || state.streamText) {
      setStreamExpanded(true);
    }
  }, [state.isRunning, state.streamText]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    onSubmitPrompt(input);
    setInput("");
  };

  const showStreamCard = Boolean(state.streamText || state.isRunning);

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-3 z-30 mx-auto flex max-w-3xl flex-col gap-2 font-mono">
      {/* Collapsible Live BROCA-BRIDGE 7B Stream Card */}
      {showStreamCard && (
        <div className="pointer-events-auto relative border border-white/15 bg-[#0A0A0C]/88 backdrop-blur-xl shadow-[0_0_40px_rgba(0,0,0,0.8)]">
          <span className="pointer-events-none absolute -left-[1px] -top-[1px] h-1.5 w-1.5 border-l border-t border-amber-400" />
          <span className="pointer-events-none absolute -right-[1px] -top-[1px] h-1.5 w-1.5 border-r border-t border-amber-400" />

          <div className="flex items-center justify-between border-b border-white/[0.08] px-3 py-1.5 text-[9px] tracking-[0.16em]">
            <div className="flex items-center gap-2">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  state.isRunning ? "bg-[#F59E0B] animate-pulse" : "bg-white/80"
                }`}
              />
              <span className="text-[#FBBF24]">
                BROCA-BRIDGE 7B // {state.isRunning ? `STREAMING:${state.phase}` : "RAPHAEL OUTPUT"}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setStreamExpanded((v) => !v)}
              className="inline-flex items-center gap-1 text-[#A1A1AA] transition-colors hover:text-white cursor-pointer"
              aria-label="Toggle stream output"
            >
              <span>{streamExpanded ? (isTh ? "ย่อ" : "HIDE") : isTh ? "ขยาย" : "SHOW"}</span>
              {streamExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
            </button>
          </div>

          {streamExpanded && (
            <div className="max-h-36 overflow-y-auto px-3 py-2 text-[11px] leading-relaxed text-[#F4F4F5] whitespace-pre-wrap">
              {state.streamText ? (
                <>
                  {state.streamText}
                  {state.phase === "BROCA" && (
                    <span className="ml-0.5 inline-block h-3 w-1.5 bg-[#F59E0B] align-middle animate-pulse" />
                  )}
                </>
              ) : (
                <span className="text-[#A1A1AA]">
                  [{state.phase}] {isTh ? "กำลังส่งเวกเตอร์ประสาทผ่านแกน RC-1..." : "Propagating 384-D latent vectors through RC-1 pipeline..."}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Command Input Dock */}
      <div className="pointer-events-auto border border-white/15 bg-[#0A0A0C]/88 p-2 backdrop-blur-xl shadow-[0_0_40px_rgba(0,0,0,0.85)]">
        {/* Top strip: 3 Presets + Live Phase Progression */}
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {CORTEX_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onRunPreset(preset.id)}
                className="border border-white/[0.10] bg-[#050505] px-2 py-0.5 text-[8.5px] tracking-[0.12em] text-[#A1A1AA] transition-colors hover:border-amber-500/55 hover:text-[#FBBF24] cursor-pointer"
              >
                [{preset.code}] {preset.label}
              </button>
            ))}
          </div>

          <div className="hidden items-center gap-1 text-[8px] tracking-[0.14em] sm:flex">
            {PHASE_STEPS.map((step, i) => {
              const active = state.phase === step;
              return (
                <React.Fragment key={step}>
                  <span
                    className={`px-1 py-0.5 ${
                      active
                        ? "border border-amber-500/60 bg-amber-500/15 text-[#FBBF24] font-semibold"
                        : "text-[#71717A]"
                    }`}
                  >
                    {step}
                  </span>
                  {i < PHASE_STEPS.length - 1 && <span className="text-[#3F3F46]">→</span>}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Input Row */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border border-white/[0.10] bg-[#050505] px-2.5 py-1.5"
        >
          <span className="text-[11px] font-semibold text-[#F59E0B]">&gt;</span>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isTh
                ? "ป้อนคำสั่งเข้าสู่สมอง Raphael (RC-1)..."
                : "ask cardinal... (PRG → PIM → DSL → BROCA → AIC)"
            }
            className="w-full bg-transparent text-[11px] text-white placeholder:text-[#52525B] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            className="inline-flex shrink-0 items-center gap-1 border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[9.5px] uppercase tracking-[0.14em] text-[#E4E4E7] transition-colors hover:border-amber-500/60 hover:text-[#FBBF24] disabled:opacity-35 cursor-pointer"
          >
            <span>{isTh ? "ส่งสัญญาณ" : "DISPATCH"}</span>
            <Send className="h-2.5 w-2.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
