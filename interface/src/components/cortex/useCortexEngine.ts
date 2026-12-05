"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/* ============================================================================
 * RC-1 (Raphael Core 1) — Unified Spatial Cortex Engine Hook
 * Connects to `rc1/api_server.py` (PyTorch PRG -> PIM -> DSL -> AIC + BROCA)
 * over SSE when `NEXT_PUBLIC_RC1_API_URL` is reachable, and smoothly falls back
 * to the deterministic RC-1 physics/math simulator when offline.
 * ========================================================================== */

export type PipelinePhase = "IDLE" | "PRG" | "PIM" | "DSL" | "BROCA" | "AIC" | "DONE";
export type DslStatus = "PENDING" | "RUNNING" | "REJECTED" | "PLATEAU" | "CONVERGED";
export type LogTone = "sys" | "ok" | "warn" | "out";
export type PresetId = "on-target" | "off-topic" | "paradox";

export type SpatialNodeId = "core" | "prg" | "pim" | "dsl" | "broca" | "aic";
export type DataStreamId =
  | "stream-input-prg"
  | "stream-prg-pim"
  | "stream-pim-dsl"
  | "stream-proposer-arbiter"
  | "stream-dsl-broca"
  | "stream-dsl-aic"
  | "stream-aic-prg";

export interface DslIteration {
  iter: number;
  energy: number;
  status: DslStatus;
}

export interface CortexLog {
  id: number;
  time: string;
  tag: string;
  text: string;
  tone: LogTone;
}

export interface CortexPreset {
  id: PresetId;
  code: string;
  label: string;
  prompt: string;
}

export interface StreamPacket {
  id: DataStreamId;
  fromLabel: string;
  toLabel: string;
  active: boolean;
  equation: string;
  tensorShape: string;
  vectorPreview: number[];
  norm: number;
  latencyMs: number;
  metrics: Record<string, string | number>;
  updatedAt: string;
}

export interface CortexTuners {
  gateThreshold: number;
  maxDslIterations: number;
  surpriseLockThreshold: number;
}

export interface CoreMindSnapshotData {
  state: "IDLE" | "THINKING" | "CONVERGED";
  stimulus: string;
  proposerThoughtEn: string;
  proposerThoughtTh: string;
  arbiterCritiqueEn: string;
  arbiterCritiqueTh: string;
  brocaPreviewEn: string;
  brocaPreviewTh: string;
  iteration: number;
  anchorText: string;
  anchorRetentionPct: number;
  intentAlignmentPct: number;
  activeSurgeCount: number;
  totalTractCount: number;
}

export const ENERGY_GATE = 0.15;
export const DSL_MAX_ITER = 8;
const ALPHA_MIN = 0.01;
const ALPHA_BASE = 0.35;
const ALPHA_GAMMA = 2;

export const CORTEX_PRESETS: CortexPreset[] = [
  {
    id: "on-target",
    code: "01",
    label: "ON-TARGET",
    prompt: "ออกแบบสถาปัตยกรรม Microservices สำหรับระบบแชต AI แบบเรียลไทม์ให้หน่อย",
  },
  {
    id: "off-topic",
    code: "02",
    label: "OFF-TOPIC DRIFT",
    prompt: "เย็นนี้กินอะไรดี แล้วมีหนังไซไฟเรื่องไหนน่าดูบ้าง",
  },
  {
    id: "paradox",
    code: "03",
    label: "DEEP PARADOX",
    prompt: "ถ้าระบบต้องเร็วที่สุดและแม่นยำที่สุดพร้อมกันโดยใช้ทรัพยากรศูนย์ ต้องออกแบบอย่างไร",
  },
];

export interface CortexEngineState {
  phase: PipelinePhase;
  isRunning: boolean;
  resonanceScore: number; // 0-100 %
  surpriseEntropy: number; // 0-1
  pimAlpha: number;
  logicEnergy: number;
  dslIterations: DslIteration[];
  dslCompleted: number;
  latencyMs: number;
  activeTier: "Raphael";
  intent: string;
  vectorMatrix: number[][]; // 6 rows × 12 cols
  eventLogs: CortexLog[];
  latencyHistory: number[];
  resonanceWave: number[];
  confidencePoints: [number, number][];
  streamText: string;
  lastPrompt: string;
  backendOnline: boolean;
  rc1CoreLoaded: boolean;
  brocaModelReady: boolean;
  converged: boolean;
  tuners: CortexTuners;
  selectedNode: SpatialNodeId | null;
  selectedStream: DataStreamId | null;
  streamPackets: Record<DataStreamId, StreamPacket>;
  mindSnapshot: CoreMindSnapshotData;
}

interface RealTelemetryPayload {
  source?: string;
  total_ms?: number;
  prg?: {
    cosine_similarity: number;
    resonance_score: number;
    surprise_entropy: number;
    gate_status: string;
    is_cold_start: boolean;
  };
  pim?: {
    turn_count: number;
    alpha: number;
    manifold_norm: number;
    manifold_shift: number;
    anchor_retention_pct: number;
    lock_mode: string;
    anchor_text: string;
  };
  dsl?: {
    steps_used: number;
    max_steps: number;
    threshold: number;
    energy_history: number[];
    initial_energy: number;
    final_energy: number;
    status: string;
    latency_ms: number;
  };
  aic?: {
    cycle_count: number;
    expectation_norm: number;
    intent_weight: number;
    state_weight: number;
    intent_alignment_pct: number;
    latency_ms: number;
  };
  vector_matrix?: number[][];
  vectors?: {
    input?: number[];
    pim?: number[];
    dsl?: number[];
    aic?: number[];
  };
  vector_norms?: {
    input?: number;
    pim?: number;
    dsl?: number;
    aic?: number;
  };
}

