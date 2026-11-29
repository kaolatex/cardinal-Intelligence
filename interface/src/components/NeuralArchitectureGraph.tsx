"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Activity, Cpu, Layers, Orbit, Play, RotateCcw, Sparkles } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useNodeTargets } from "@/context/NodeTargetContext";

type NodeId = "prg" | "pim" | "dsl" | "aic";

interface CycleScenario {
  label: string;
  inputSample: string;
  targetResonance: number;
  targetSurprise: number;
  dslSteps: number[];
  statusTag: "CONVERGED" | "PLATEAU";
}

interface TelemetryState {
  resonanceScore: number;
  surpriseEntropy: number;
  dynamicAlpha: number;
  logicEnergy: number;
  dslIteration: number;
  dslMaxIterations: number;
  dslStatus: "IDLE" | "SYNTHESIZING" | "CONVERGED" | "PLATEAU";
  cycleCount: number;
  latencyMs: number;
  activeScenario: string;
}

interface LogEntry {
  id: string;
  ts: string;
  module: string;
  message: string;
}

const SCENARIOS: CycleScenario[] = [
  {
    label: "ALIGNED_INTENT",
    inputSample: "Optimize 384-d intent manifold retention under noisy prompts",
    targetResonance: 91.4,
    targetSurprise: 0.086,
    dslSteps: [0.482, 0.274, 0.141, 0.092],
    statusTag: "CONVERGED",
  },
  {
    label: "CONTEXT_DRIFT_GUARD",
    inputSample: "Unrelated tangent detected — engage Dynamic EMA manifold lock",
    targetResonance: 24.8,
    targetSurprise: 0.752,
    dslSteps: [0.764, 0.591, 0.412, 0.289, 0.198, 0.138],
    statusTag: "CONVERGED",
  },
  {
    label: "DEEP_DIALECTIC_SYNTH",
    inputSample: "Synthesize bilingual TH/EN latent alignment across Proposer-Arbiter",
    targetResonance: 76.2,
    targetSurprise: 0.238,
    dslSteps: [0.618, 0.435, 0.302, 0.194, 0.118],
    statusTag: "CONVERGED",
  },
  {
    label: "HIGH_RESONANCE_LOCK",
    inputSample: "Continue autonomous expectation projection for Phase 2 inference",
    targetResonance: 96.7,
    targetSurprise: 0.033,
    dslSteps: [0.312, 0.136, 0.074],
    statusTag: "CONVERGED",
  },
];

function computeDynamicAlpha(surprise: number): number {
  const alphaMin = 0.01;
  const alphaBase = 0.35;
  const gamma = 2.5;
  const clamped = Math.max(0, Math.min(1, surprise));
  return alphaMin + (alphaBase - alphaMin) * Math.pow(1 - clamped, gamma);
}

const NODES: Array<{
  id: NodeId;
  code: string;
  name: string;
  subtitleEn: string;
  subtitleTh: string;
  file: string;
  x: number;
  y: number;
  icon: React.ComponentType<{ className?: string }>;
  specEn: string;
  specTh: string;
}> = [
  {
    id: "prg",
    code: "01",
    name: "PRG-Engine",
    subtitleEn: "Predictive Resonance Gate",
    subtitleTh: "เกตตรวจจับความสอดคล้องเชิงคาดการณ์",
    file: "rc1/prg_engine.py",
    x: 110,
    y: 195,
    icon: Activity,
    specEn: "Cosine Resonance & Surprise Entropy vs expectation_vector",
    specTh: "คำนวณ Cosine Resonance และ Surprise Entropy เทียบกับ expectation_vector",
  },
  {
    id: "pim",
    code: "02",
    name: "PIM-Core",
    subtitleEn: "Persistent Intent Manifold",
    subtitleTh: "แกนรักษาเจตนาถาวร 384 มิติ",
    file: "rc1/pim_core.py",
    x: 370,
    y: 115,
    icon: Layers,
    specEn: "384-d Unit Hypersphere · Dynamic EMA Manifold Lock",
    specTh: "รักษา Intent Manifold บน Unit Hypersphere ด้วย Dynamic EMA",
  },
  {
    id: "dsl",
    code: "03",
    name: "DSL-Solver",
    subtitleEn: "Dialectic Synthesis Loop",
    subtitleTh: "วงจรสังเคราะห์ความคิดเชิงวิภาษวิธี",
    file: "rc1/dsl_solver.py",
    x: 640,
    y: 115,
    icon: Cpu,
    specEn: "Proposer ↔ Arbiter nn.Module · Convergence Gate E < 0.15",
    specTh: "เครือข่าย Proposer ↔ Arbiter คานอำนาจสูงสุด 8 รอบจน Logic Energy < 0.15",
  },
  {
    id: "aic",
    code: "04",
    name: "AIC-Daemon",
    subtitleEn: "Autonomous Idle Cortex",
    subtitleTh: "คอร์เทกซ์คาดการณ์อัตโนมัติ",
    file: "rc1/aic_daemon.py",
    x: 900,
    y: 195,
    icon: Orbit,
    specEn: "Synthesizes next-turn 384-d expectation_vector autonomously",
    specTh: "สังเคราะห์ expectation_vector ขนาด 384 มิติรอรับประโยคถัดไปอัตโนมัติ",
  },
];

