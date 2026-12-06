"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SPATIAL_STREAMS } from "./cortexSpatialLayout";

/* ============================================================================
 * RC-1 (Raphael Core 1) — 100% Real Telemetry Spatial Cortex Engine Hook
 * Connects directly to `rc1/api_server.py` (PyTorch PRG -> PIM -> DSL -> AIC
 * + BROCA-BRIDGE 7B via Ollama). Zero fake simulator data or random jitter.
 * ========================================================================== */

export type PipelinePhase = "IDLE" | "PRG" | "PIM" | "DSL" | "BROCA" | "AIC" | "DONE";
export type DslStatus = "PENDING" | "RUNNING" | "REJECTED" | "PLATEAU" | "CONVERGED" | "MAX_STEPS";
export type LogTone = "sys" | "ok" | "warn" | "out";
export type PresetId = "on-target" | "off-topic" | "paradox";
export type ConnectionStatus = "CONNECTING" | "LIVE" | "DEGRADED" | "OFFLINE";

export type SpatialNodeId = "core" | "prg" | "pim" | "dsl" | "broca" | "aic";
export type DataStreamId =
  | "bus-prg-pim"
  | "bus-pim-dsl"
  | "bus-dsl-core"
  | "bus-core-broca"
  | "bus-broca-aic"
  | "bus-aic-prg";

export interface TopActivation {
  dim: number;
  val: number;
}

export interface VectorTelemetryPack {
  l2_norm: number;
  mean_abs: number;
  max_abs: number;
  active_dims: number;
  top_k: TopActivation[];
  slice8: number[];
  dims384: number[];
}

export interface DslIteration {
  iter: number;
  energy: number;
  stepMs: number;
  cosCandIntent: number;
  cosCandInput: number;
  critiqueNorm: number;
  status: DslStatus;
}

export interface CortexLog {
  id: number;
  time: string;
  tag: string;
  textEn: string;
  textTh: string;
  tone: LogTone;
}

export interface CortexPreset {
  id: PresetId;
  code: string;
  labelEn: string;
  labelTh: string;
  prompt: string;
}

export interface StreamPacket {
  id: DataStreamId;
  code: string;
  fromLabel: string;
  toLabel: string;
  titleEn: string;
  titleTh: string;
  descEn: string;
  descTh: string;
  active: boolean;
  hasData: boolean;
  equation: string;
  tensorShape: string;
  bidirectional: boolean;
  dims384: number[];
  topK: TopActivation[];
  activeDims: number;
  norm: number;
  latencyMs: number;
  metrics: Record<string, string | number>;
  rawPayload: Record<string, unknown>;
  updatedAt: string;
}

export interface CortexTuners {
  gateThreshold: number;
  maxDslIterations: number;
  surpriseLockThreshold: number;
}

export interface NodeRealTelemetry {
  prg: {
    cosineSimilarity: number;
    resonanceScore: number;
    surpriseEntropy: number;
    gateStatus: string;
    isColdStart: boolean;
    encodeMs: number;
    prgMs: number;
  } | null;
  pim: {
    turnCount: number;
    alpha: number;
    manifoldNorm: number;
    manifoldShift: number;
    anchorRetentionPct: number;
    lockMode: string;
    anchorText: string;
    pimMs: number;
  } | null;
  dsl: {
    stepsUsed: number;
    maxSteps: number;
    threshold: number;
    initialEnergy: number;
    finalEnergy: number;
    status: string;
    latencyMs: number;
    weightsLoaded: boolean;
  } | null;
  broca: {
    targetModel: string;
    modelReady: boolean;
    tokenCount: number;
    latencyMs: number;
    source: string;
    intentAlignmentPct: number;
    error: string | null;
  } | null;
  aic: {
    cycleCount: number;
    expectationNorm: number;
    intentWeight: number;
    stateWeight: number;
    intentAlignmentPct: number;
    stateAlignmentPct: number;
    latencyMs: number;
  } | null;
}

export interface TurnThoughtSnapshot {
  prg: NodeRealTelemetry["prg"];
  pim: NodeRealTelemetry["pim"];
  dsl: NodeRealTelemetry["dsl"];
  dslIterations: DslIteration[];
  broca: NodeRealTelemetry["broca"];
  aic: NodeRealTelemetry["aic"];
  surpriseDelta: number;
  activeDims: number;
  totalLatencyMs: number;
  source: string;
}

export interface ChatTurnRecord {
  id: string;
  timestamp: string;
  prompt: string;
  reply: string;
  brocaError: string | null;
  thought: TurnThoughtSnapshot | null;
  isStreaming?: boolean;
}

export interface CortexLiveBridge {
  dimsByBus: Float32Array[]; // 6 × 384
  hasDataByBus: Uint8Array; // 6
  activeBusMask: Uint8Array; // 6
  texDirty: boolean;
  phase: PipelinePhase;
  isRunning: boolean;
  isOnline: boolean;
  dslEnergy: number;
  gateThreshold: number;
  surpriseEntropy: number;
  selectedNode: SpatialNodeId | null;
  selectedStream: DataStreamId | null;
}

export const ENERGY_GATE = 0.15;
export const DSL_MAX_ITER = 8;
const CHAT_HISTORY_STORAGE_KEY = "cardinal_rc1_chat_history_v1";
const MAX_CHAT_HISTORY = 30;

export const CORTEX_PRESETS: CortexPreset[] = [
  {
    id: "on-target",
    code: "01",
    labelEn: "ON-TARGET",
    labelTh: "ตรงเป้าหมายหลัก",
    prompt: "ออกแบบสถาปัตยกรรม Microservices สำหรับระบบแชต AI แบบเรียลไทม์ให้หน่อย",
  },
  {
    id: "off-topic",
    code: "02",
    labelEn: "OFF-TOPIC DRIFT",
    labelTh: "เบี่ยงประเด็นนอกเรื่อง",
    prompt: "เย็นนี้กินอะไรดี แล้วมีหนังไซไฟเรื่องไหนน่าดูบ้าง",
  },
  {
    id: "paradox",
    code: "03",
    labelEn: "DEEP PARADOX",
    labelTh: "โจทย์ขัดแย้งเชิงตรรกะ",
    prompt: "ถ้าระบบต้องเร็วที่สุดและแม่นยำที่สุดพร้อมกันโดยใช้ทรัพยากรศูนย์ ต้องออกแบบอย่างไร",
  },
];