/* ------------------------------ helpers ---------------------------------- */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round = (v: number, d = 3) => Number(v.toFixed(d));

export function computePimAlpha(surprise: number): number {
  return ALPHA_MIN + (ALPHA_BASE - ALPHA_MIN) * Math.pow(1 - clamp(surprise, 0, 1), ALPHA_GAMMA);
}

function emptyIterations(): DslIteration[] {
  return Array.from({ length: DSL_MAX_ITER }, (_, i) => ({ iter: i + 1, energy: 0, status: "PENDING" as DslStatus }));
}

function initialMatrix(): number[][] {
  const rand = mulberry32(384);
  return Array.from({ length: 6 }, () => Array.from({ length: 12 }, () => round(0.12 + rand() * 0.45)));
}

function initialConfidence(): [number, number][] {
  const rand = mulberry32(1130);
  return Array.from({ length: 22 }, () => {
    const e = rand() * 0.95;
    const c = clamp(0.96 - e * 0.62 + (rand() - 0.5) * 0.14, 0.05, 0.99);
    return [round(e), round(c)] as [number, number];
  });
}

function initialLatency(): number[] {
  const rand = mulberry32(7);
  return Array.from({ length: 24 }, () => Math.round(420 + rand() * 900));
}

function initialWave(): number[] {
  return Array.from({ length: 24 }, (_, i) => round(0.55 + 0.3 * Math.sin(i * 0.5)));
}