const PATHS = {
  prgToPim: "M 185 178 C 235 142, 270 115, 295 115",
  pimToDsl: "M 445 115 C 495 92, 520 92, 565 115",
  dslToAic: "M 715 115 C 765 115, 795 148, 825 178",
  pimToAic: "M 445 142 C 565 210, 710 212, 825 198",
  aicToPrg: "M 865 245 C 710 338, 300 338, 145 245",
  dslLoop: "M 610 68 C 605 24, 675 24, 670 68",
};

interface NeuralArchitectureGraphProps {
  onSimulatingChange?: (isSimulating: boolean) => void;
  externalTriggerCount?: number;
  externalPromptLabel?: string;
}

export function NeuralArchitectureGraph({
  onSimulatingChange,
  externalTriggerCount = 0,
  externalPromptLabel,
}: NeuralArchitectureGraphProps) {
  const { locale } = useLanguage();
  const {
    registerTarget,
    hoveredTarget,
    setHoveredTarget,
    selectedTarget,
    setSelectedTarget,
    setSimulatingTarget,
    setIsSimulating: setContextSimulating,
  } = useNodeTargets();

  const [isSimulating, setIsSimulating] = useState(false);
  const [activeNode, setActiveNode] = useState<NodeId | null>(null);
  const [activeEdge, setActiveEdge] = useState<keyof typeof PATHS | null>(null);
  const [selectedNode, setSelectedNode] = useState<NodeId>("dsl");
  const [scenarioIdx, setScenarioIdx] = useState(0);

  const [telemetry, setTelemetry] = useState<TelemetryState>({
    resonanceScore: 84.6,
    surpriseEntropy: 0.154,
    dynamicAlpha: computeDynamicAlpha(0.154),
    logicEnergy: 0.118,
    dslIteration: 3,
    dslMaxIterations: 8,
    dslStatus: "CONVERGED",
    cycleCount: 14,
    latencyMs: 38.4,
    activeScenario: "STANDBY_MANIFOLD",
  });

  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: "init-1",
      ts: "00:00.00",
      module: "RC-1",
      message: "Loaded weights rc1/weights/dsl_phase2.pt · 384-d MiniLM-L12-v2 ready",
    },
    {
      id: "init-2",
      ts: "00:00.04",
      module: "AIC-Daemon",
      message: "Autonomous expectation_vector primed on unit hypersphere (norm=1.000)",
    },
  ]);

  const timersRef = useRef<number[]>([]);
  const lastExternalTriggerRef = useRef(externalTriggerCount);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      setSimulatingTarget(null);
      setContextSimulating(false);
    };
  }, [clearTimers, setContextSimulating, setSimulatingTarget]);

  const pushLog = useCallback((module: string, message: string) => {
    const now = new Date();
    const ts = `${String(now.getMinutes()).padStart(2, "0")}:${String(
      now.getSeconds()
    ).padStart(2, "0")}.${String(Math.floor(now.getMilliseconds() / 10)).padStart(
      2,
      "0"
    )}`;
    setLogs((prev) => [
      { id: `${Date.now()}-${Math.random()}`, ts, module, message },
      ...prev.slice(0, 5),
    ]);
  }, []);

  const schedule = useCallback((delayMs: number, fn: () => void) => {
    const id = window.setTimeout(fn, delayMs);
    timersRef.current.push(id);
  }, []);

  const runCognitiveCycle = useCallback(
    (customLabel?: string) => {
      if (isSimulating) return;
      clearTimers();

      const scenario = SCENARIOS[scenarioIdx % SCENARIOS.length];
      setScenarioIdx((i) => (i + 1) % SCENARIOS.length);

      const labelToUse = customLabel?.trim() || scenario.label;

      setIsSimulating(true);
      setContextSimulating(true);
      onSimulatingChange?.(true);

      const jitter = (Math.random() - 0.5) * 2.4;
      const finalResonance = Math.max(
        8,
        Math.min(99.2, Number((scenario.targetResonance + jitter).toFixed(1)))
      );
      const finalSurprise = Number(((100 - finalResonance) / 100).toFixed(3));
      const finalAlpha = computeDynamicAlpha(finalSurprise);

      // Stage 1: PRG-Engine -> Particle Funnel locks onto PRG-Engine DOM coords
      setActiveNode("prg");
      setSimulatingTarget("prg");
      setActiveEdge(null);
      setSelectedNode("prg");
      setTelemetry((prev) => ({
        ...prev,
        activeScenario: labelToUse,
        dslStatus: "SYNTHESIZING",
      }));
      pushLog(
        "PRG-Engine",
        `[${labelToUse}] Computing cosine resonance vs expectation_vector...`
      );

      schedule(560, () => {
        setTelemetry((prev) => ({
          ...prev,
          resonanceScore: finalResonance,
          surpriseEntropy: finalSurprise,
        }));
        pushLog(
          "PRG-Engine",
          `resonance=${finalResonance.toFixed(1)}% · surprise_entropy=${finalSurprise.toFixed(3)}`
        );
        setActiveEdge("prgToPim");
      });

      // Stage 2: PIM-Core -> Particle Funnel shifts to PIM-Core DOM coords
      schedule(1150, () => {
        setActiveNode("pim");
        setSimulatingTarget("pim");
        setSelectedNode("pim");
        setTelemetry((prev) => ({
          ...prev,
          dynamicAlpha: finalAlpha,
        }));
        pushLog(
          "PIM-Core",
          `Dynamic EMA α_t=${finalAlpha.toFixed(4)} → intent_manifold normalized on S^383`
        );
        setActiveEdge("pimToDsl");
      });

      // Stage 3: DSL-Solver -> Particle Funnel shifts to DSL-Solver DOM coords
      const dslStart = 1800;
      const stepInterval = 380;

      schedule(dslStart, () => {
        setActiveNode("dsl");
        setSimulatingTarget("dsl");
        setSelectedNode("dsl");
        setActiveEdge("dslLoop");
        pushLog("DSL-Solver", "Initiating Proposer ↔ Arbiter dialectic loop (max 8 iter)");
      });

      scenario.dslSteps.forEach((energyVal, idx) => {
        const eJitter = Math.max(0.042, energyVal + (Math.random() - 0.5) * 0.018);
        schedule(dslStart + 180 + idx * stepInterval, () => {
          const isLast = idx === scenario.dslSteps.length - 1;
          setTelemetry((prev) => ({
            ...prev,
            logicEnergy: Number(eJitter.toFixed(3)),
            dslIteration: idx + 1,
            dslStatus: isLast ? scenario.statusTag : "SYNTHESIZING",
          }));
          if (isLast) {
            pushLog(
              "DSL-Solver",
              `iter=${idx + 1}/8 · logic_energy=${eJitter.toFixed(3)} < 0.15 → ${scenario.statusTag}`
            );
            setActiveEdge("dslToAic");
          }
        });
      });

      // Stage 4: AIC-Daemon -> Particle Funnel shifts to AIC-Daemon DOM coords
      const aicStart = dslStart + 340 + scenario.dslSteps.length * stepInterval;
      schedule(aicStart, () => {
        setActiveNode("aic");
        setSimulatingTarget("aic");
        setSelectedNode("aic");
        setActiveEdge("aicToPrg");
        const latency = Number(
          (26 + scenario.dslSteps.length * 4.2 + Math.random() * 5).toFixed(1)
        );
        setTelemetry((prev) => ({
          ...prev,
          cycleCount: prev.cycleCount + 1,
          latencyMs: latency,
        }));
        pushLog(
          "AIC-Daemon",
          `Synthesized next expectation_vector (384-d) · cycle complete in ${latency}ms`
        );
      });

      schedule(aicStart + 980, () => {
        setActiveNode(null);
        setSimulatingTarget(null);
        setActiveEdge(null);
        setIsSimulating(false);
        setContextSimulating(false);
        onSimulatingChange?.(false);
      });
    },
    [
      clearTimers,
      isSimulating,
      onSimulatingChange,
      pushLog,
      scenarioIdx,
      schedule,
      setContextSimulating,
      setSimulatingTarget,
    ]
  );

  useEffect(() => {
    if (externalTriggerCount > lastExternalTriggerRef.current) {
      lastExternalTriggerRef.current = externalTriggerCount;
      runCognitiveCycle(externalPromptLabel);
    }
  }, [externalTriggerCount, externalPromptLabel, runCognitiveCycle]);

  const resetTelemetry = useCallback(() => {
    clearTimers();
    setIsSimulating(false);
    setContextSimulating(false);
    setSimulatingTarget(null);
    onSimulatingChange?.(false);
    setActiveNode(null);
    setActiveEdge(null);
    setTelemetry({
      resonanceScore: 84.6,
      surpriseEntropy: 0.154,
      dynamicAlpha: computeDynamicAlpha(0.154),
      logicEnergy: 0.118,
      dslIteration: 3,
      dslMaxIterations: 8,
      dslStatus: "CONVERGED",
      cycleCount: 14,
      latencyMs: 38.4,
      activeScenario: "STANDBY_MANIFOLD",
    });
    pushLog("RC-1", "Telemetry state reset to baseline manifold calibration.");
  }, [clearTimers, onSimulatingChange, pushLog, setContextSimulating, setSimulatingTarget]);

  const activeNodeMeta = NODES.find((n) => n.id === selectedNode) ?? NODES[2];
  const isTh = locale === "th";

  return (
    <div className="relative z-20 w-full border border-[#1F1F1F] bg-[#070707]/85 backdrop-blur-sm">
      {/* Top Control & Real-Time Telemetry Bar */}
      <div className="flex flex-col gap-5 border-b border-[#1F1F1F] p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.2em] text-[#8A8A8A]">
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full ${
                isSimulating ? "bg-white animate-ping" : "bg-white/70"
              }`}
            />
            <span>{isTh ? "แผนผังวงจรสมอง RC-1" : "RC-1 PIPELINE VISUALIZER"}</span>
            <span className="text-[#3F3F46]">/</span>
            <span className="text-[#D4D4D8]">
              CYCLE #{String(telemetry.cycleCount).padStart(4, "0")}
            </span>
          </div>
          <h3 className="text-lg font-medium tracking-tight text-white sm:text-xl">
            {isTh
              ? "สถาปัตยกรรมโครงข่ายประสาทและ Telemetry แบบเรียลไทม์"
              : "Neural Architecture Graph & Cognitive Telemetry"}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => runCognitiveCycle()}
            disabled={isSimulating}
            className={`group relative inline-flex items-center gap-2.5 border px-5 py-2.5 font-mono text-xs uppercase tracking-[0.14em] transition-all duration-300 cursor-pointer ${
              isSimulating
                ? "border-white/40 bg-white/10 text-white/70 cursor-wait"
                : "border-white bg-white text-[#050505] hover:bg-[#E4E4E7] active:scale-[0.99]"
            }`}
          >
            {isSimulating ? (
              <Sparkles className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            <span>
              {isSimulating
                ? isTh
                  ? "กำลังสังเคราะห์รอบความคิด..."
                  : "Synthesizing Cycle..."
                : "Simulate Cognitive Cycle"}
            </span>
          </button>

          <button
            type="button"
            onClick={resetTelemetry}
            title={isTh ? "รีเซ็ตค่า Telemetry" : "Reset telemetry baseline"}
            className="inline-flex items-center gap-2 border border-[#1F1F1F] bg-[#0A0A0A] px-3.5 py-2.5 font-mono text-xs uppercase tracking-[0.12em] text-[#A1A1AA] transition-colors hover:border-[#3F3F46] hover:text-white cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{isTh ? "รีเซ็ต" : "Reset"}</span>
          </button>
        </div>
      </div>

      {/* Live Numeric Telemetry Strip */}
      <div className="grid grid-cols-1 divide-y divide-[#1F1F1F] border-b border-[#1F1F1F] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {/* Resonance Score */}
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.16em] text-[#71717A]">
            <span>Resonance Score</span>
            <span>PRG-ENGINE</span>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <motion.span
              key={telemetry.resonanceScore}
              initial={{ opacity: 0.45, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="font-mono text-3xl font-light tracking-tight text-white tabular-nums"
            >
              {telemetry.resonanceScore.toFixed(1)}
              <span className="ml-0.5 text-base text-[#71717A]">%</span>
            </motion.span>
            <span className="font-mono text-xs text-[#A1A1AA] tabular-nums">
              s_t = {telemetry.surpriseEntropy.toFixed(3)}
            </span>
          </div>
          <div className="mt-3 h-[3px] w-full overflow-hidden bg-[#18181B]">
            <motion.div
              className="h-full bg-white"
              initial={false}
              animate={{ width: `${telemetry.resonanceScore}%` }}
              transition={{ duration: 0.45, ease: "easeOut" }}
            />
          </div>
        </div>

        {/* Dynamic Alpha */}
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.16em] text-[#71717A]">
            <span>Dynamic Alpha (α_t)</span>
            <span>PIM-CORE</span>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <motion.span
              key={telemetry.dynamicAlpha.toFixed(4)}
              initial={{ opacity: 0.45, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="font-mono text-3xl font-light tracking-tight text-white tabular-nums"
            >
              {telemetry.dynamicAlpha.toFixed(4)}
            </motion.span>
            <span className="font-mono text-xs text-[#A1A1AA]">
              {telemetry.dynamicAlpha < 0.08 ? "MANIFOLD LOCKED" : "ADAPTIVE EMA"}
            </span>
          </div>
          <div className="mt-3 h-[3px] w-full overflow-hidden bg-[#18181B]">
            <motion.div
              className="h-full bg-[#D4D4D8]"
              initial={false}
              animate={{ width: `${Math.min(100, (telemetry.dynamicAlpha / 0.35) * 100)}%` }}
              transition={{ duration: 0.45, ease: "easeOut" }}
            />
          </div>
        </div>

        {/* Logic Energy */}
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.16em] text-[#71717A]">
            <span>Logic Energy</span>
            <span>DSL-SOLVER</span>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <motion.span
              key={`${telemetry.logicEnergy}-${telemetry.dslIteration}`}
              initial={{ opacity: 0.45, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="font-mono text-3xl font-light tracking-tight text-white tabular-nums"
            >
              {telemetry.logicEnergy.toFixed(3)}
            </motion.span>
            <span className="font-mono text-xs text-[#A1A1AA] tabular-nums">
              ITER {telemetry.dslIteration}/{telemetry.dslMaxIterations} · {telemetry.dslStatus}
            </span>
          </div>
          <div className="mt-3 h-[3px] w-full overflow-hidden bg-[#18181B]">
            <motion.div
              className="h-full bg-white"
              initial={false}
              animate={{ width: `${Math.min(100, telemetry.logicEnergy * 100)}%` }}
              transition={{ duration: 0.3, ease: "easeOut" }}
            />
          </div>
        </div>
      </div>

      {/* Interactive SVG Neural Architecture Canvas (DOM-Linked to Particle Funnel) */}
      <div className="relative overflow-x-auto bg-[#050505]/70 bg-mono-grid px-3 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto min-w-[780px] max-w-[1010px]">
          <svg
            viewBox="0 0 1010 360"
            className="h-auto w-full overflow-visible select-none"
            role="img"
            aria-label="RC-1 Neural Architecture Graph connecting PRG-Engine, PIM-Core, DSL-Solver, and AIC-Daemon"
          >
            <defs>
              <filter id="pulseGlow" x="-80%" y="-80%" width="260%" height="260%">
                <feGaussianBlur stdDeviation="3.2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              <filter id="surgeGlow" x="-100%" y="-100%" width="300%" height="300%">
                <feGaussianBlur stdDeviation="5.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              <linearGradient id="edgeFade" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.16" />
                <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.16" />
              </linearGradient>

              <linearGradient id="feedbackFade" x1="100%" y1="0%" x2="0%" y2="0%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.24" />
                <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.28" />
              </linearGradient>
            </defs>

            {/* Curved Connection Paths with Continuous Data Pulses */}
            {(
              [
                { key: "prgToPim", d: PATHS.prgToPim, dur: "2.6s", label: "surprise_entropy", lx: 222, ly: 122 },
                { key: "pimToDsl", d: PATHS.pimToDsl, dur: "2.2s", label: "intent_manifold", lx: 505, ly: 86 },
                { key: "dslToAic", d: PATHS.dslToAic, dur: "2.5s", label: "final_thought_vec", lx: 785, ly: 122 },
                { key: "pimToAic", d: PATHS.pimToAic, dur: "3.8s", label: "manifold_ref (384-d)", lx: 635, ly: 215 },
                { key: "aicToPrg", d: PATHS.aicToPrg, dur: "4.6s", label: "expectation_vector ↺ next cycle", lx: 505, ly: 326 },
                { key: "dslLoop", d: PATHS.dslLoop, dur: "1.9s", label: "Proposer ↔ Arbiter", lx: 640, ly: 22 },
              ] as const
            ).map((edge) => {
              const isEdgeHot = activeEdge === edge.key;
              const isFeedback = edge.key === "aicToPrg" || edge.key === "pimToAic";

              return (
                <g key={edge.key}>
                  <path
                    id={`path-${edge.key}`}
                    d={edge.d}
                    fill="none"
                    stroke={
                      isEdgeHot
                        ? "#FFFFFF"
                        : isFeedback
                        ? "url(#feedbackFade)"
                        : "url(#edgeFade)"
                    }
                    strokeWidth={isEdgeHot ? 2 : 1.15}
                    strokeDasharray={edge.key === "aicToPrg" ? "4 5" : undefined}
                    style={{ transition: "stroke 250ms ease, stroke-width 250ms ease" }}
                  />

                  <text
                    x={edge.lx}
                    y={edge.ly}
                    textAnchor="middle"
                    fill={isEdgeHot ? "#FFFFFF" : "#6B6B72"}
                    fontSize="9.5"
                    fontFamily="var(--font-mono), monospace"
                    letterSpacing="0.06em"
                    style={{ transition: "fill 250ms ease" }}
                  >
                    {edge.label}
                  </text>

                  <circle r={isEdgeHot ? "3.8" : "2.4"} fill="#FFFFFF" filter="url(#pulseGlow)">
                    <animateMotion
                      dur={isEdgeHot ? "0.95s" : edge.dur}
                      repeatCount="indefinite"
                      rotate="auto"
                    >
                      <mpath href={`#path-${edge.key}`} />
                    </animateMotion>
                  </circle>

                  <circle
                    r={isEdgeHot ? "2.2" : "1.5"}
                    fill="#D4D4D8"
                    opacity={isEdgeHot ? "0.9" : "0.55"}
                  >
                    <animateMotion
                      dur={isEdgeHot ? "0.95s" : edge.dur}
                      begin="0.45s"
                      repeatCount="indefinite"
                      rotate="auto"
                    >
                      <mpath href={`#path-${edge.key}`} />
                    </animateMotion>
                  </circle>

                  {isEdgeHot && (
                    <circle r="5.5" fill="#FFFFFF" filter="url(#surgeGlow)">
                      <animateMotion dur="0.72s" repeatCount="indefinite">
                        <mpath href={`#path-${edge.key}`} />
                      </animateMotion>
                    </circle>
                  )}
                </g>
              );
            })}

            {/* 4 Architectural Module Nodes — Registered with DOM Target Context */}
            {NODES.map((node) => {
              const isActive = activeNode === node.id;
              const isHovered = hoveredTarget === node.id;
              const isSelected = selectedNode === node.id || selectedTarget === node.id;
              const w = 156;
              const h = 92;
              const nx = node.x - w / 2;
              const ny = node.y - h / 2;

              return (
                <g
                  key={node.id}
                  onMouseEnter={() => setHoveredTarget(node.id)}
                  onMouseLeave={() => setHoveredTarget(null)}
                  onClick={() => {
                    setSelectedNode(node.id);
                    setSelectedTarget(node.id);
                  }}
                  className="cursor-pointer"
                >
                  {(isActive || isHovered) && (
                    <rect
                      x={nx - 6}
                      y={ny - 6}
                      width={w + 12}
                      height={h + 12}
                      rx="2"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeOpacity={isActive ? "0.45" : "0.24"}
                      strokeWidth="1"
                      filter="url(#surgeGlow)"
                    />
                  )}

                  {/* Registered DOM Rect for getBoundingClientRect() Particle Funnel targeting */}
                  <rect
                    ref={(el) => registerTarget(node.id, "brain", el)}
                    x={nx}
                    y={ny}
                    width={w}
                    height={h}
                    rx="2"
                    fill={isActive ? "#121212" : isHovered ? "#0E0E10" : "#0A0A0A"}
                    stroke={
                      isActive
                        ? "#FFFFFF"
                        : isHovered
                        ? "#D4D4D8"
                        : isSelected
                        ? "#71717A"
                        : "#222226"
                    }
                    strokeWidth={isActive ? 1.6 : isHovered ? 1.3 : 1}
                    style={{ transition: "all 240ms ease" }}
                  />

                  <text
                    x={nx + 12}
                    y={ny + 20}
                    fill={isActive || isHovered ? "#FFFFFF" : "#66666D"}
                    fontSize="9"
                    fontFamily="var(--font-mono), monospace"
                    letterSpacing="0.14em"
                  >
                    NODE_{node.code}
                  </text>

                  <circle
                    cx={nx + w - 14}
                    cy={ny + 16}
                    r={isActive || isHovered ? "3.5" : "2.2"}
                    fill={isActive || isHovered ? "#FFFFFF" : "#3F3F46"}
                    filter={isActive || isHovered ? "url(#pulseGlow)" : undefined}
                  />

                  <text
                    x={nx + 12}
                    y={ny + 45}
                    fill="#FFFFFF"
                    fontSize="14"
                    fontWeight="600"
                    fontFamily="var(--font-sans), sans-serif"
                    letterSpacing="-0.01em"
                  >
                    {node.name}
                  </text>

                  <text
                    x={nx + 12}
                    y={ny + 63}
                    fill="#9A9AA2"
                    fontSize="9.2"
                    fontFamily="var(--font-sans), sans-serif"
                  >
                    {isTh ? node.subtitleTh : node.subtitleEn}
                  </text>

                  <line
                    x1={nx + 12}
                    y1={ny + 72}
                    x2={nx + w - 12}
                    y2={ny + 72}
                    stroke="#1F1F1F"
                    strokeWidth="1"
                  />
                  <text
                    x={nx + 12}
                    y={ny + 84}
                    fill={isActive || isHovered ? "#E4E4E7" : "#66666D"}
                    fontSize="8.5"
                    fontFamily="var(--font-mono), monospace"
                  >
                    {isActive
                      ? "● ACTIVE COMPUTE"
                      : isHovered
                      ? "◎ GRAVITY LOCK"
                      : node.file}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Bottom Split: Selected Module Inspector + Live Telemetry Console */}
      <div className="grid grid-cols-1 divide-y divide-[#1F1F1F] border-t border-[#1F1F1F] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        <div className="p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#71717A]">
              {isTh ? "ตัวตรวจสอบโมดูล (ชี้หรือคลิกเพื่อดึงกรวยอนุภาค)" : "MODULE INSPECTOR · HOVER OR CLICK TO SHIFT FUNNEL"}
            </span>
            <span className="font-mono text-[11px] text-[#A1A1AA]">{activeNodeMeta.file}</span>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center border border-[#262626] bg-[#0D0D0D] text-white">
              <activeNodeMeta.icon className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-medium text-white">{activeNodeMeta.name}</div>
              <div className="text-xs text-[#8A8A8A]">
                {isTh ? activeNodeMeta.subtitleTh : activeNodeMeta.subtitleEn}
              </div>
            </div>
          </div>
          <p className="mt-3 font-mono text-xs leading-relaxed text-[#A1A1AA]">
            {isTh ? activeNodeMeta.specTh : activeNodeMeta.specEn}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#1A1A1A] pt-3 font-mono text-[11px] text-[#71717A]">
            <span>EMBED: 384-D</span>
            <span>·</span>
            <span>LATENCY: {telemetry.latencyMs.toFixed(1)}ms</span>
            <span>·</span>
            <span className="text-[#D4D4D8]">{telemetry.activeScenario}</span>
          </div>
        </div>

        <div className="bg-[#050505]/90 p-5 sm:p-6 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-[#71717A]">
            <span>
              {isTh ? "บันทึก TELEMETRY การประมวลผลเรียลไทม์" : "REAL-TIME COGNITIVE TELEMETRY LOG"}
            </span>
            <span>LATENT SPACE: S^383</span>
          </div>
          <div className="space-y-1.5 font-mono text-xs">
            <AnimatePresence initial={false}>
              {logs.map((entry) => (
                <motion.div
                  key={entry.id}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="flex items-start gap-2.5 text-[11px] leading-relaxed"
                >
                  <span className="shrink-0 text-[#52525B] tabular-nums">{entry.ts}</span>
                  <span className="shrink-0 text-white">[{entry.module}]</span>
                  <span className="text-[#A1A1AA]">{entry.message}</span>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