export interface CortexEngineState {
  phase: PipelinePhase;
  isRunning: boolean;
  connectionStatus: ConnectionStatus;
  apiBaseUrl: string;
  backendError: string | null;
  rc1CoreLoaded: boolean;
  rc1Device: string | null;
  rc1EncoderModel: string | null;
  dslWeightsLoaded: boolean;
  brocaModelReady: boolean;
  brocaTargetModel: string;
  turnCount: number;
  hasTelemetry: boolean;
  resonanceScore: number;
  surpriseEntropy: number;
  pimAlpha: number;
  logicEnergy: number;
  dslIterations: DslIteration[];
  dslCompleted: number;
  latencyMs: number;
  intent: string;
  vectorMatrix: number[][]; // 6 rows × 12 cols (real zeros until populated)
  manifold384: number[]; // 384-d real intent manifold for 3D ground array
  eventLogs: CortexLog[];
  latencyHistory: number[];
  surpriseHistory: number[];
  confidencePoints: [number, number][];
  streamText: string;
  brocaTokenCount: number;
  brocaError: string | null;
  lastPrompt: string;
  converged: boolean;
  tuners: CortexTuners;
  tunersSynced: boolean;
  selectedNode: SpatialNodeId | null;
  selectedStream: DataStreamId | null;
  streamPackets: Record<DataStreamId, StreamPacket>;
  nodeTelemetry: NodeRealTelemetry;
  chatHistory: ChatTurnRecord[];
}

/* ------------------------------ helpers ---------------------------------- */

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round = (v: number, d = 4) => Number(v.toFixed(d));

function resolveRc1ApiUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_RC1_API_URL || "").trim().replace(/\/$/, "");
  if (configured) return configured;
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return "http://localhost:8000";
    }
  }
  return "";
}

function zeroVector384(): number[] {
  return new Array<number>(384).fill(0);
}

function zeroMatrix(): number[][] {
  return Array.from({ length: 6 }, () => Array.from({ length: 12 }, () => 0));
}

function emptyIterations(): DslIteration[] {
  return Array.from({ length: DSL_MAX_ITER }, (_, i) => ({
    iter: i + 1,
    energy: 0,
    stepMs: 0,
    cosCandIntent: 0,
    cosCandInput: 0,
    critiqueNorm: 0,
    status: "PENDING" as DslStatus,
  }));
}