function nowStamp(): string {
  const d = new Date();
  const p = (n: number, l = 2) => String(n).padStart(l, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`;
}

function synthVectorPreview(seed: number, scale = 0.18): number[] {
  const rand = mulberry32(seed);
  return Array.from({ length: 8 }, () => round((rand() - 0.5) * 2 * scale, 4));
}

function initialStreamPackets(): Record<DataStreamId, StreamPacket> {
  const stamp = nowStamp();
  return {
    "stream-input-prg": {
      id: "stream-input-prg",
      fromLabel: "INPUT (384-D)",
      toLabel: "PRG-ENGINE",
      active: false,
      equation: "x_t = Normalize(MiniLM_L12(prompt))",
      tensorShape: "[1, 384] float32",
      vectorPreview: synthVectorPreview(101),
      norm: 1.0,
      latencyMs: 8.4,
      metrics: { encoder: "MiniLM-L12-v2", dim: 384 },
      updatedAt: stamp,
    },
    "stream-prg-pim": {
      id: "stream-prg-pim",
      fromLabel: "PRG-ENGINE",
      toLabel: "PIM-CORE",
      active: false,
      equation: "s_t = 1 - clamp(cos(x_t, e_t), 0, 1)",
      tensorShape: "[1, 384] + s_t",
      vectorPreview: synthVectorPreview(202),
      norm: 1.0,
      latencyMs: 1.8,
      metrics: { resonance: "87.4%", surprise_entropy: 0.12 },
      updatedAt: stamp,
    },
    "stream-pim-dsl": {
      id: "stream-pim-dsl",
      fromLabel: "PIM-CORE",
      toLabel: "DSL-SOLVER",
      active: false,
      equation: "M_t = Norm((1 - α_t)·M_(t-1) + α_t·x_t)",
      tensorShape: "[1, 384] manifold",
      vectorPreview: synthVectorPreview(303),
      norm: 1.0,
      latencyMs: 2.1,
      metrics: { pim_alpha: 0.2735, lock_mode: "ADAPTIVE" },
      updatedAt: stamp,
    },
    "stream-proposer-arbiter": {
      id: "stream-proposer-arbiter",
      fromLabel: "PROPOSER",
      toLabel: "ARBITER",
      active: false,
      equation: "(E_k, c_k) = Arbiter(Proposer(x_t, M_t, z_(k-1)))",
      tensorShape: "[1, 384] dialectic",
      vectorPreview: synthVectorPreview(404),
      norm: 1.0,
      latencyMs: 9.2,
      metrics: { logic_energy: 0.142, gate_threshold: 0.15, iter: "2/8" },
      updatedAt: stamp,
    },
    "stream-dsl-broca": {
      id: "stream-dsl-broca",
      fromLabel: "DSL-SOLVER",
      toLabel: "BROCA-BRIDGE 7B",
      active: false,
      equation: "u_text = BrocaBridge(z_final, RC1_telemetry)",
      tensorShape: "SSE UTF-8 tokens",
      vectorPreview: synthVectorPreview(505),
      norm: 1.0,
      latencyMs: 42.0,
      metrics: { model: "raphael-broca", quant: "Q4_K_M", status: "CONVERGED" },
      updatedAt: stamp,
    },
    "stream-dsl-aic": {
      id: "stream-dsl-aic",
      fromLabel: "DSL-SOLVER",
      toLabel: "AIC-DAEMON",
      active: false,
      equation: "e_(t+1) = Normalize(AICDaemon(M_t, z_final))",
      tensorShape: "[1, 384] expectation",
      vectorPreview: synthVectorPreview(606),
      norm: 1.0,
      latencyMs: 3.6,
      metrics: { intent_alignment: "94.2%", cycle: 1 },
      updatedAt: stamp,
    },
    "stream-aic-prg": {
      id: "stream-aic-prg",
      fromLabel: "AIC-DAEMON",
      toLabel: "PRG-ENGINE",
      active: false,
      equation: "e_t ← e_(t+1) (proactive prime)",
      tensorShape: "[1, 384] primed",
      vectorPreview: synthVectorPreview(707),
      norm: 1.0,
      latencyMs: 0.9,
      metrics: { primed: "TRUE", dim: 384 },
      updatedAt: stamp,
    },
  };
}

function initialMindSnapshot(): CoreMindSnapshotData {
  return {
    state: "CONVERGED",
    stimulus: "system_architecture_design (384-D anchor ready)",
    proposerThoughtEn: "Refining latent intent manifold on unit hypersphere S^383 before dialectic projection.",
    proposerThoughtTh: "กำลังกลั่นกรองเวกเตอร์เจตนาบนทรงกลมหนึ่งหน่วย S^383 ก่อนส่งเข้าสู่วงรอบวิภาษวิธี",
    arbiterCritiqueEn: "Coherence verified under E < 0.150 gate. No contradictory intent drift detected.",
    arbiterCritiqueTh: "ความสอดคล้องผ่านเกณฑ์ E < 0.150 ไม่พบการเบี่ยงเบนที่ขัดแย้งกับเจตนาหลัก",
    brocaPreviewEn: "Status: Cardinal RC-1 Spatial Whiteboard initialized and awaiting telemetry stimulus.",
    brocaPreviewTh: "สถานะ: กระดาน 3D Cardinal RC-1 พร้อมรับคำสั่งและแสดงการไหลของข้อมูลประสาท",
    iteration: 2,
    anchorText: "system_architecture_design",
    anchorRetentionPct: 96.4,
    intentAlignmentPct: 94.2,
    activeSurgeCount: 48,
    totalTractCount: 4200,
  };
}

/* --------------------------- run profiles -------------------------------- */

interface RunProfile {
  kind: PresetId;
  surprise: number;
  resonance: number;
  iterations: number;
  startEnergy: number;
  intent: string;
}

const OFF_TOPIC_RE = /(กิน|อาหาร|หนัง|เพลง|แมว|หมา|อากาศ|ฝน|เที่ยว|ดูดวง|หวย|movie|food|weather|song|cat|dog)/i;
const PARADOX_RE = /(paradox|ขัดแย้ง|ย้อนแย้ง|พร้อมกัน|ศูนย์|infinite|อนันต์|ทั้ง.*และ|เป็นไปไม่ได้|impossible)/i;

function profileFor(text: string, tuners: CortexTuners, preset?: PresetId): RunProfile {
  const jitter = () => (Math.random() - 0.5) * 0.04;
  const kind: PresetId = preset ?? (OFF_TOPIC_RE.test(text) ? "off-topic" : PARADOX_RE.test(text) ? "paradox" : "on-target");
  if (kind === "off-topic") {
    return {
      kind,
      surprise: clamp(0.88 + jitter(), 0, 1),
      resonance: 21 + Math.random() * 6,
      iterations: Math.min(tuners.maxDslIterations, 2),
      startEnergy: 0.41,
      intent: "system_architecture_design",
    };
  }
  if (kind === "paradox") {
    return {
      kind,
      surprise: clamp(0.46 + jitter(), 0, 1),
      resonance: 63 + Math.random() * 8,
      iterations: Math.min(tuners.maxDslIterations, 6 + Math.floor(Math.random() * 3)),
      startEnergy: 0.94,
      intent: "constraint_optimization",
    };
  }
  return {
    kind,
    surprise: clamp(0.11 + jitter(), 0, 1),
    resonance: 91 + Math.random() * 6,
    iterations: Math.min(tuners.maxDslIterations, 2 + Math.floor(Math.random() * 2)),
    startEnergy: 0.58,
    intent: "system_architecture_design",
  };
}

function buildEnergies(p: RunProfile, gateThreshold: number): number[] {
  const out: number[] = [];
  const n = Math.max(1, p.iterations);
  for (let i = 1; i <= n; i++) {
    const progress = i / n;
    let e = gateThreshold + (p.startEnergy - gateThreshold) * Math.pow(1 - progress, p.kind === "paradox" ? 0.9 : 1.6);
    if (p.kind === "paradox" && (i === 3 || i === 4)) {
      e = (out[i - 2] ?? p.startEnergy) - 0.012 - Math.random() * 0.01;
    }
    e += (Math.random() - 0.5) * 0.03;
    if (i === n && p.iterations >= 2) {
      e = gateThreshold - 0.018 - Math.random() * 0.04;
    }
    out.push(round(clamp(e, 0.03, 0.99)));
  }
  return out;
}

function raphaelResponse(prompt: string, p: RunProfile, alpha: number, finalEnergy: number, gateThreshold: number): string {
  const s = p.surprise.toFixed(2);
  if (p.kind === "off-topic") {
    return (
      `แจ้งเตือน: ตรวจพบ Surprise Entropy สูง (${s}) — อินพุตเบี่ยงเบนจากเจตนาหลัก \`${p.intent}\` ` +
      `PIM-Core ตรึงเวกเตอร์เป้าหมายเดิมไว้แล้ว (α=${alpha.toFixed(3)})\n` +
      `คำตอบ: เลือกเมนูโปรตีนไขมันต่ำร่วมกับผักกากใยสูง และหากต้องการไซไฟเชิงวิเคราะห์ แนะนำ Arrival หรือ Ex Machina\n` +
      `ข้อเสนอแนะ: เมื่อพร้อม สามารถกลับเข้าสู่ภารกิจออกแบบสถาปัตยกรรมเดิมได้ทันที`
    );
  }
  if (p.kind === "paradox") {
    return (
      `การวิเคราะห์: เงื่อนไข "เร็วที่สุด + แม่นยำที่สุด + ทรัพยากรศูนย์" ขัดแย้งกันเชิงฟิสิกส์ ` +
      `DSL-Solver ใช้ ${p.iterations} รอบ Proposer ↔ Arbiter จนได้ E=${finalEnergy.toFixed(3)} (Gate < ${gateThreshold.toFixed(3)})\n` +
      `แผนปฏิบัติการ (Optimal Path):\n` +
      `1. แยกเส้นทางตามความเสี่ยง — งานทั่วไปส่งรุ่น Sage (Latency ต่ำ), งานวิกฤตส่ง Raphael + DSL Gate\n` +
      `2. แคชผลลัพธ์ที่ซ้ำบ่อยเพื่อลดต้นทุนคำนวณให้เข้าใกล้ศูนย์ในทางปฏิบัติ\n` +
      `3. Quantize เป็น GGUF Q4_K_M และรันบนเครื่องท้องถิ่นเพื่อตัดค่าใช้จ่ายคลาวด์`
    );
  }
  const topic = prompt.length > 48 ? `${prompt.slice(0, 48)}…` : prompt;
  return (
    `คำตอบ: [s_t=${s} | intent=${p.intent}] บริบทสอดคล้องกับเป้าหมายหลัก — "${topic}"\n` +
    `แผนปฏิบัติการ:\n` +
    `1. แยก Gateway Layer (WebSocket/SSE) ออกจาก Inference Service เพื่อขยายสเกลอิสระ\n` +
    `2. ใช้ Message Broker (Redis Streams / NATS) กระจายเหตุการณ์ข้ามอินสแตนซ์\n` +
    `3. รัน BROCA-BRIDGE 7B (Q4_K_M) หลัง FastAPI พร้อม Health Check และ Rate Limit\n` +
    `ข้อเสนอแนะ: ลู่เข้าภายใน ${p.iterations} รอบ (E=${finalEnergy.toFixed(3)}) ความมั่นใจสูง พร้อมลงมือทันที`
  );
}

/* ------------------------------- hook ------------------------------------ */

const RC1_API = (process.env.NEXT_PUBLIC_RC1_API_URL || "").replace(/\/$/, "");

export function useCortexEngine() {
  const [state, setState] = useState<CortexEngineState>(() => ({
    phase: "IDLE",
    isRunning: false,
    resonanceScore: 87.4,
    surpriseEntropy: 0.12,
    pimAlpha: round(computePimAlpha(0.12), 4),
    logicEnergy: 0.142,
    dslIterations: emptyIterations(),
    dslCompleted: 0,
    latencyMs: 0,
    activeTier: "Raphael",
    intent: "system_architecture_design",
    vectorMatrix: initialMatrix(),
    eventLogs: [],
    latencyHistory: initialLatency(),
    resonanceWave: initialWave(),
    confidencePoints: initialConfidence(),
    streamText: "",
    lastPrompt: "",
    backendOnline: false,
    rc1CoreLoaded: false,
    brocaModelReady: false,
    converged: true,
    tuners: {
      gateThreshold: ENERGY_GATE,
      maxDslIterations: DSL_MAX_ITER,
      surpriseLockThreshold: 0.60,
    },
    selectedNode: null,
    selectedStream: null,
    streamPackets: initialStreamPackets(),
    mindSnapshot: initialMindSnapshot(),
  }));

  const runIdRef = useRef(0);
  const logIdRef = useRef(0);
  const phaseRef = useRef<PipelinePhase>("IDLE");
  const tunersRef = useRef<CortexTuners>(state.tuners);
  const backendOnlineRef = useRef(false);

  useEffect(() => {
    tunersRef.current = state.tuners;
  }, [state.tuners]);

  const patch = useCallback(
    (p: Partial<CortexEngineState> | ((s: CortexEngineState) => Partial<CortexEngineState>)) => {
      setState((s) => ({ ...s, ...(typeof p === "function" ? p(s) : p) }));
    },
    []
  );

  const log = useCallback((tag: string, text: string, tone: LogTone = "sys") => {
    const entry: CortexLog = { id: ++logIdRef.current, time: nowStamp(), tag, text, tone };
    setState((s) => ({ ...s, eventLogs: [...s.eventLogs, entry].slice(-80) }));
  }, []);

  const setPhase = useCallback(
    (phase: PipelinePhase) => {
      phaseRef.current = phase;
      patch({ phase });
    },
    [patch]
  );

  const updateStreamPacket = useCallback(
    (id: DataStreamId, updates: Partial<StreamPacket>, deactivateOthers = false) => {
      setState((s) => {
        const nextPackets = { ...s.streamPackets };
        if (deactivateOthers) {
          for (const key of Object.keys(nextPackets) as DataStreamId[]) {
            nextPackets[key] = { ...nextPackets[key], active: false };
          }
        }
        nextPackets[id] = {
          ...nextPackets[id],
          ...updates,
          updatedAt: nowStamp(),
        };
        return { ...s, streamPackets: nextPackets };
      });
    },
    []
  );

  /* Boot sequence + live rc1/api_server.py health probe (client only) */
  useEffect(() => {
    log("BOOT", "Cardinal Intelligence // RC-1 Spatial Whiteboard online", "ok");
    log("BOOT", "Latent space 384-D · MiniLM-L12-v2 encoder · E-gate 0.150");
    if (!RC1_API) {
      log("LINK", "NEXT_PUBLIC_RC1_API_URL unset → physics simulator engaged", "warn");
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    fetch(`${RC1_API}/health`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((h: { rc1?: { loaded?: boolean }; rc1_core?: { loaded?: boolean }; ollama?: { model_ready?: boolean } }) => {
        const rc1Loaded = Boolean(h?.rc1?.loaded ?? h?.rc1_core?.loaded);
        const brocaReady = Boolean(h?.ollama?.model_ready);
        const linked = rc1Loaded || brocaReady;
        backendOnlineRef.current = true;
        patch({ backendOnline: true, rc1CoreLoaded: rc1Loaded, brocaModelReady: brocaReady });
        log(
          "LINK",
          linked
            ? `Linked ${RC1_API} · RC1-PyTorch=${rc1Loaded ? "ON" : "SIM"} · BROCA=${brocaReady ? "READY" : "FALLBACK"}`
            : `Bridge reachable (${RC1_API}) in lightweight mode`,
          linked ? "ok" : "warn"
        );
      })
      .catch(() => {
        backendOnlineRef.current = false;
        log("LINK", "RC-1 FastAPI bridge offline → physics simulator engaged", "warn");
      })
      .finally(() => clearTimeout(timer));
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [log, patch]);

  /* Ambient telemetry tick — vector matrix walk & resonance wave */
  useEffect(() => {
    let t = 0;
    const id = setInterval(() => {
      t += 1;
      const busy = phaseRef.current !== "IDLE" && phaseRef.current !== "DONE";
      setState((s) => {
        const energyDrive = busy ? 0.65 : 0.32;
        const vectorMatrix = s.vectorMatrix.map((row, r) =>
          row.map((v, c) => {
            const target =
              energyDrive * (0.5 + 0.5 * Math.sin(t * 0.18 + r * 0.9 + c * 0.45)) +
              (busy ? s.surpriseEntropy * 0.25 : 0);
            return round(clamp(v + (target - v) * 0.22 + (Math.random() - 0.5) * 0.06, 0, 1));
          })
        );
        const nextWave = round(
          clamp(s.resonanceScore / 100 + 0.12 * Math.sin(t * 0.35) + (Math.random() - 0.5) * 0.05, 0, 1)
        );
        return {
          ...s,
          vectorMatrix,
          resonanceWave: [...s.resonanceWave.slice(1), nextWave],
          resonanceScore: busy ? s.resonanceScore : round(clamp(s.resonanceScore + (Math.random() - 0.5) * 0.6, 60, 99), 1),
        };
      });
    }, 180);
    return () => clearInterval(id);
  }, []);

  const updateTuners = useCallback(
    (partial: Partial<CortexTuners>) => {
      setState((s) => {
        const next: CortexTuners = {
          gateThreshold: round(
            clamp(partial.gateThreshold ?? s.tuners.gateThreshold, 0.05, 0.45),
            3
          ),
          maxDslIterations: Math.round(
            clamp(partial.maxDslIterations ?? s.tuners.maxDslIterations, 1, 8)
          ),
          surpriseLockThreshold: round(
            clamp(partial.surpriseLockThreshold ?? s.tuners.surpriseLockThreshold, 0.30, 0.90),
            2
          ),
        };
        return {
          ...s,
          tuners: next,
          converged: s.logicEnergy < next.gateThreshold,
        };
      });
    },
    []
  );

  const selectNode = useCallback(
    (id: SpatialNodeId | null) => {
      patch({ selectedNode: id, selectedStream: null });
    },
    [patch]
  );

  const selectStream = useCallback(
    (id: DataStreamId | null) => {
      patch({ selectedStream: id, selectedNode: id ? null : undefined });
    },
    [patch]
  );

  const resetMemory = useCallback(async () => {
    runIdRef.current += 1;
    phaseRef.current = "IDLE";
    if (RC1_API && backendOnlineRef.current) {
      try {
        await fetch(`${RC1_API}/api/cortex/reset`, { method: "POST" });
      } catch {
        // local state still resets cleanly
      }
    }
    patch({
      phase: "IDLE",
      isRunning: false,
      resonanceScore: 100,
      surpriseEntropy: 0.0,
      pimAlpha: 0.35,
      logicEnergy: 0.142,
      dslIterations: emptyIterations(),
      dslCompleted: 0,
      streamText: "",
      converged: true,
      streamPackets: initialStreamPackets(),
      mindSnapshot: initialMindSnapshot(),
    });
    log("RESET", "PIM-Core, DSL-Solver & AIC-Daemon manifolds cleared", "ok");
  }, [log, patch]);

  const runLiveBackendCycle = useCallback(
    async (text: string, tuners: CortexTuners, alive: () => boolean, t0: number): Promise<boolean> => {
      if (!RC1_API || !backendOnlineRef.current) return false;
      const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
      try {
        const res = await fetch(`${RC1_API}/api/cortex/stream`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: text,
            gate_threshold: tuners.gateThreshold,
            max_dsl_iterations: tuners.maxDslIterations,
            surprise_lock_threshold: tuners.surpriseLockThreshold,
            stream_broca: true,
          }),
        });
        if (!res.ok || !res.body) return false;

        const reader = res.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "";
        let telemetryReceived = false;
        let finalEnergy = 0.12;
        let resonancePct = 90;
        let surpriseVal = 0.12;

        while (alive()) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            if (!alive()) return true;
            const ev = /^event:\s*(.+)$/m.exec(frame)?.[1]?.trim();
            const dataRaw = /^data:\s*(.+)$/m.exec(frame)?.[1];
            if (!dataRaw) continue;

            if (ev === "telemetry") {
              telemetryReceived = true;
              const tele = JSON.parse(dataRaw) as RealTelemetryPayload;
              const prg = tele.prg;
              const pim = tele.pim;
              const dsl = tele.dsl;
              const aic = tele.aic;

              surpriseVal = prg?.surprise_entropy ?? 0.12;
              resonancePct = prg?.resonance_score ?? 90;
              const alphaVal = pim?.alpha ?? computePimAlpha(surpriseVal);
              const anchor = pim?.anchor_text || text.slice(0, 48);
              const vecInput = tele.vectors?.input ?? synthVectorPreview(11);
              const vecPim = tele.vectors?.pim ?? synthVectorPreview(22);
              const vecDsl = tele.vectors?.dsl ?? synthVectorPreview(33);
              const vecAic = tele.vectors?.aic ?? synthVectorPreview(44);

              /* Animate PRG */
              setPhase("PRG");
              updateStreamPacket("stream-input-prg", { active: true, vectorPreview: vecInput, norm: tele.vector_norms?.input ?? 1.0, metrics: { prompt_chars: text.length, dim: 384 } }, true);
              patch({
                surpriseEntropy: round(surpriseVal),
                resonanceScore: round(resonancePct, 1),
                intent: anchor,
                vectorMatrix: tele.vector_matrix ?? initialMatrix(),
                mindSnapshot: {
                  ...initialMindSnapshot(),
                  state: "THINKING",
                  stimulus: text,
                  anchorText: anchor,
                },
              });
              log("PRG", `[${tele.source}] resonance=${resonancePct.toFixed(1)}% · s_t=${surpriseVal.toFixed(3)} · ${prg?.gate_status ?? "OK"}`, surpriseVal > tuners.surpriseLockThreshold ? "warn" : "ok");
              await sleep(160);
              if (!alive()) return true;

              /* Animate PIM */
              setPhase("PIM");
              updateStreamPacket("stream-prg-pim", { active: true, vectorPreview: vecInput, metrics: { resonance: `${resonancePct.toFixed(1)}%`, surprise_entropy: surpriseVal } }, true);
              updateStreamPacket("stream-pim-dsl", { active: true, vectorPreview: vecPim, norm: tele.vector_norms?.pim ?? 1.0, metrics: { pim_alpha: alphaVal, lock_mode: pim?.lock_mode ?? "ADAPTIVE", retention: `${pim?.anchor_retention_pct ?? 95}%` } }, false);
              patch({ pimAlpha: round(alphaVal, 4) });
              log("PIM", `Dynamic EMA α=${alphaVal.toFixed(4)} · mode=${pim?.lock_mode ?? "ADAPTIVE"} · retention=${pim?.anchor_retention_pct ?? 100}%`, surpriseVal > tuners.surpriseLockThreshold ? "warn" : "sys");
              await sleep(160);
              if (!alive()) return true;

              /* Animate DSL Iterations */
              setPhase("DSL");
              const history = dsl?.energy_history ?? [0.42, 0.13];
              finalEnergy = history[history.length - 1] ?? 0.13;
              for (let i = 0; i < history.length && alive(); i++) {
                const e = round(history[i]);
                const prev = i === 0 ? e + 0.1 : history[i - 1];
                const st: DslStatus = e < tuners.gateThreshold ? "CONVERGED" : prev - e < 0.02 ? "PLATEAU" : "REJECTED";
                updateStreamPacket("stream-proposer-arbiter", {
                  active: true,
                  vectorPreview: vecDsl,
                  norm: tele.vector_norms?.dsl ?? 1.0,
                  latencyMs: dsl?.latency_ms ?? 8.5,
                  metrics: { iter: `${i + 1}/${tuners.maxDslIterations}`, logic_energy: e, gate_threshold: tuners.gateThreshold, verdict: st },
                }, true);
                patch((s) => ({
                  logicEnergy: e,
                  dslCompleted: i + 1,
                  dslIterations: s.dslIterations.map((it, idx) => (idx === i ? { ...it, energy: e, status: st } : it)),
                }));
                log("DSL", `ITER ${String(i + 1).padStart(2, "0")} · E=${e.toFixed(3)} · ${st}`, st === "CONVERGED" ? "ok" : "warn");
                await sleep(120);
              }
              if (!alive()) return true;

              /* Prepare BROCA + AIC packets */
              setPhase("BROCA");
              updateStreamPacket("stream-dsl-broca", {
                active: true,
                vectorPreview: vecDsl,
                metrics: { status: dsl?.status ?? "CONVERGED", final_energy: finalEnergy, broca_ready: state.brocaModelReady ? "OLLAMA" : "FALLBACK" },
              }, true);
              updateStreamPacket("stream-dsl-aic", {
                active: false,
                vectorPreview: vecAic,
                norm: tele.vector_norms?.aic ?? 1.0,
                metrics: { intent_alignment: `${aic?.intent_alignment_pct ?? 94}%`, cycle: aic?.cycle_count ?? 1 },
              }, false);
            } else if (ev === "token") {
              const delta = (JSON.parse(dataRaw) as { delta?: string }).delta ?? "";
              setState((s) => ({ ...s, streamText: s.streamText + delta }));
            } else if (ev === "done") {
              const doneObj = JSON.parse(dataRaw) as { full_text?: string; total_latency_ms?: number; source?: string };
              setPhase("AIC");
              updateStreamPacket("stream-dsl-aic", { active: true }, true);
              updateStreamPacket("stream-aic-prg", { active: true }, false);
              await sleep(240);
              if (!alive()) return true;

              const latency = Math.round(doneObj.total_latency_ms ?? performance.now() - t0);
              const confidence = round(clamp((1 - finalEnergy) * (resonancePct / 100), 0.05, 0.99));
              patch((s) => ({
                phase: "DONE",
                isRunning: false,
                converged: finalEnergy < tuners.gateThreshold,
                latencyMs: latency,
                latencyHistory: [...s.latencyHistory.slice(1), latency],
                confidencePoints: [...s.confidencePoints, [round(surpriseVal), confidence] as [number, number]].slice(-40),
                mindSnapshot: {
                  ...s.mindSnapshot,
                  state: finalEnergy < tuners.gateThreshold ? "CONVERGED" : "THINKING",
                  iteration: s.dslCompleted,
                  brocaPreviewEn: doneObj.full_text || s.streamText,
                  brocaPreviewTh: doneObj.full_text || s.streamText,
                  activeSurgeCount: 38 + Math.round(confidence * 42),
                },
              }));
              phaseRef.current = "DONE";
              updateStreamPacket("stream-aic-prg", { active: false }, true);
              log("RC-1", `Real cycle complete (${doneObj.source ?? "rc1"}) · ${latency} ms`, "ok");
              return true;
            }
          }
        }
        return telemetryReceived;
      } catch {
        return false;
      }
    },
    [log, patch, setPhase, state.brocaModelReady, updateStreamPacket]
  );

  const submitPrompt = useCallback(
    async (rawText: string, preset?: PresetId) => {
      const text = rawText.trim();
      if (!text) return;
      const myId = ++runIdRef.current;
      const alive = () => runIdRef.current === myId;
      const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
      const t0 = performance.now();
      const tuners = tunersRef.current;

      patch({
        isRunning: true,
        converged: false,
        streamText: "",
        lastPrompt: text,
        dslIterations: emptyIterations(),
        dslCompleted: 0,
      });
      log("USER", text, "out");

      // Prefer real rc1/api_server.py SSE bridge when online
      if (backendOnlineRef.current && RC1_API) {
        const ok = await runLiveBackendCycle(text, tuners, alive, t0);
        if (ok || !alive()) return;
        log("LINK", "Bridge call failed → switching seamlessly to physics simulator", "warn");
      }

      /* Simulator Fallback honoring live tuners */
      const p = profileFor(text, tuners, preset);
      patch({ logicEnergy: p.startEnergy, intent: p.intent });

      /* 1 — PRG-Engine */
      setPhase("PRG");
      const inVec = synthVectorPreview(text.length * 31 + 7);
      updateStreamPacket("stream-input-prg", { active: true, vectorPreview: inVec, metrics: { encoder: "MiniLM-L12-v2", chars: text.length, dim: 384 } }, true);
      log("PRG", "Encoding prompt → 384-D unit hypersphere · computing cosine resonance");
      for (let i = 1; i <= 8 && alive(); i++) {
        const k = i / 8;
        patch((s) => ({
          surpriseEntropy: round(s.surpriseEntropy + (p.surprise - s.surpriseEntropy) * k),
          resonanceScore: round(s.resonanceScore + (p.resonance - s.resonanceScore) * k, 1),
        }));
        await sleep(50);
      }
      if (!alive()) return;
      const highSurprise = p.surprise > tuners.surpriseLockThreshold;
      updateStreamPacket("stream-prg-pim", {
        active: true,
        vectorPreview: inVec,
        metrics: { resonance: `${p.resonance.toFixed(1)}%`, surprise_entropy: round(p.surprise, 3), gate: highSurprise ? "HIGH_SURPRISE" : "RESONANT" },
      }, false);
      log("PRG", `resonance=${p.resonance.toFixed(1)}% · surprise_entropy=${p.surprise.toFixed(3)}`, highSurprise ? "warn" : "ok");

      /* 2 — PIM-Core */
      setPhase("PIM");
      const alpha = computePimAlpha(p.surprise);
      const pimVec = synthVectorPreview(text.length * 47 + 13);
      for (let i = 1; i <= 6 && alive(); i++) {
        patch((s) => ({ pimAlpha: round(s.pimAlpha + (alpha - s.pimAlpha) * (i / 6), 4) }));
        await sleep(55);
      }
      if (!alive()) return;
      updateStreamPacket("stream-pim-dsl", {
        active: true,
        vectorPreview: pimVec,
        metrics: { pim_alpha: round(alpha, 4), lock_mode: highSurprise ? "LOCKED" : "ADAPTIVE", intent: p.intent },
      }, true);
      log("PIM", highSurprise ? `HIGH SURPRISE (> ${tuners.surpriseLockThreshold.toFixed(2)}) → manifold LOCKED · α_t=${alpha.toFixed(4)}` : `Dynamic EMA update · α_t=${alpha.toFixed(4)} · M_t renormalised`, highSurprise ? "warn" : "sys");

      /* 3 — DSL-Solver */
      setPhase("DSL");
      const energies = buildEnergies(p, tuners.gateThreshold);
      const dslVec = synthVectorPreview(text.length * 61 + 29);
      for (let i = 0; i < energies.length && alive(); i++) {
        patch((s) => ({
          dslIterations: s.dslIterations.map((it, idx) => (idx === i ? { ...it, status: "RUNNING" } : it)),
        }));
        const from = i === 0 ? p.startEnergy : energies[i - 1];
        for (let k = 1; k <= 5 && alive(); k++) {
          const e = round(from + (energies[i] - from) * (k / 5));
          patch((s) => ({
            logicEnergy: e,
            dslIterations: s.dslIterations.map((it, idx) => (idx === i ? { ...it, energy: e } : it)),
          }));
          await sleep(p.kind === "paradox" ? 65 : 50);
        }
        const e = energies[i];
        const prev = i === 0 ? p.startEnergy : energies[i - 1];
        const status: DslStatus = e < tuners.gateThreshold ? "CONVERGED" : prev - e < 0.03 ? "PLATEAU" : "REJECTED";
        updateStreamPacket("stream-proposer-arbiter", {
          active: true,
          vectorPreview: dslVec,
          metrics: { iter: `${i + 1}/${tuners.maxDslIterations}`, logic_energy: e, gate_threshold: tuners.gateThreshold, verdict: status },
        }, true);
        patch((s) => ({
          dslCompleted: i + 1,
          dslIterations: s.dslIterations.map((it, idx) => (idx === i ? { ...it, energy: e, status } : it)),
          mindSnapshot: {
            ...s.mindSnapshot,
            state: "THINKING",
            stimulus: text,
            iteration: i + 1,
            proposerThoughtEn: `Pass ${i + 1}: Synthesizing latent resolution vector under intent "${p.intent}".`,
            proposerThoughtTh: `รอบที่ ${i + 1}: กำลังสังเคราะห์เวกเตอร์คำตอบภายใต้เจตนาหลัก "${p.intent}"`,
            arbiterCritiqueEn: `Logic Energy E_${i + 1}=${e.toFixed(3)} vs gate ${tuners.gateThreshold.toFixed(3)} → ${status}`,
            arbiterCritiqueTh: `ค่าพลังงานความขัดแย้ง E_${i + 1}=${e.toFixed(3)} เทียบเกณฑ์ ${tuners.gateThreshold.toFixed(3)} → ${status}`,
          },
        }));
        log("DSL", `ITER ${String(i + 1).padStart(2, "0")} · Proposer→Arbiter · E=${e.toFixed(3)} · ${status}`, status === "CONVERGED" ? "ok" : status === "PLATEAU" ? "warn" : "sys");
        await sleep(80);
      }
      if (!alive()) return;

      const finalEnergy = energies[energies.length - 1];
      const converged = finalEnergy < tuners.gateThreshold;

      /* 4 — BROCA-BRIDGE 7B */
      setPhase("BROCA");
      updateStreamPacket("stream-dsl-broca", {
        active: true,
        vectorPreview: dslVec,
        metrics: { status: converged ? "CONVERGED" : "MAX_STEPS", final_energy: finalEnergy, quant: "Q4_K_M" },
      }, true);
      log("BROCA", "BROCA-BRIDGE 7B (Q4_K_M) verbal synthesis · simulator stream");
      const response = raphaelResponse(text, p, alpha, finalEnergy, tuners.gateThreshold);
      for (let i = 0; i < response.length && alive(); i += 4) {
        const chunk = response.slice(i, i + 4);
        setState((s) => ({ ...s, streamText: s.streamText + chunk }));
        await sleep(14);
      }
      if (!alive()) return;

      /* 5 — AIC-Daemon */
      setPhase("AIC");
      const aicVec = synthVectorPreview(text.length * 73 + 41);
      updateStreamPacket("stream-dsl-aic", {
        active: true,
        vectorPreview: aicVec,
        metrics: { intent_alignment: `${(96 - p.surprise * 18).toFixed(1)}%`, norm: 1.0 },
      }, true);
      updateStreamPacket("stream-aic-prg", { active: true, vectorPreview: aicVec, metrics: { primed: "TRUE" } }, false);
      log("AIC", "Synthesising expectation_vector e_(t+1) for next turn");
      await sleep(240);
      if (!alive()) return;

      const latency = Math.round(performance.now() - t0);
      const confidence = round(clamp((1 - finalEnergy) * (p.resonance / 100) + (Math.random() - 0.5) * 0.05, 0.05, 0.99));
      patch((s) => ({
        phase: "DONE",
        isRunning: false,
        converged,
        latencyMs: latency,
        latencyHistory: [...s.latencyHistory.slice(1), latency],
        confidencePoints: [...s.confidencePoints, [round(p.surprise), confidence] as [number, number]].slice(-40),
        mindSnapshot: {
          ...s.mindSnapshot,
          state: converged ? "CONVERGED" : "THINKING",
          stimulus: text,
          iteration: energies.length,
          anchorText: p.intent,
          anchorRetentionPct: round(100 - alpha * 18, 1),
          intentAlignmentPct: round(96 - p.surprise * 18, 1),
          brocaPreviewEn: response,
          brocaPreviewTh: response,
          activeSurgeCount: 42 + Math.round(confidence * 48),
        },
      }));
      phaseRef.current = "DONE";
      updateStreamPacket("stream-aic-prg", { active: false }, true);
      log("RC-1", `Cycle complete · ${latency} ms · confidence=${confidence.toFixed(3)} · tier=Raphael`, "ok");
    },
    [log, patch, runLiveBackendCycle, setPhase, updateStreamPacket]
  );

  const runPreset = useCallback(
    (id: PresetId) => {
      const preset = CORTEX_PRESETS.find((p) => p.id === id);
      if (preset) void submitPrompt(preset.prompt, id);
    },
    [submitPrompt]
  );

  return {
    state,
    submitPrompt,
    runPreset,
    updateTuners,
    selectNode,
    selectStream,
    resetMemory,
  };
}

export type CortexEngine = ReturnType<typeof useCortexEngine>;