function nowStamp(): string {
  const d = new Date();
  const p = (n: number, l = 2) => String(n).padStart(l, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`;
}

function initialStreamPackets(): Record<DataStreamId, StreamPacket> {
  const result = {} as Record<DataStreamId, StreamPacket>;
  for (const spec of SPATIAL_STREAMS) {
    result[spec.id] = {
      id: spec.id,
      code: spec.code,
      fromLabel: spec.fromLabel,
      toLabel: spec.toLabel,
      titleEn: spec.titleEn,
      titleTh: spec.titleTh,
      descEn: spec.descEn,
      descTh: spec.descTh,
      active: false,
      hasData: false,
      equation: spec.equation,
      tensorShape: spec.tensorShape,
      bidirectional: spec.bidirectional,
      dims384: zeroVector384(),
      topK: [],
      activeDims: 0,
      norm: 0,
      latencyMs: 0,
      metrics: {},
      rawPayload: {},
      updatedAt: "—",
    };
  }
  return result;
}

function normalizeDims384(raw?: number[]): number[] {
  if (!Array.isArray(raw) || raw.length === 0) return zeroVector384();
  if (raw.length === 384) return raw;
  const out = zeroVector384();
  for (let i = 0; i < Math.min(384, raw.length); i++) {
    out[i] = Number.isFinite(raw[i]) ? raw[i] : 0;
  }
  return out;
}

interface SnapshotResponse {
  status?: string;
  rc1?: {
    loaded?: boolean;
    device?: string | null;
    encoder_model?: string | null;
    dsl_weights_loaded?: boolean;
    turn_count?: number;
    anchor_text?: string | null;
    error?: string | null;
  };
  ollama?: {
    reachable?: boolean;
    target_model?: string;
    model_ready?: boolean;
    available_models?: string[];
    error?: string | null;
  };
  tuners?: {
    gate_threshold?: number;
    max_dsl_iterations?: number;
    surprise_lock_threshold?: number;
  };
  tensors?: {
    pim_vector?: VectorTelemetryPack;
    dsl_vector?: VectorTelemetryPack;
    aic_vector?: VectorTelemetryPack;
    vector_matrix?: number[][];
    last_dsl?: {
      steps_used: number;
      max_steps: number;
      threshold: number;
      energy_history: number[];
      initial_energy: number;
      final_energy: number;
      status: string;
      latency_ms: number;
    };
  };
}

function resolveInstalledModelTag(
  targetModel?: string,
  availableModels?: string[]
): string {
  const raw = (targetModel || "raphael-broca").trim();
  if (!Array.isArray(availableModels) || availableModels.length === 0) return raw;
  const lower = raw.toLowerCase();
  const normalized = lower.includes(":") ? lower : `${lower}:latest`;
  const exact = availableModels.find((m) => {
    const ml = m.trim().toLowerCase();
    return ml === lower || ml === normalized;
  });
  return exact ? exact.trim() : raw;
}

/* ------------------------------- hook ------------------------------------ */

export function useCortexEngine() {
  const [state, setState] = useState<CortexEngineState>(() => ({
    phase: "IDLE",
    isRunning: false,
    connectionStatus: "CONNECTING",
    apiBaseUrl: "",
    backendError: null,
    rc1CoreLoaded: false,
    rc1Device: null,
    rc1EncoderModel: null,
    dslWeightsLoaded: false,
    brocaModelReady: false,
    brocaTargetModel: "raphael-broca",
    turnCount: 0,
    hasTelemetry: false,
    resonanceScore: 0,
    surpriseEntropy: 0,
    pimAlpha: 0,
    logicEnergy: 0,
    dslIterations: emptyIterations(),
    dslCompleted: 0,
    latencyMs: 0,
    intent: "",
    vectorMatrix: zeroMatrix(),
    manifold384: zeroVector384(),
    eventLogs: [],
    latencyHistory: [],
    surpriseHistory: [],
    confidencePoints: [],
    streamText: "",
    brocaTokenCount: 0,
    brocaError: null,
    lastPrompt: "",
    converged: false,
    tuners: {
      gateThreshold: ENERGY_GATE,
      maxDslIterations: DSL_MAX_ITER,
      surpriseLockThreshold: 0.6,
    },
    tunersSynced: false,
    selectedNode: null,
    selectedStream: null,
    streamPackets: initialStreamPackets(),
    nodeTelemetry: {
      prg: null,
      pim: null,
      dsl: null,
      broca: null,
      aic: null,
    },
    chatHistory: [],
  }));

  const runIdRef = useRef(0);
  const logIdRef = useRef(0);
  const apiUrlRef = useRef("");
  const connectionRef = useRef<ConnectionStatus>("CONNECTING");
  const tunersRef = useRef<CortexTuners>(state.tuners);
  const tunerTimerRef = useRef<number | null>(null);
  const isRunningRef = useRef(false);
  const prevSurpriseRef = useRef<number | null>(null);
  const historyHydratedRef = useRef(false);
  const tokenBufRef = useRef<{ turnId: string; delta: string; tokCount: number; elapsedMs: number } | null>(null);
  const tokenFlushTimerRef = useRef<number | null>(null);

  // Decoupled mutable bridge for 60 FPS WebGL loop (zero React re-renders per frame)
  const liveBridgeRef = useRef<CortexLiveBridge>({
    dimsByBus: Array.from({ length: 6 }, () => new Float32Array(384)),
    hasDataByBus: new Uint8Array(6),
    activeBusMask: new Uint8Array(6),
    texDirty: true,
    phase: "IDLE",
    isRunning: false,
    isOnline: false,
    dslEnergy: 0,
    gateThreshold: ENERGY_GATE,
    surpriseEntropy: 0,
    selectedNode: null,
    selectedStream: null,
  });

  // Sync key state changes into liveBridgeRef for WebGL without re-mounting Canvas
  useEffect(() => {
    const b = liveBridgeRef.current;
    b.phase = state.phase;
    b.isRunning = state.isRunning;
    b.isOnline = state.connectionStatus === "LIVE";
    b.dslEnergy = state.logicEnergy;
    b.gateThreshold = state.tuners.gateThreshold;
    b.surpriseEntropy = state.surpriseEntropy;
    b.selectedNode = state.selectedNode;
    b.selectedStream = state.selectedStream;

    SPATIAL_STREAMS.forEach((spec, idx) => {
      const pkt = state.streamPackets[spec.id];
      b.hasDataByBus[idx] = pkt?.hasData ? 1 : 0;
      b.activeBusMask[idx] = pkt?.active ? 1 : 0;
      if (pkt?.hasData && pkt.dims384.length === 384) {
        const target = b.dimsByBus[idx];
        for (let d = 0; d < 384; d++) {
          target[d] = pkt.dims384[d] || 0;
        }
      } else {
        b.dimsByBus[idx].fill(0);
      }
    });
    b.texDirty = true;
  }, [
    state.phase,
    state.isRunning,
    state.connectionStatus,
    state.logicEnergy,
    state.tuners.gateThreshold,
    state.surpriseEntropy,
    state.selectedNode,
    state.selectedStream,
    state.streamPackets,
  ]);

  // Hydrate persistent chat & cognitive trace history from localStorage (SSR-safe)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CHAT_HISTORY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ChatTurnRecord[];
        if (Array.isArray(parsed)) {
          const cleaned = parsed
            .filter((item) => item && typeof item.id === "string" && typeof item.prompt === "string")
            .slice(-MAX_CHAT_HISTORY)
            .map((item) => ({ ...item, isStreaming: false }));
          if (cleaned.length > 0) {
            const lastSurprise = cleaned[cleaned.length - 1]?.thought?.prg?.surpriseEntropy;
            if (typeof lastSurprise === "number") {
              prevSurpriseRef.current = lastSurprise;
            }
            const restoredSurpriseHistory = cleaned
              .map((c) => c.thought?.prg?.surpriseEntropy)
              .filter((v): v is number => typeof v === "number")
              .slice(-20);
            setState((s) => ({
              ...s,
              chatHistory: cleaned,
              surpriseHistory:
                s.surpriseHistory.length > 0 ? s.surpriseHistory : restoredSurpriseHistory,
            }));
          }
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      historyHydratedRef.current = true;
    }
  }, []);

  // Auto-save completed chat turns to localStorage
  useEffect(() => {
    if (!historyHydratedRef.current) return;
    try {
      const toSave = state.chatHistory
        .filter((t) => !t.isStreaming)
        .slice(-MAX_CHAT_HISTORY);
      window.localStorage.setItem(CHAT_HISTORY_STORAGE_KEY, JSON.stringify(toSave));
    } catch {
      // ignore quota/private-mode errors
    }
  }, [state.chatHistory]);

  useEffect(() => {
    tunersRef.current = state.tuners;
  }, [state.tuners]);

  useEffect(() => {
    isRunningRef.current = state.isRunning;
  }, [state.isRunning]);

  const patch = useCallback(
    (p: Partial<CortexEngineState> | ((s: CortexEngineState) => Partial<CortexEngineState>)) => {
      setState((s) => ({ ...s, ...(typeof p === "function" ? p(s) : p) }));
    },
    []
  );

  const log = useCallback((tag: string, textEn: string, textTh: string, tone: LogTone = "sys") => {
    const entry: CortexLog = { id: ++logIdRef.current, time: nowStamp(), tag, textEn, textTh, tone };
    setState((s) => ({ ...s, eventLogs: [...s.eventLogs, entry].slice(-80) }));
  }, []);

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

  const refreshConnection = useCallback(
    async (verbose = false): Promise<boolean> => {
      const baseUrl = apiUrlRef.current || resolveRc1ApiUrl();
      apiUrlRef.current = baseUrl;
      if (!baseUrl) {
        connectionRef.current = "OFFLINE";
        patch({
          connectionStatus: "OFFLINE",
          apiBaseUrl: "",
          backendError: "NEXT_PUBLIC_RC1_API_URL is not configured.",
          rc1CoreLoaded: false,
          brocaModelReady: false,
        });
        if (verbose) {
          log(
            "LINK",
            "NEXT_PUBLIC_RC1_API_URL not configured — backend offline.",
            "ยังไม่ได้ตั้งค่า NEXT_PUBLIC_RC1_API_URL — ไม่สามารถเชื่อมต่อ RC-1 Backend",
            "warn"
          );
        }
        return false;
      }

      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 3500);
      try {
        let res = await fetch(`${baseUrl}/api/cortex/snapshot`, {
          cache: "no-store",
          signal: ctrl.signal,
        });
        if (res.status === 404) {
          res = await fetch(`${baseUrl}/health`, {
            cache: "no-store",
            signal: ctrl.signal,
          });
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const snap = (await res.json()) as SnapshotResponse;
        const rc1Loaded = Boolean(snap?.rc1?.loaded);
        const brocaReady = Boolean(snap?.ollama?.model_ready);
        const resolvedModel = resolveInstalledModelTag(
          snap?.ollama?.target_model,
          snap?.ollama?.available_models
        );
        const nextStatus: ConnectionStatus = rc1Loaded ? "LIVE" : "DEGRADED";
        const prevStatus = connectionRef.current;
        connectionRef.current = nextStatus;

        patch((s) => {
          const nextPackets = { ...s.streamPackets };
          let nextMatrix = s.vectorMatrix;
          let nextManifold = s.manifold384;
          let nextHasTelemetry = s.hasTelemetry;
          let nextLogicEnergy = s.logicEnergy;
          let nextDslCompleted = s.dslCompleted;

          if (snap.tensors?.vector_matrix) {
            nextMatrix = snap.tensors.vector_matrix;
            nextHasTelemetry = true;
          }
          if (snap.tensors?.pim_vector) {
            nextManifold = normalizeDims384(snap.tensors.pim_vector.dims384);
            if (!s.streamPackets["bus-pim-dsl"].hasData) {
              nextPackets["bus-pim-dsl"] = {
                ...nextPackets["bus-pim-dsl"],
                hasData: true,
                dims384: nextManifold,
                topK: snap.tensors.pim_vector.top_k,
                activeDims: snap.tensors.pim_vector.active_dims,
                norm: snap.tensors.pim_vector.l2_norm,
                metrics: { turn_count: snap.rc1?.turn_count ?? 0 },
                rawPayload: { pim_vector: snap.tensors.pim_vector },
                updatedAt: nowStamp(),
              };
            }
          }
          if (snap.tensors?.aic_vector && !s.streamPackets["bus-aic-prg"].hasData) {
            nextPackets["bus-aic-prg"] = {
              ...nextPackets["bus-aic-prg"],
              hasData: true,
              dims384: normalizeDims384(snap.tensors.aic_vector.dims384),
              topK: snap.tensors.aic_vector.top_k,
              activeDims: snap.tensors.aic_vector.active_dims,
              norm: snap.tensors.aic_vector.l2_norm,
              rawPayload: { aic_vector: snap.tensors.aic_vector },
              updatedAt: nowStamp(),
            };
          }
          if (snap.tensors?.last_dsl && !s.hasTelemetry) {
            nextLogicEnergy = snap.tensors.last_dsl.final_energy;
            nextDslCompleted = snap.tensors.last_dsl.steps_used;
          }

          return {
            connectionStatus: nextStatus,
            apiBaseUrl: baseUrl,
            backendError: snap.rc1?.error ?? null,
            rc1CoreLoaded: rc1Loaded,
            rc1Device: snap.rc1?.device ?? null,
            rc1EncoderModel: snap.rc1?.encoder_model ?? null,
            dslWeightsLoaded: Boolean(snap.rc1?.dsl_weights_loaded),
            brocaModelReady: brocaReady,
            brocaTargetModel: resolvedModel,
            turnCount: snap.rc1?.turn_count ?? s.turnCount,
            intent: snap.rc1?.anchor_text || s.intent,
            hasTelemetry: nextHasTelemetry,
            vectorMatrix: nextMatrix,
            manifold384: nextManifold,
            logicEnergy: nextLogicEnergy,
            dslCompleted: nextDslCompleted,
            streamPackets: nextPackets,
            tunersSynced: rc1Loaded,
          };
        });

        if (verbose || prevStatus !== nextStatus) {
          log(
            "LINK",
            `Connected to ${baseUrl} · PyTorch RC-1=${rc1Loaded ? snap.rc1?.device?.toUpperCase() || "ON" : "UNLOADED"} · BROCA=${brocaReady ? resolvedModel : "OFFLINE"}`,
            `เชื่อมต่อ ${baseUrl} สำเร็จ · แกน PyTorch RC-1=${rc1Loaded ? snap.rc1?.device?.toUpperCase() || "พร้อมทำงาน" : "ยังไม่โหลด"} · BROCA=${brocaReady ? resolvedModel : "ออฟไลน์"}`,
            rc1Loaded ? "ok" : "warn"
          );
        }
        return rc1Loaded;
      } catch (err) {
        const prevStatus = connectionRef.current;
        connectionRef.current = "OFFLINE";
        const msg = err instanceof Error ? err.message : "Network error";
        patch({
          connectionStatus: "OFFLINE",
          apiBaseUrl: baseUrl,
          backendError: msg,
          rc1CoreLoaded: false,
          brocaModelReady: false,
          tunersSynced: false,
        });
        if (verbose || prevStatus !== "OFFLINE") {
          log(
            "LINK",
            `RC-1 FastAPI Bridge offline (${baseUrl}) — no simulated telemetry will be faked.`,
            `ไม่สามารถเชื่อมต่อ RC-1 FastAPI Bridge (${baseUrl}) — ระบบจะไม่สร้างข้อมูลจำลองปลอมปน`,
            "warn"
          );
        }
        return false;
      } finally {
        window.clearTimeout(timer);
      }
    },
    [log, patch]
  );

  /* Initial probe + periodic 8s live health check */
  useEffect(() => {
    void refreshConnection(true);
    const id = window.setInterval(() => {
      if (!isRunningRef.current) {
        void refreshConnection(false);
      }
    }, 8000);
    return () => {
      window.clearInterval(id);
      if (tunerTimerRef.current !== null) {
        window.clearTimeout(tunerTimerRef.current);
      }
      if (tokenFlushTimerRef.current !== null) {
        window.clearTimeout(tokenFlushTimerRef.current);
      }
    };
  }, [refreshConnection]);

  const updateTuners = useCallback(
    (partial: Partial<CortexTuners>) => {
      let nextTuners: CortexTuners = tunersRef.current;
      setState((s) => {
        nextTuners = {
          gateThreshold: round(clamp(partial.gateThreshold ?? s.tuners.gateThreshold, 0.05, 0.45), 3),
          maxDslIterations: Math.round(clamp(partial.maxDslIterations ?? s.tuners.maxDslIterations, 1, 8)),
          surpriseLockThreshold: round(
            clamp(partial.surpriseLockThreshold ?? s.tuners.surpriseLockThreshold, 0.3, 0.9),
            2
          ),
        };
        return {
          ...s,
          tuners: nextTuners,
          converged: s.hasTelemetry ? s.logicEnergy < nextTuners.gateThreshold : false,
        };
      });

      if (tunerTimerRef.current !== null) {
        window.clearTimeout(tunerTimerRef.current);
      }
      tunerTimerRef.current = window.setTimeout(async () => {
        const baseUrl = apiUrlRef.current;
        if (!baseUrl || connectionRef.current !== "LIVE") return;
        const ctrl = new AbortController();
        const tid = window.setTimeout(() => ctrl.abort(), 3000);
        try {
          const res = await fetch(`${baseUrl}/api/cortex/tuners`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              gate_threshold: nextTuners.gateThreshold,
              max_dsl_iterations: nextTuners.maxDslIterations,
              surprise_lock_threshold: nextTuners.surpriseLockThreshold,
            }),
            signal: ctrl.signal,
          });
          patch({ tunersSynced: res.ok });
        } catch {
          patch({ tunersSynced: false });
        } finally {
          window.clearTimeout(tid);
        }
      }, 220);
    },
    [patch]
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
    const baseUrl = apiUrlRef.current;
    if (baseUrl && connectionRef.current === "LIVE") {
      try {
        await fetch(`${baseUrl}/api/cortex/reset`, { method: "POST" });
      } catch {
        // continue local reset
      }
    }
    patch({
      phase: "IDLE",
      isRunning: false,
      turnCount: 0,
      hasTelemetry: false,
      resonanceScore: 0,
      surpriseEntropy: 0,
      pimAlpha: 0,
      logicEnergy: 0,
      dslIterations: emptyIterations(),
      dslCompleted: 0,
      latencyMs: 0,
      intent: "",
      vectorMatrix: zeroMatrix(),
      manifold384: zeroVector384(),
      confidencePoints: [],
      latencyHistory: [],
      surpriseHistory: [],
      streamText: "",
      brocaTokenCount: 0,
      brocaError: null,
      converged: false,
      streamPackets: initialStreamPackets(),
      nodeTelemetry: { prg: null, pim: null, dsl: null, broca: null, aic: null },
    });
    log(
      "RESET",
      "RC-1 memory cleared (PIM-Core, DSL-Solver & AIC-Daemon reset to cold start).",
      "ล้างความจำแกน RC-1 เรียบร้อยแล้ว (รีเซ็ต PIM-Core, DSL-Solver และ AIC-Daemon)",
      "ok"
    );
  }, [log, patch]);

  const clearHistory = useCallback(() => {
    prevSurpriseRef.current = null;
    try {
      window.localStorage.removeItem(CHAT_HISTORY_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    patch({
      chatHistory: [],
      streamText: "",
      brocaError: null,
    });
  }, [patch]);

  const startNewSession = useCallback(async () => {
    clearHistory();
    await resetMemory();
  }, [clearHistory, resetMemory]);

  const submitPrompt = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;

      // Ensure live backend connection before running
      if (connectionRef.current !== "LIVE") {
        const reconnected = await refreshConnection(false);
        if (!reconnected) {
          log(
            "OFFLINE",
            `Cannot execute prompt: RC-1 Backend at ${apiUrlRef.current || "http://localhost:8000"} is offline.`,
            `ไม่สามารถส่งคำสั่งได้: เซิร์ฟเวอร์ RC-1 (${apiUrlRef.current || "http://localhost:8000"}) ออฟไลน์อยู่ กรุณาเปิดเซิร์ฟเวอร์ก่อน`,
            "warn"
          );
          return;
        }
      }

      const myId = ++runIdRef.current;
      const alive = () => runIdRef.current === myId;
      const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
      const tuners = tunersRef.current;
      const baseUrl = apiUrlRef.current;
      const turnId = `turn-${Date.now()}-${myId}`;
      const turnStamp = nowStamp();
      const prevTurnSurprise = prevSurpriseRef.current;

      const updateTurnRecord = (updater: (rec: ChatTurnRecord) => ChatTurnRecord) => {
        setState((s) => ({
          ...s,
          chatHistory: s.chatHistory.map((item) => (item.id === turnId ? updater(item) : item)),
        }));
      };

      patch((s) => ({
        isRunning: true,
        phase: "PRG",
        converged: false,
        streamText: "",
        brocaTokenCount: 0,
        brocaError: null,
        lastPrompt: text,
        dslIterations: emptyIterations(),
        dslCompleted: 0,
        chatHistory: [
          ...s.chatHistory,
          {
            id: turnId,
            timestamp: turnStamp,
            prompt: text,
            reply: "",
            brocaError: null,
            thought: null,
            isStreaming: true,
          },
        ].slice(-MAX_CHAT_HISTORY),
      }));
      log("USER", text, text, "out");

      try {
        const res = await fetch(`${baseUrl}/api/cortex/stream`, {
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

        if (!res.ok || !res.body) {
          throw new Error(`HTTP ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "";

        let lastSurprise = 0;
        let lastResonance = 0;
        let lastFinalEnergy = 0;
        let lastDslVec: VectorTelemetryPack | null = null;
        let lastBrocaModel = state.brocaTargetModel;
        let lastBrocaReady = state.brocaModelReady;
        let capturedPrg: NodeRealTelemetry["prg"] = null;
        let capturedPim: NodeRealTelemetry["pim"] = null;
        let capturedDsl: NodeRealTelemetry["dsl"] = null;
        let capturedDslIters: DslIteration[] = [];
        let capturedBroca: NodeRealTelemetry["broca"] = null;
        let capturedAic: NodeRealTelemetry["aic"] = null;
        let capturedActiveDims = 0;
        let capturedReply = "";
        let capturedBrocaErr: string | null = null;

        while (alive()) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            if (!alive()) return;
            const ev = /^event:\s*(.+)$/m.exec(frame)?.[1]?.trim();
            const dataRaw = /^data:\s*(.+)$/m.exec(frame)?.[1];
            if (!dataRaw) continue;

            const payload = JSON.parse(dataRaw) as Record<string, unknown>;

            if (ev === "error") {
              throw new Error(String(payload.error || "RC-1 backend error"));
            }

            if (ev === "prg") {
              const prg = payload.prg as {
                cosine_similarity: number;
                resonance_score: number;
                surprise_entropy: number;
                gate_status: string;
                is_cold_start: boolean;
              };
              const inVec = payload.input_vector as VectorTelemetryPack;
              const encodeMs = Number(payload.encode_ms ?? 0);
              const prgMs = Number(payload.prg_ms ?? 0);
              lastSurprise = prg.surprise_entropy;
              lastResonance = prg.resonance_score;
              capturedActiveDims = inVec.active_dims;
              capturedPrg = {
                cosineSimilarity: prg.cosine_similarity,
                resonanceScore: prg.resonance_score,
                surpriseEntropy: prg.surprise_entropy,
                gateStatus: prg.gate_status,
                isColdStart: prg.is_cold_start,
                encodeMs,
                prgMs,
              };

              patch((s) => ({
                phase: "PRG",
                hasTelemetry: true,
                surpriseEntropy: prg.surprise_entropy,
                resonanceScore: prg.resonance_score,
                nodeTelemetry: {
                  ...s.nodeTelemetry,
                  prg: {
                    cosineSimilarity: prg.cosine_similarity,
                    resonanceScore: prg.resonance_score,
                    surpriseEntropy: prg.surprise_entropy,
                    gateStatus: prg.gate_status,
                    isColdStart: prg.is_cold_start,
                    encodeMs,
                    prgMs,
                  },
                },
              }));

              updateStreamPacket(
                "bus-prg-pim",
                {
                  active: true,
                  hasData: true,
                  dims384: normalizeDims384(inVec.dims384),
                  topK: inVec.top_k,
                  activeDims: inVec.active_dims,
                  norm: inVec.l2_norm,
                  latencyMs: round(encodeMs + prgMs, 2),
                  metrics: {
                    resonance_pct: `${prg.resonance_score.toFixed(1)}%`,
                    surprise_entropy: prg.surprise_entropy,
                    cosine_similarity: prg.cosine_similarity,
                    gate_status: prg.gate_status,
                    encode_ms: encodeMs,
                  },
                  rawPayload: {
                    encode_ms: encodeMs,
                    prg_ms: prgMs,
                    prg,
                    vector_stats: {
                      l2_norm: inVec.l2_norm,
                      active_dims: inVec.active_dims,
                      max_abs: inVec.max_abs,
                      top_k: inVec.top_k,
                    },
                  },
                },
                true
              );

              log(
                "PRG",
                `Resonance=${prg.resonance_score.toFixed(1)}% · s_t=${prg.surprise_entropy.toFixed(4)} · ${prg.gate_status} (${round(encodeMs + prgMs, 1)} ms)`,
                `ความสอดคล้อง=${prg.resonance_score.toFixed(1)}% · Surprise=${prg.surprise_entropy.toFixed(4)} · ${prg.gate_status} (${round(encodeMs + prgMs, 1)} ms)`,
                prg.surprise_entropy > tuners.surpriseLockThreshold ? "warn" : "ok"
              );
              await sleep(110);
            } else if (ev === "pim") {
              const pim = payload.pim as {
                turn_count: number;
                alpha: number;
                manifold_norm: number;
                manifold_shift: number;
                anchor_retention_pct: number;
                lock_mode: string;
                anchor_text: string;
              };
              const pimVec = payload.pim_vector as VectorTelemetryPack;
              const pimMs = Number(payload.pim_ms ?? 0);
              const pimDims = normalizeDims384(pimVec.dims384);
              capturedPim = {
                turnCount: pim.turn_count,
                alpha: pim.alpha,
                manifoldNorm: pim.manifold_norm,
                manifoldShift: pim.manifold_shift,
                anchorRetentionPct: pim.anchor_retention_pct,
                lockMode: pim.lock_mode,
                anchorText: pim.anchor_text,
                pimMs,
              };

              patch((s) => ({
                phase: "PIM",
                turnCount: pim.turn_count,
                pimAlpha: pim.alpha,
                intent: pim.anchor_text,
                manifold384: pimDims,
                nodeTelemetry: {
                  ...s.nodeTelemetry,
                  pim: {
                    turnCount: pim.turn_count,
                    alpha: pim.alpha,
                    manifoldNorm: pim.manifold_norm,
                    manifoldShift: pim.manifold_shift,
                    anchorRetentionPct: pim.anchor_retention_pct,
                    lockMode: pim.lock_mode,
                    anchorText: pim.anchor_text,
                    pimMs,
                  },
                },
              }));

              updateStreamPacket(
                "bus-pim-dsl",
                {
                  active: true,
                  hasData: true,
                  dims384: pimDims,
                  topK: pimVec.top_k,
                  activeDims: pimVec.active_dims,
                  norm: pimVec.l2_norm,
                  latencyMs: pimMs,
                  metrics: {
                    pim_alpha: pim.alpha,
                    lock_mode: pim.lock_mode,
                    anchor_retention: `${pim.anchor_retention_pct.toFixed(1)}%`,
                    manifold_shift: pim.manifold_shift,
                    turn_count: pim.turn_count,
                  },
                  rawPayload: {
                    pim_ms: pimMs,
                    pim,
                    vector_stats: {
                      l2_norm: pimVec.l2_norm,
                      active_dims: pimVec.active_dims,
                      top_k: pimVec.top_k,
                    },
                  },
                },
                true
              );

              log(
                "PIM",
                `Turn #${pim.turn_count} · α_t=${pim.alpha.toFixed(4)} · ${pim.lock_mode} · Retention=${pim.anchor_retention_pct.toFixed(1)}%`,
                `เทิร์น #${pim.turn_count} · ค่า EMA α_t=${pim.alpha.toFixed(4)} · ${pim.lock_mode} · คงเจตนาเดิม ${pim.anchor_retention_pct.toFixed(1)}%`,
                lastSurprise > tuners.surpriseLockThreshold ? "warn" : "sys"
              );
              await sleep(110);
            } else if (ev === "dsl") {
              const dsl = payload.dsl as {
                steps_used: number;
                max_steps: number;
                threshold: number;
                energy_history: number[];
                initial_energy: number;
                final_energy: number;
                status: string;
                latency_ms: number;
                weights_loaded: boolean;
                trace: Array<{
                  iter: number;
                  energy: number;
                  step_ms: number;
                  cos_cand_intent: number;
                  cos_cand_input: number;
                  critique_norm: number;
                  status: DslStatus;
                }>;
              };
              const dslVec = payload.dsl_vector as VectorTelemetryPack;
              const critVec = payload.critique_vector as VectorTelemetryPack;
              const matrix = payload.vector_matrix as number[][];
              lastDslVec = dslVec;
              lastFinalEnergy = dsl.final_energy;
              capturedActiveDims = dslVec.active_dims;
              capturedDsl = {
                stepsUsed: dsl.steps_used,
                maxSteps: dsl.max_steps,
                threshold: dsl.threshold,
                initialEnergy: dsl.initial_energy,
                finalEnergy: dsl.final_energy,
                status: dsl.status,
                latencyMs: dsl.latency_ms,
                weightsLoaded: dsl.weights_loaded,
              };
              capturedDslIters = (Array.isArray(dsl.trace) ? dsl.trace : []).map((st) => ({
                iter: st.iter,
                energy: st.energy,
                stepMs: st.step_ms,
                cosCandIntent: st.cos_cand_intent,
                cosCandInput: st.cos_cand_input,
                critiqueNorm: st.critique_norm,
                status: st.status,
              }));

              patch((s) => ({
                phase: "DSL",
                vectorMatrix: matrix,
                nodeTelemetry: {
                  ...s.nodeTelemetry,
                  dsl: {
                    stepsUsed: dsl.steps_used,
                    maxSteps: dsl.max_steps,
                    threshold: dsl.threshold,
                    initialEnergy: dsl.initial_energy,
                    finalEnergy: dsl.final_energy,
                    status: dsl.status,
                    latencyMs: dsl.latency_ms,
                    weightsLoaded: dsl.weights_loaded,
                  },
                },
              }));

              const trace = Array.isArray(dsl.trace) ? dsl.trace : [];
              for (let i = 0; i < trace.length && alive(); i++) {
                const step = trace[i];
                updateStreamPacket(
                  "bus-dsl-core",
                  {
                    active: true,
                    hasData: true,
                    dims384: normalizeDims384(dslVec.dims384),
                    topK: dslVec.top_k,
                    activeDims: dslVec.active_dims,
                    norm: dslVec.l2_norm,
                    latencyMs: step.step_ms,
                    metrics: {
                      iter: `${step.iter}/${dsl.max_steps}`,
                      logic_energy: step.energy,
                      gate_threshold: dsl.threshold,
                      critique_norm: step.critique_norm,
                      verdict: step.status,
                    },
                    rawPayload: {
                      dsl_ms: dsl.latency_ms,
                      current_step: step,
                      energy_history: dsl.energy_history,
                      critique_top_k: critVec.top_k,
                    },
                  },
                  true
                );

                patch((s) => ({
                  logicEnergy: step.energy,
                  dslCompleted: step.iter,
                  dslIterations: s.dslIterations.map((it, idx) =>
                    idx === i
                      ? {
                          iter: step.iter,
                          energy: step.energy,
                          stepMs: step.step_ms,
                          cosCandIntent: step.cos_cand_intent,
                          cosCandInput: step.cos_cand_input,
                          critiqueNorm: step.critique_norm,
                          status: step.status,
                        }
                      : it
                  ),
                }));

                log(
                  "DSL",
                  `Pass ${step.iter}/${dsl.max_steps} · E=${step.energy.toFixed(4)} · cos(z,M)=${step.cos_cand_intent.toFixed(3)} · ${step.status} (${step.step_ms.toFixed(2)} ms)`,
                  `รอบที่ ${step.iter}/${dsl.max_steps} · พลังงาน E=${step.energy.toFixed(4)} · cos(z,M)=${step.cos_cand_intent.toFixed(3)} · ${step.status} (${step.step_ms.toFixed(2)} ms)`,
                  step.status === "CONVERGED" ? "ok" : "sys"
                );
                await sleep(85);
              }
            } else if (ev === "broca_start") {
              const incomingModel = String(payload.target_model || "").trim();
              if (
                incomingModel &&
                !state.brocaTargetModel.toLowerCase().startsWith(incomingModel.toLowerCase())
              ) {
                lastBrocaModel = incomingModel;
              }
              lastBrocaReady = Boolean(payload.model_ready);
              patch({ phase: "BROCA" });
              if (lastDslVec) {
                updateStreamPacket(
                  "bus-core-broca",
                  {
                    active: true,
                    hasData: true,
                    dims384: normalizeDims384(lastDslVec.dims384),
                    topK: lastDslVec.top_k,
                    activeDims: lastDslVec.active_dims,
                    norm: lastDslVec.l2_norm,
                    latencyMs: 0,
                    metrics: {
                      target_model: lastBrocaModel,
                      model_ready: lastBrocaReady ? "ONLINE" : "OFFLINE",
                      final_energy: lastFinalEnergy,
                      prompt_chars: Number(payload.prompt_chars ?? text.length),
                    },
                    rawPayload: {
                      broca_start: payload,
                      converged_vector_top_k: lastDslVec.top_k,
                    },
                  },
                  true
                );
              }
            } else if (ev === "token") {
              const delta = String(payload.delta ?? "");
              const tokCount = Number(payload.token_count ?? 0);
              const elapsedMs = Number(payload.elapsed_ms ?? 0);
              capturedReply += delta;

              // Batch/throttle token React state updates every 60ms to prevent main thread stutter
              const existing = tokenBufRef.current;
              if (existing && existing.turnId === turnId) {
                existing.delta += delta;
                existing.tokCount = tokCount || existing.tokCount + 1;
                existing.elapsedMs = elapsedMs;
              } else {
                tokenBufRef.current = { turnId, delta, tokCount: tokCount || 1, elapsedMs };
              }
              if (tokenFlushTimerRef.current === null) {
                tokenFlushTimerRef.current = window.setTimeout(() => {
                  tokenFlushTimerRef.current = null;
                  const pending = tokenBufRef.current;
                  tokenBufRef.current = null;
                  if (!pending || !alive()) return;
                  setState((s) => ({
                    ...s,
                    streamText: s.streamText + pending.delta,
                    brocaTokenCount: pending.tokCount || s.brocaTokenCount + 1,
                    chatHistory: s.chatHistory.map((item) =>
                      item.id === pending.turnId
                        ? { ...item, reply: item.reply + pending.delta }
                        : item
                    ),
                    streamPackets: {
                      ...s.streamPackets,
                      "bus-core-broca": {
                        ...s.streamPackets["bus-core-broca"],
                        latencyMs: pending.elapsedMs,
                        metrics: {
                          ...s.streamPackets["bus-core-broca"].metrics,
                          tokens_streamed: pending.tokCount,
                        },
                      },
                    },
                  }));
                }, 60);
              }
            } else if (ev === "broca_error") {
              if (tokenFlushTimerRef.current !== null) {
                window.clearTimeout(tokenFlushTimerRef.current);
                tokenFlushTimerRef.current = null;
              }
              tokenBufRef.current = null;
              const errMsg = String(payload.error || "BROCA-BRIDGE unavailable");
              capturedBrocaErr = errMsg;
              patch({ brocaError: errMsg });
              updateTurnRecord((rec) => ({ ...rec, brocaError: errMsg }));
              log(
                "BROCA",
                `BROCA-BRIDGE error: ${errMsg}`,
                `BROCA-BRIDGE ขัดข้อง: ${errMsg}`,
                "warn"
              );
            } else if (ev === "aic") {
              const aic = payload.aic as {
                cycle_count: number;
                expectation_norm: number;
                intent_weight: number;
                state_weight: number;
                intent_alignment_pct: number;
                state_alignment_pct: number;
                latency_ms: number;
              };
              const brocaVec = payload.broca_vector as VectorTelemetryPack;
              const aicVec = payload.aic_vector as VectorTelemetryPack;
              const brocaMs = Number(payload.broca_ms ?? 0);
              const aicMs = Number(payload.aic_ms ?? aic.latency_ms ?? 0);
              const brocaAlign = Number(payload.broca_intent_alignment_pct ?? 0);
              const tokCount = Number(payload.token_count ?? 0);
              const brocaOnline = Boolean(payload.broca_online);
              const sourceStr = String(payload.source ?? "broca-offline");

              capturedBroca = {
                targetModel: lastBrocaModel,
                modelReady: brocaOnline,
                tokenCount: tokCount,
                latencyMs: brocaMs,
                source: sourceStr,
                intentAlignmentPct: brocaAlign,
                error: capturedBrocaErr,
              };
              capturedAic = {
                cycleCount: aic.cycle_count,
                expectationNorm: aic.expectation_norm,
                intentWeight: aic.intent_weight,
                stateWeight: aic.state_weight,
                intentAlignmentPct: aic.intent_alignment_pct,
                stateAlignmentPct: aic.state_alignment_pct,
                latencyMs: aicMs,
              };

              patch((s) => ({
                phase: "AIC",
                nodeTelemetry: {
                  ...s.nodeTelemetry,
                  broca: {
                    targetModel: lastBrocaModel,
                    modelReady: brocaOnline,
                    tokenCount: tokCount,
                    latencyMs: brocaMs,
                    source: sourceStr,
                    intentAlignmentPct: brocaAlign,
                    error: s.brocaError,
                  },
                  aic: {
                    cycleCount: aic.cycle_count,
                    expectationNorm: aic.expectation_norm,
                    intentWeight: aic.intent_weight,
                    stateWeight: aic.state_weight,
                    intentAlignmentPct: aic.intent_alignment_pct,
                    stateAlignmentPct: aic.state_alignment_pct,
                    latencyMs: aicMs,
                  },
                },
              }));

              updateStreamPacket(
                "bus-broca-aic",
                {
                  active: true,
                  hasData: true,
                  dims384: normalizeDims384(brocaVec.dims384),
                  topK: brocaVec.top_k,
                  activeDims: brocaVec.active_dims,
                  norm: brocaVec.l2_norm,
                  latencyMs: brocaMs,
                  metrics: {
                    source: sourceStr,
                    tokens: tokCount,
                    broca_ms: brocaMs,
                    intent_alignment: `${brocaAlign.toFixed(1)}%`,
                  },
                  rawPayload: {
                    source: sourceStr,
                    broca_ms: brocaMs,
                    token_count: tokCount,
                    broca_intent_alignment_pct: brocaAlign,
                    vector_stats: {
                      l2_norm: brocaVec.l2_norm,
                      active_dims: brocaVec.active_dims,
                      top_k: brocaVec.top_k,
                    },
                  },
                },
                true
              );

              await sleep(120);
              if (!alive()) return;

              updateStreamPacket(
                "bus-aic-prg",
                {
                  active: true,
                  hasData: true,
                  dims384: normalizeDims384(aicVec.dims384),
                  topK: aicVec.top_k,
                  activeDims: aicVec.active_dims,
                  norm: aicVec.l2_norm,
                  latencyMs: aicMs,
                  metrics: {
                    cycle_count: aic.cycle_count,
                    intent_weight: aic.intent_weight,
                    state_weight: aic.state_weight,
                    intent_alignment: `${aic.intent_alignment_pct.toFixed(1)}%`,
                  },
                  rawPayload: {
                    aic_ms: aicMs,
                    aic,
                    vector_stats: {
                      l2_norm: aicVec.l2_norm,
                      active_dims: aicVec.active_dims,
                      top_k: aicVec.top_k,
                    },
                  },
                },
                false
              );

              log(
                "AIC",
                `IdleCycle #${aic.cycle_count} · Expectation e_(t+1) primed · IntentAlign=${aic.intent_alignment_pct.toFixed(1)}% (${aicMs.toFixed(2)} ms)`,
                `รอบ AIC #${aic.cycle_count} · สังเคราะห์เวกเตอร์ความคาดหวัง e_(t+1) สำเร็จ · สอดคล้อง ${aic.intent_alignment_pct.toFixed(1)}% (${aicMs.toFixed(2)} ms)`,
                "ok"
              );
              await sleep(160);
            } else if (ev === "done") {
              if (tokenFlushTimerRef.current !== null) {
                window.clearTimeout(tokenFlushTimerRef.current);
                tokenFlushTimerRef.current = null;
              }
              tokenBufRef.current = null;
              const totalMs = Math.round(Number(payload.total_latency_ms ?? 0));
              const sourceStr = String(payload.source ?? "rc1-pytorch");
              const finalText = String(payload.full_text ?? capturedReply);
              const confidence = round(clamp((1 - lastFinalEnergy) * (lastResonance / 100), 0.01, 0.99), 3);
              const surpriseDelta =
                prevTurnSurprise === null ? 0 : round(lastSurprise - prevTurnSurprise, 3);
              prevSurpriseRef.current = lastSurprise;

              const thoughtSnapshot: TurnThoughtSnapshot = {
                prg: capturedPrg,
                pim: capturedPim,
                dsl: capturedDsl,
                dslIterations: capturedDslIters,
                broca: capturedBroca,
                aic: capturedAic,
                surpriseDelta,
                activeDims: capturedActiveDims,
                totalLatencyMs: totalMs,
                source: sourceStr,
              };

              patch((s) => ({
                phase: "DONE",
                isRunning: false,
                converged: lastFinalEnergy < tuners.gateThreshold,
                latencyMs: totalMs,
                latencyHistory: [...s.latencyHistory, totalMs].slice(-30),
                surpriseHistory: [...s.surpriseHistory, round(lastSurprise, 3)].slice(-20),
                confidencePoints: [
                  ...s.confidencePoints,
                  [round(lastSurprise, 3), confidence] as [number, number],
                ].slice(-40),
                chatHistory: s.chatHistory.map((item) =>
                  item.id === turnId
                    ? {
                        ...item,
                        reply: finalText || item.reply,
                        brocaError: capturedBrocaErr,
                        thought: thoughtSnapshot,
                        isStreaming: false,
                      }
                    : item
                ),
              }));

              updateStreamPacket("bus-aic-prg", { active: false }, true);
              log(
                "RC-1",
                `Real cycle complete (${sourceStr}) · ${totalMs} ms · Confidence=${confidence.toFixed(3)}`,
                `ประมวลผลรอบจริงเสร็จสิ้น (${sourceStr}) · ${totalMs} ms · ความมั่นใจ=${confidence.toFixed(3)}`,
                "ok"
              );
              return;
            }
          }
        }

        // Stream closed cleanly without `done`
        patch({ isRunning: false, phase: "DONE" });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Stream error";
        connectionRef.current = "OFFLINE";
        patch((s) => ({
          isRunning: false,
          phase: "IDLE",
          connectionStatus: "OFFLINE",
          backendError: msg,
          chatHistory: s.chatHistory.map((item) =>
            item.id === turnId
              ? { ...item, isStreaming: false, brocaError: msg }
              : item
          ),
        }));
        log(
          "ERROR",
          `RC-1 stream interrupted (${msg}). Verify uvicorn rc1.api_server is running.`,
          `การเชื่อมต่อ RC-1 ขาดหาย (${msg}) — กรุณาตรวจสอบเซิร์ฟเวอร์ rc1.api_server`,
          "warn"
        );
      }
    },
    [log, patch, refreshConnection, state.brocaModelReady, state.brocaTargetModel, updateStreamPacket]
  );

  const runPreset = useCallback(
    (id: PresetId) => {
      const preset = CORTEX_PRESETS.find((p) => p.id === id);
      if (preset) void submitPrompt(preset.prompt);
    },
    [submitPrompt]
  );

  return {
    state,
    liveBridgeRef,
    submitPrompt,
    runPreset,
    updateTuners,
    selectNode,
    selectStream,
    resetMemory,
    clearHistory,
    startNewSession,
    refreshConnection,
  };
}

export type CortexEngine = ReturnType<typeof useCortexEngine>;
