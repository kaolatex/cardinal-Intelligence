"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import {
  DATASET_MODULES,
  DatasetModule,
  DatasetRow,
  DatasetStatsPayload,
  DatasetStatus,
  MAX_INPUT_TEXT_LENGTH,
  MAX_REASONING_TEXT_LENGTH,
  MAX_TARGET_OUTPUT_LENGTH,
  MODULE_TARGETS,
  TOTAL_DATASET_TARGET,
} from "@/lib/datasetTypes";

interface ModuleFormPreset {
  code: string;
  phaseTag: string;
  titleEn: string;
  titleTh: string;
  inputLabelEn: string;
  inputLabelTh: string;
  inputPlaceholderEn: string;
  inputPlaceholderTh: string;
  reasoningLabelEn: string;
  reasoningLabelTh: string;
  reasoningPlaceholderEn: string;
  reasoningPlaceholderTh: string;
  outputLabelEn: string;
  outputLabelTh: string;
  outputPlaceholderEn: string;
  outputPlaceholderTh: string;
}

const MODULE_PRESETS: Record<DatasetModule, ModuleFormPreset> = {
  "ToM-Sensor": {
    code: "L6 · ToM",
    phaseTag: "PHASE 03 · TARGET 200",
    titleEn: "Theory-of-Mind Empathy Sensor",
    titleTh: "เซนเซอร์อ่านใจและความรู้สึกแฝง (ToM)",
    inputLabelEn: "User Utterance / Situation",
    inputLabelTh: "คำพูดของผู้ใช้ / สถานการณ์",
    inputPlaceholderEn:
      'e.g. "Never mind, I can handle everything by myself anyway..." (late at night after a failed build)',
    inputPlaceholderTh:
      'เช่น "ไม่เป็นไรหรอก เดี๋ยวจัดการเองก็ได้ ชินแล้ว..." (พิมพ์ตอนดึกหลังจากแก้บั๊กติดกันหลายชั่วโมง)',
    reasoningLabelEn: "Hidden Emotion & Subtext (Reasoning)",
    reasoningLabelTh: "อารมณ์ที่ซ่อนอยู่ / บริบทเบื้องหลัง",
    reasoningPlaceholderEn:
      "Exhaustion masked as independence; high cognitive fatigue, needs quiet reassurance without condescension.",
    reasoningPlaceholderTh:
      "ความเหนื่อยล้าที่ซ่อนไว้ภายใต้ท่าทีเข้มแข็ง ต้องการกำลังใจที่สุภาพ นุ่มนวล ไม่เซ้าซี้หรือตัดสิน",
    outputLabelEn: "Target Empathy State / Response Guidance",
    outputLabelTh: "การรับรู้เป้าหมาย / แนวทางตอบสนองเชิงเข้าใจ",
    outputPlaceholderEn:
      "affect=warm_calm | empathy_load=0.86 | Acknowledge effort gently and offer to shoulder one concrete subtask.",
    outputPlaceholderTh:
      "affect=อบอุ่นสงบ | empathy=0.86 | รับรู้ความทุ่มเทอย่างจริงใจ และเสนอช่วยแบ่งเบาจุดที่ติดอยู่แบบเป็นธรรมชาติ",
  },
  "BROCA-BRIDGE": {
    code: "L6 · BROCA",
    phaseTag: "PHASE 03 · TARGET 150",
    titleEn: "Verbal Cortex & Persona Fluency",
    titleTh: "สมองส่วนภาษาและบุคลิกคำพูดราฟาเอล",
    inputLabelEn: "Core Latent Thought / Context",
    inputLabelTh: "แก่นความคิดจากสมองส่วนกลาง / บริบท",
    inputPlaceholderEn:
      "Intent: Explain why PIM-Core rejected an off-topic distraction while staying helpful and composed.",
    inputPlaceholderTh:
      "แก่นความคิด: อธิบายว่าทำไม PIM-Core จึงล็อกเป้าหมายเดิมไว้โดยไม่หลุดประเด็น ด้วยน้ำเสียงสุขุมเป็นมิตร",
    reasoningLabelEn: "Tone & Persona Calibration",
    reasoningLabelTh: "โทนเสียงและบุคลิกของราฟาเอล",
    reasoningPlaceholderEn:
      "Calm, lucid, concise, analytical yet warm — never robotic or overly verbose.",
    reasoningPlaceholderTh:
      "สุขุม คมชัด กระชับ มีเหตุผลแต่เป็นกันเอง ไม่แข็งทื่อแบบบอท",
    outputLabelEn: "Target Raphael Utterance (TH / EN)",
    outputLabelTh: "ประโยคคำตอบของราฟาเอลที่ต้องการ",
    outputPlaceholderEn:
      "I kept our primary architecture goal locked so we don't lose momentum—let's note that side idea down and finish this core module first.",
    outputPlaceholderTh:
      "ผมล็อกเป้าหมายหลักเรื่องสถาปัตยกรรมไว้ให้ก่อนเพื่อไม่ให้จังหวะงานสะดุดครับ เดี๋ยวเราจดไอเดียเสริมนี้เก็บไว้แล้วลุยแกนหลักให้จบกันก่อนนะครับ",
  },
  "DSL-Solver": {
    code: "L4 · DSL",
    phaseTag: "PHASE 02/03 · TARGET 300",
    titleEn: "Proposer ↔ Arbiter Dialectic Synthesis",
    titleTh: "การคานอำนาจคิดวิเคราะห์ Proposer ↔ Arbiter",
    inputLabelEn: "Complex Problem / Contradictory Prompt",
    inputLabelTh: "โจทย์ซับซ้อน / ข้อความที่มีความขัดแย้ง",
    inputPlaceholderEn:
      "Should RC-1 update its long-term goal immediately whenever the user expresses sudden frustration?",
    inputPlaceholderTh:
      "ถ้าระหว่างทำงานผู้ใช้บ่นว่าเหนื่อยและอยากเปลี่ยนเรื่องกะทันหัน RC-1 ควรเปลี่ยนเป้าหมายหลักใน PIM-Core ทันทีหรือไม่?",
    reasoningLabelEn: "Proposer Thesis ↔ Arbiter Critique",
    reasoningLabelTh: "ข้อเสนอ Proposer ↔ ข้อโต้แย้ง Arbiter",
    reasoningPlaceholderEn:
      "Proposer: Pivot immediately to comfort user. Arbiter: High surprise_entropy indicates transient fatigue, not true goal abandonment; preserve manifold M_t while adjusting affect.",
    reasoningPlaceholderTh:
      "Proposer: เปลี่ยนเป้าหมายตามทันทีเพื่อลดความตึงเครียด | Arbiter: ค่า surprise สูงเกิดจากความล้าชั่วคราว ไม่ใช่การยกเลิกเป้าหมายจริง ควรล็อก M_t ไว้แต่ปรับโทนการตอบให้อ่อนโยนลง",
    outputLabelEn: "Converged Synthesis (Logic Energy < 0.15)",
    outputLabelTh: "ข้อสรุปที่ตกผลึกแล้ว (Logic Energy < 0.15)",
    outputPlaceholderEn:
      "Retain primary intent manifold (alpha_t = 0.02) while shifting short-term response cadence to supportive pacing.",
    outputPlaceholderTh:
      "คงเป้าหมายหลักใน PIM-Core ไว้ (ลด alpha_t = 0.02) พร้อมสลับโหมดการตอบระยะสั้นให้ชวนพักจังหวะอย่างเข้าใจ",
  },
  "SAS-Engine": {
    code: "L7 · SAS",
    phaseTag: "PHASE 04 · TARGET 100",
    titleEn: "Subconscious Dreaming & Memory Consolidation",
    titleTh: "จิตใต้สำนึกและการหลับฝันเชื่อมโยงความจำ",
    inputLabelEn: "Episodic Memory Fragments",
    inputLabelTh: "ชิ้นส่วนความจำเหตุการณ์ที่สะสมไว้",
    inputPlaceholderEn:
      "[Mem A] User builds 60fps WebGL neural shaders. [Mem B] User studies Ebbinghaus forgetting curves for AI memory.",
    inputPlaceholderTh:
      "[ความจำ A] ผู้ใช้ชอบปั้นงาน 3D WebGL เส้นประสาทเรืองแสง [ความจำ B] ผู้ใช้กำลังวิจัยสมการลืมเลือน Ebbinghaus สำหรับความจำ AI",
    reasoningLabelEn: "Idle Dreaming Bridge & Salience",
    reasoningLabelTh: "การเชื่อมโยงยามหลับฝันและน้ำหนักความสำคัญ",
    reasoningPlaceholderEn:
      "High salience=0.91 | Bridge visual luminance decay directly to mathematical memory retention strength.",
    reasoningPlaceholderTh:
      "ความสำคัญสูง=0.91 | เชื่อมโยงความสว่างของเส้นใย 3D เข้ากับค่าความแข็งแรงของความจำตามสมการ Ebbinghaus",
    outputLabelEn: "Synthesized Dream Insight",
    outputLabelTh: "ไอเดีย/ความจำระยะยาวที่ตกผลึกใหม่",
    outputPlaceholderEn:
      "Visualize memory salience in /cortex by letting high-retention tracts glow silver while decaying memories fade into translucent silk.",
    outputPlaceholderTh:
      "นำค่าความทรงจำ Ebbinghaus มาแสดงผลจริงใน /cortex โดยให้เส้นใยความจำสำคัญสว่างคมชัด ส่วนความจำที่กำลังเลือนจางค่อยๆ กลายเป็นเส้นใยโปร่งแสง",
  },
};

interface ToastMessage {
  id: number;
  kind: "success" | "error";
  text: string;
}

const DEFAULT_STATS: DatasetStatsPayload = {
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

async function fetchJsonWithTimeout<T = Record<string, unknown>>(
  url: string,
  init: RequestInit = {},
  timeoutMs = 12000,
  externalSignal?: AbortSignal
): Promise<{ status: number; ok: boolean; data: T }> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
    });
    const parsed = (await res.json().catch(() => ({}))) as T;
    return { status: res.status, ok: res.ok, data: parsed };
  } finally {
    window.clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export default function KaolatexWorkspacePage() {
  const { locale, setLocale } = useLanguage();
  const isTh = locale === "th";

  // Auth states
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [pinConfigured, setPinConfigured] = useState(true);
  const [pinInput, setPinInput] = useState("");
  const [pinLoading, setPinLoading] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  // Dataset dashboard states
  const [selectedModule, setSelectedModule] =
    useState<DatasetModule>("ToM-Sensor");
  const [inputText, setInputText] = useState("");
  const [reasoningOrTone, setReasoningOrTone] = useState("");
  const [targetOutput, setTargetOutput] = useState("");
  const [initialStatus, setInitialStatus] = useState<DatasetStatus>("RAW");
  const [submitting, setSubmitting] = useState(false);

  // Data list & filters
  const [items, setItems] = useState<DatasetRow[]>([]);
  const [stats, setStats] = useState<DatasetStatsPayload>(DEFAULT_STATS);
  const [supabaseWarning, setSupabaseWarning] = useState<string | null>(null);
  const [listFilter, setListFilter] = useState<"ALL" | DatasetModule>("ALL");
  const [exportScope, setExportScope] = useState<"ALL" | DatasetModule>("ALL");
  const [exportVerifiedOnly, setExportVerifiedOnly] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [pendingRowMap, setPendingRowMap] = useState<Record<string, boolean>>(
    {}
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Synchronous concurrency locks & cleanup trackers
  const unlockLockRef = useRef(false);
  const submitLockRef = useRef(false);
  const exportLockRef = useRef(false);
  const pendingRowsSetRef = useRef<Set<string>>(new Set());
  const loadAbortRef = useRef<AbortController | null>(null);
  const toastTimersRef = useRef<number[]>([]);
  const blobUrlTimersRef = useRef<Array<{ timer: number; url: string }>>([]);

  useEffect(() => {
    return () => {
      loadAbortRef.current?.abort();
      toastTimersRef.current.forEach((id) => window.clearTimeout(id));
      toastTimersRef.current = [];
      blobUrlTimersRef.current.forEach(({ timer, url }) => {
        window.clearTimeout(timer);
        URL.revokeObjectURL(url);
      });
      blobUrlTimersRef.current = [];
    };
  }, []);

  const pushToast = useCallback((kind: "success" | "error", text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-4), { id, kind, text }]);
    const timerId = window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
      toastTimersRef.current = toastTimersRef.current.filter(
        (tid) => tid !== timerId
      );
    }, 3600);
    toastTimersRef.current.push(timerId);
  }, []);

  const markRowPending = useCallback((id: string, busy: boolean) => {
    if (busy) {
      pendingRowsSetRef.current.add(id);
      setPendingRowMap((prev) => ({ ...prev, [id]: true }));
    } else {
      pendingRowsSetRef.current.delete(id);
      setPendingRowMap((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  }, []);

  const loadWorkspaceData = useCallback(
    async (filterMod: "ALL" | DatasetModule = listFilter) => {
      loadAbortRef.current?.abort();
      const abortCtrl = new AbortController();
      loadAbortRef.current = abortCtrl;

      setLoadingData(true);
      try {
        const qs =
          filterMod === "ALL"
            ? "?limit=60"
            : `?module=${encodeURIComponent(filterMod)}&limit=60`;
        const { status, ok, data } = await fetchJsonWithTimeout<{
          items?: DatasetRow[];
          stats?: DatasetStatsPayload;
          warning?: string;
          error?: string;
        }>(
          `/api/workspace/datasets${qs}`,
          { cache: "no-store" },
          12000,
          abortCtrl.signal
        );

        if (abortCtrl.signal.aborted) return;

        if (status === 401) {
          setAuthenticated(false);
          setItems([]);
          return;
        }
        if (!ok) {
          pushToast("error", data.error ?? "Failed to fetch datasets");
          return;
        }
        setItems(data.items ?? []);
        if (data.stats) setStats(data.stats);
        setSupabaseWarning(data.warning ?? null);
      } catch {
        if (abortCtrl.signal.aborted) return;
        pushToast(
          "error",
          isTh ? "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ" : "Network error loading datasets"
        );
      } finally {
        if (!abortCtrl.signal.aborted) {
          setLoadingData(false);
        }
      }
    },
    [isTh, listFilter, pushToast]
  );

  // Initial server session check
  useEffect(() => {
    const abortCtrl = new AbortController();
    (async () => {
      try {
        const { ok, data } = await fetchJsonWithTimeout<{
          authenticated?: boolean;
          configured?: boolean;
        }>(
          "/api/workspace/auth",
          { cache: "no-store" },
          8000,
          abortCtrl.signal
        );
        if (abortCtrl.signal.aborted) return;
        if (ok) {
          setPinConfigured(Boolean(data.configured));
          if (data.authenticated) {
            setAuthenticated(true);
          }
        }
      } catch {
        // stay locked on error
      } finally {
        if (!abortCtrl.signal.aborted) setCheckingAuth(false);
      }
    })();
    return () => {
      abortCtrl.abort();
    };
  }, []);

  useEffect(() => {
    if (authenticated) {
      loadWorkspaceData(listFilter);
    }
  }, [authenticated, listFilter, loadWorkspaceData]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPin = pinInput.trim();
    if (!cleanedPin || unlockLockRef.current) return;

    unlockLockRef.current = true;
    setPinLoading(true);
    setPinError(null);
    try {
      const { ok, data } = await fetchJsonWithTimeout<{ error?: string }>(
        "/api/workspace/auth",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin: cleanedPin }),
        },
        10000
      );
      if (!ok) {
        setPinError(
          data.error === "Invalid PIN"
            ? isTh
              ? "รหัส PIN ไม่ถูกต้อง"
              : "Invalid PIN code"
            : data.error ?? "Authentication failed"
        );
        setPinInput("");
        return;
      }
      setPinInput("");
      setAuthenticated(true);
    } catch {
      setPinError(
        isTh ? "เกิดข้อผิดพลาดในการตรวจสอบสิทธิ์" : "Connection error verifying PIN"
      );
    } finally {
      unlockLockRef.current = false;
      setPinLoading(false);
    }
  };

  const handleLockWorkspace = async () => {
    loadAbortRef.current?.abort();
    try {
      await fetchJsonWithTimeout(
        "/api/workspace/auth",
        { method: "DELETE" },
        6000
      );
    } catch {
      // Even if offline, clear local screen state immediately
    } finally {
      setAuthenticated(false);
      setItems([]);
    }
  };

  const handleSubmitDataset = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedIn = inputText.trim();
    const trimmedReason = reasoningOrTone.trim();
    const trimmedOut = targetOutput.trim();

    if (!trimmedIn || !trimmedOut || submitLockRef.current) return;

    if (
      trimmedIn.length > MAX_INPUT_TEXT_LENGTH ||
      trimmedOut.length > MAX_TARGET_OUTPUT_LENGTH ||
      trimmedReason.length > MAX_REASONING_TEXT_LENGTH
    ) {
      pushToast(
        "error",
        isTh
          ? `ความยาวข้อความเกินกำหนดสูงสุด (${MAX_INPUT_TEXT_LENGTH.toLocaleString("en-US")} ตัวอักษร)`
          : `Text exceeds max length (${MAX_INPUT_TEXT_LENGTH.toLocaleString("en-US")} chars)`
      );
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const { status, ok, data } = await fetchJsonWithTimeout<{
        item?: DatasetRow;
        stats?: DatasetStatsPayload;
        error?: string;
      }>(
        "/api/workspace/datasets",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            module: selectedModule,
            input_text: trimmedIn,
            reasoning_or_tone: trimmedReason || null,
            target_output: trimmedOut,
            status: initialStatus,
          }),
        },
        15000
      );

      if (status === 401) {
        setAuthenticated(false);
        setItems([]);
        return;
      }

      if (!ok || !data.item) {
        pushToast("error", data.error ?? "Failed to save dataset entry");
        return;
      }

      const createdItem = data.item;
      setInputText("");
      setReasoningOrTone("");
      setTargetOutput("");
      if (data.stats) setStats(data.stats);
      if (listFilter === "ALL" || listFilter === selectedModule) {
        setItems((prev) => [createdItem, ...prev]);
      }
      pushToast(
        "success",
        isTh
          ? `บันทึกข้อมูลเข้า ${selectedModule} เรียบร้อยแล้ว`
          : `Saved sample to ${selectedModule}`
      );
    } catch {
      pushToast(
        "error",
        isTh ? "บันทึกข้อมูลไม่สำเร็จ (หมดเวลาเชื่อมต่อ)" : "Network timeout saving dataset"
      );
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (row: DatasetRow) => {
    if (pendingRowsSetRef.current.has(row.id)) return;
    markRowPending(row.id, true);

    const nextStatus: DatasetStatus =
      row.status === "RAW" ? "VERIFIED" : "RAW";
    try {
      const { status, ok, data } = await fetchJsonWithTimeout<{
        item?: DatasetRow;
        error?: string;
      }>(
        "/api/workspace/datasets",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: row.id, status: nextStatus }),
        },
        10000
      );

      if (status === 401) {
        setAuthenticated(false);
        setItems([]);
        return;
      }

      if (!ok || !data.item) {
        pushToast("error", data.error ?? "Failed to update status");
        return;
      }
      const updated = data.item;
      setItems((prev) => prev.map((it) => (it.id === row.id ? updated : it)));
      pushToast(
        "success",
        isTh
          ? `เปลี่ยนสถานะเป็น ${nextStatus} แล้ว`
          : `Marked entry as ${nextStatus}`
      );
    } catch {
      pushToast("error", "Network error updating status");
    } finally {
      markRowPending(row.id, false);
    }
  };

  const handleDeleteRow = async (id: string) => {
    if (pendingRowsSetRef.current.has(id)) return;
    markRowPending(id, true);

    try {
      const { status, ok, data } = await fetchJsonWithTimeout<{
        ok?: boolean;
        stats?: DatasetStatsPayload;
        error?: string;
      }>(
        `/api/workspace/datasets?id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
        10000
      );

      if (status === 401) {
        setAuthenticated(false);
        setItems([]);
        return;
      }

      if (!ok) {
        pushToast("error", data.error ?? "Failed to delete entry");
        return;
      }
      setItems((prev) => prev.filter((it) => it.id !== id));
      if (data.stats) setStats(data.stats);
      pushToast(
        "success",
        isTh ? "ลบรายการข้อมูลแล้ว" : "Deleted dataset entry"
      );
    } catch {
      pushToast("error", "Network error deleting entry");
    } finally {
      markRowPending(id, false);
    }
  };

  const handleExportJsonl = async () => {
    if (exportLockRef.current) return;
    exportLockRef.current = true;
    setExporting(true);
    try {
      const params = new URLSearchParams({ export: "1" });
      if (exportScope !== "ALL") params.set("module", exportScope);
      if (exportVerifiedOnly) params.set("status", "VERIFIED");

      const { status, ok, data } = await fetchJsonWithTimeout<{
        items?: DatasetRow[];
        error?: string;
      }>(
        `/api/workspace/datasets?${params.toString()}`,
        { cache: "no-store" },
        25000
      );

      if (status === 401) {
        setAuthenticated(false);
        setItems([]);
        return;
      }

      if (!ok) {
        pushToast("error", data.error ?? "Export failed");
        return;
      }
      const rows: DatasetRow[] = data.items ?? [];
      if (rows.length === 0) {
        pushToast(
          "error",
          isTh ? "ยังไม่มีข้อมูลสำหรับ Export" : "No dataset records to export"
        );
        return;
      }

      const jsonlContent = rows
        .map((r) =>
          JSON.stringify({
            id: r.id,
            module: r.module,
            input_text: r.input_text,
            reasoning_or_tone: r.reasoning_or_tone ?? "",
            target_output: r.target_output,
            status: r.status,
            created_at: r.created_at,
          })
        )
        .join("\n");

      const blob = new Blob([jsonlContent + "\n"], {
        type: "application/x-jsonlines;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const slug =
        exportScope === "ALL"
          ? "all_modules"
          : exportScope.toLowerCase().replace(/[^a-z0-9]+/g, "_");
      const statusSuffix = exportVerifiedOnly ? "_verified" : "";
      const dateTag = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `cardinal_rc1_${slug}${statusSuffix}_${dateTag}.jsonl`;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      // Defer URL revocation by 2000ms so iPadOS Safari WebKit finishes reading the Blob stream!
      const revokeTimer = window.setTimeout(() => {
        URL.revokeObjectURL(url);
        blobUrlTimersRef.current = blobUrlTimersRef.current.filter(
          (entry) => entry.timer !== revokeTimer
        );
      }, 2000);
      blobUrlTimersRef.current.push({ timer: revokeTimer, url });

      pushToast(
        "success",
        isTh
          ? `ดาวน์โหลด ${rows.length.toLocaleString("en-US")} รายการ (.jsonl) สำเร็จ`
          : `Exported ${rows.length.toLocaleString("en-US")} records (.jsonl)`
      );
    } catch {
      pushToast("error", "Export failed or timed out");
    } finally {
      exportLockRef.current = false;
      setExporting(false);
    }
  };

  const activePreset = MODULE_PRESETS[selectedModule];
  const overallPct = useMemo(
    () =>
      Math.min(
        100,
        Math.round((stats.totalCount / Math.max(1, stats.totalTarget)) * 1000) /
          10
      ),
    [stats.totalCount, stats.totalTarget]
  );

  return (
    <div className="min-h-screen bg-[#050505] text-[#F5F5F5]">
      {/* Top Monochrome Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-[#1F1F1F] bg-[#050505]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              href="/"
              className="inline-flex min-h-[38px] items-center gap-2 border border-[#1F1F1F] bg-[#0A0A0C] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.15em] text-[#D4D4D8] transition-colors hover:border-white/60 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{isTh ? "หน้าแรก" : "Home"}</span>
            </Link>

            <div className="flex items-center gap-2.5">
              <Database className="h-4 w-4 text-white" />
              <div>
                <h1 className="font-mono text-xs font-semibold tracking-[0.16em] text-white sm:text-sm">
                  {isTh ? "ห้องทำงานของ kaolatex" : "kaolatex's Workspace"}
                </h1>
                <p className="hidden font-mono text-[10px] text-[#71717A] sm:block">
                  RC-1 DATASET FEEDER &amp; CORPUS CURATION
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/cortex"
              className="hidden min-h-[38px] items-center gap-1.5 border border-[#1F1F1F] bg-[#0A0A0C] px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#A1A1AA] transition-colors hover:border-white/60 hover:text-white sm:inline-flex"
            >
              <Cpu className="h-3.5 w-3.5" />
              <span>/cortex</span>
            </Link>

            {/* EN / TH Language Switcher */}
            <div
              className="flex items-center border border-[#1F1F1F] bg-[#0A0A0C] p-0.5 font-mono text-[10.5px]"
              role="group"
              aria-label="Language Switcher"
            >
              <button
                type="button"
                onClick={() => setLocale("en")}
                className={`min-h-[32px] px-2.5 py-1 transition-colors cursor-pointer ${
                  locale === "en"
                    ? "bg-white text-[#050505] font-semibold"
                    : "text-[#8A8A8A] hover:text-white"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLocale("th")}
                className={`min-h-[32px] px-2.5 py-1 transition-colors cursor-pointer ${
                  locale === "th"
                    ? "bg-white text-[#050505] font-semibold"
                    : "text-[#8A8A8A] hover:text-white"
                }`}
              >
                TH
              </button>
            </div>

            {authenticated && (
              <button
                type="button"
                onClick={handleLockWorkspace}
                title={isTh ? "ล็อกห้องทำงาน" : "Lock Workspace"}
                className="inline-flex min-h-[38px] items-center gap-1.5 border border-[#1F1F1F] bg-[#0A0A0C] px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#A1A1AA] transition-colors hover:border-white/60 hover:text-white cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden md:inline">
                  {isTh ? "ล็อก" : "Lock"}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Floating Toast Stack */}
      <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2.5 border px-4 py-3 font-mono text-xs shadow-2xl backdrop-blur-md ${
              t.kind === "success"
                ? "border-white/70 bg-black/92 text-white"
                : "border-[#52525B] bg-[#121215]/95 text-[#E4E4E7]"
            }`}
          >
            {t.kind === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-white" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-[#A1A1AA]" />
            )}
            <span>{t.text}</span>
          </div>
        ))}
      </div>

      {/* BODY: Checking / PIN Gate / Authenticated Workspace */}
      {checkingAuth ? (
        <div className="flex min-h-[calc(100vh-64px)] items-center justify-center px-4">
          <div className="font-mono text-xs uppercase tracking-[0.2em] text-[#71717A]">
            {isTh ? "กำลังตรวจสอบเซสชัน..." : "VERIFYING SESSION..."}
          </div>
        </div>
      ) : !authenticated ? (
        /* SERVER-VERIFIED MONOCHROME PIN LOCK GATE */
        <main className="flex min-h-[calc(100vh-64px)] items-center justify-center px-4 py-12">
          <div className="relative w-full max-w-md border border-[#1F1F1F] bg-[#08080A] p-7 sm:p-9">
            <span className="pointer-events-none absolute -left-[1px] -top-[1px] h-2.5 w-2.5 border-l border-t border-white" />
            <span className="pointer-events-none absolute -right-[1px] -top-[1px] h-2.5 w-2.5 border-r border-t border-white" />
            <span className="pointer-events-none absolute -bottom-[1px] -left-[1px] h-2.5 w-2.5 border-b border-l border-white" />
            <span className="pointer-events-none absolute -bottom-[1px] -right-[1px] h-2.5 w-2.5 border-b border-r border-white" />

            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center border border-white/25 bg-[#050505]">
                <Lock className="h-4 w-4 text-white" />
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#71717A]">
                  RESTRICTED ACCESS
                </div>
                <h2 className="mt-0.5 text-lg font-medium text-white">
                  {isTh ? "ห้องทำงานของ kaolatex" : "kaolatex's Workspace"}
                </h2>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#8A8A8A]">
              {isTh
                ? "กรุณากรอกรหัส PIN เพื่อเข้าสู่ระบบจัดการและป้อนข้อมูลฝึกสอนสมองราฟาเอล (ตรวจสอบสิทธิ์ฝั่ง Server ด้วย HttpOnly Cookie)"
                : "Enter your workspace PIN to unlock the RC-1 dataset feeder and curation console (verified server-side via HttpOnly session cookie)."}
            </p>

            {!pinConfigured && (
              <div className="mt-4 border border-dashed border-white/25 bg-[#050505] p-3 font-mono text-[11px] leading-relaxed text-[#D4D4D8]">
                {isTh
                  ? "ยังไม่ได้ตั้งค่ารหัสผ่าน WORKSPACE_PIN บนเซิร์ฟเวอร์"
                  : "Workspace PIN is not configured on the server yet."}
              </div>
            )}

            <form onSubmit={handleUnlock} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="workspace-pin"
                  className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#8A8A8A]"
                >
                  {isTh ? "รหัสผ่าน WORKSPACE PIN" : "WORKSPACE PIN"}
                </label>
                <input
                  id="workspace-pin"
                  type="password"
                  autoComplete="current-password"
                  maxLength={64}
                  autoFocus
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="••••••••"
                  className="mt-2 min-h-[46px] w-full border border-[#26262A] bg-[#050505] px-4 py-2.5 font-mono text-base tracking-[0.28em] text-white placeholder-[#3F3F46] outline-none transition-colors focus:border-white"
                />
              </div>

              {pinError && (
                <div className="border border-white/25 bg-white/5 px-3 py-2 font-mono text-xs text-white">
                  {pinError}
                </div>
              )}

              <button
                type="submit"
                disabled={pinLoading || !pinInput.trim()}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 border border-white bg-white px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.18em] text-[#050505] transition-colors hover:bg-[#E4E4E7] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <span>
                  {pinLoading
                    ? isTh
                      ? "กำลังตรวจสอบ..."
                      : "VERIFYING..."
                    : isTh
                    ? "ปลดล็อกห้องทำงาน"
                    : "UNLOCK WORKSPACE"}
                </span>
              </button>
            </form>
          </div>
        </main>
      ) : (
        /* AUTHENTICATED DATASET FEEDER DASHBOARD (iPad + Desktop Responsive) */
        <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
          {supabaseWarning && (
            <div className="border border-dashed border-white/30 bg-[#09090B] p-4 font-mono text-xs leading-relaxed text-[#D4D4D8]">
              <strong className="text-white">DATABASE NOTICE: </strong>
              {supabaseWarning}
            </div>
          )}

          {/* 1. DATASET PROGRESS SECTION */}
          <section
            aria-label="Dataset Progress"
            className="border border-[#1F1F1F] bg-[#08080A] p-5 sm:p-6"
          >
            <div className="flex flex-col gap-3 border-b border-[#1A1A1E] pb-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#71717A]">
                  01 / TRAINING CORPUS READINESS
                </div>
                <h2 className="mt-1 text-lg font-medium text-white sm:text-xl">
                  {isTh
                    ? "ความคืบหน้าจำนวนข้อมูลแยกตามโมดูลสมอง"
                    : "Module Dataset Progress vs Targets"}
                </h2>
              </div>

              <div className="flex items-center gap-3 font-mono text-xs">
                <span className="text-[#8A8A8A]">
                  {isTh ? "รวมทั้งหมด:" : "TOTAL CORPUS:"}
                </span>
                <span className="text-base font-semibold text-white tabular-nums">
                  {stats.totalCount.toLocaleString("en-US")} /{" "}
                  {stats.totalTarget.toLocaleString("en-US")}
                </span>
                <span className="border border-white/25 bg-white/5 px-2 py-0.5 text-[10px] text-white tabular-nums">
                  {overallPct}%
                </span>
              </div>
            </div>

            {/* 4 Module Progress Cards */}
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {DATASET_MODULES.map((mod) => {
                const count = stats.counts[mod] ?? 0;
                const target = MODULE_TARGETS[mod];
                const pct = Math.min(100, Math.round((count / target) * 100));
                const isSelected = selectedModule === mod;

                return (
                  <button
                    key={mod}
                    type="button"
                    onClick={() => setSelectedModule(mod)}
                    className={`flex flex-col justify-between border p-4 text-left transition-all cursor-pointer ${
                      isSelected
                        ? "border-white bg-[#0E0E12]"
                        : "border-[#1F1F1F] bg-[#050507] hover:border-[#3F3F46]"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between font-mono text-[10px] text-[#71717A]">
                        <span>{MODULE_PRESETS[mod].code}</span>
                        <span className="text-[#D4D4D8] tabular-nums">
                          {pct}%
                        </span>
                      </div>
                      <div className="mt-1.5 font-mono text-sm font-semibold text-white">
                        {mod}
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="flex items-baseline justify-between font-mono text-xs">
                        <span className="text-lg font-light text-white tabular-nums">
                          {count}
                        </span>
                        <span className="text-[#71717A] tabular-nums">
                          / {target} {isTh ? "ตัวอย่าง" : "samples"}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full bg-[#18181B]">
                        <div
                          className="h-full bg-white transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. DATASET FEEDER FORM */}
          <section
            aria-label="Dataset Feeder Form"
            className="border border-[#1F1F1F] bg-[#08080A] p-5 sm:p-6"
          >
            <div className="flex flex-col gap-3 border-b border-[#1A1A1E] pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#71717A]">
                  02 / DATASET FEEDER
                </div>
                <h2 className="mt-1 text-lg font-medium text-white sm:text-xl">
                  {isTh ? activePreset.titleTh : activePreset.titleEn}
                </h2>
              </div>
              <span className="self-start border border-white/20 bg-[#050505] px-2.5 py-1 font-mono text-[10px] tracking-[0.15em] text-[#A1A1AA] sm:self-auto">
                {activePreset.phaseTag}
              </span>
            </div>

            {/* Tactile Module Selector Tabs (iPad Friendly) */}
            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {DATASET_MODULES.map((mod) => {
                const active = selectedModule === mod;
                return (
                  <button
                    key={`tab-${mod}`}
                    type="button"
                    onClick={() => setSelectedModule(mod)}
                    className={`min-h-[44px] border px-3 py-2 font-mono text-xs tracking-[0.08em] transition-colors cursor-pointer ${
                      active
                        ? "border-white bg-white text-[#050505] font-semibold"
                        : "border-[#1F1F1F] bg-[#050507] text-[#A1A1AA] hover:border-white/50 hover:text-white"
                    }`}
                  >
                    {mod}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmitDataset} className="mt-6 space-y-5">
              {/* Input / Situation */}
              <div>
                <label className="block font-mono text-[11px] uppercase tracking-[0.16em] text-[#D4D4D8]">
                  {isTh ? activePreset.inputLabelTh : activePreset.inputLabelEn}{" "}
                  <span className="text-white">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={MAX_INPUT_TEXT_LENGTH}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={
                    isTh
                      ? activePreset.inputPlaceholderTh
                      : activePreset.inputPlaceholderEn
                  }
                  className="mt-2 w-full border border-[#242429] bg-[#050505] p-3.5 text-sm leading-relaxed text-white placeholder-[#52525B] outline-none transition-colors focus:border-white"
                />
              </div>

              {/* Reasoning / Hidden Emotion / Tone */}
              <div>
                <label className="block font-mono text-[11px] uppercase tracking-[0.16em] text-[#A1A1AA]">
                  {isTh
                    ? activePreset.reasoningLabelTh
                    : activePreset.reasoningLabelEn}
                </label>
                <textarea
                  rows={2}
                  maxLength={MAX_REASONING_TEXT_LENGTH}
                  value={reasoningOrTone}
                  onChange={(e) => setReasoningOrTone(e.target.value)}
                  placeholder={
                    isTh
                      ? activePreset.reasoningPlaceholderTh
                      : activePreset.reasoningPlaceholderEn
                  }
                  className="mt-2 w-full border border-[#242429] bg-[#050505] p-3.5 text-sm leading-relaxed text-white placeholder-[#52525B] outline-none transition-colors focus:border-white"
                />
              </div>

              {/* Target Output */}
              <div>
                <label className="block font-mono text-[11px] uppercase tracking-[0.16em] text-[#D4D4D8]">
                  {isTh
                    ? activePreset.outputLabelTh
                    : activePreset.outputLabelEn}{" "}
                  <span className="text-white">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={MAX_TARGET_OUTPUT_LENGTH}
                  value={targetOutput}
                  onChange={(e) => setTargetOutput(e.target.value)}
                  placeholder={
                    isTh
                      ? activePreset.outputPlaceholderTh
                      : activePreset.outputPlaceholderEn
                  }
                  className="mt-2 w-full border border-[#242429] bg-[#050505] p-3.5 text-sm leading-relaxed text-white placeholder-[#52525B] outline-none transition-colors focus:border-white"
                />
              </div>

              {/* Status Toggle & Submit Row */}
              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#71717A]">
                    {isTh ? "สถานะเริ่มต้น:" : "INITIAL STATUS:"}
                  </span>
                  {(["RAW", "VERIFIED"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setInitialStatus(st)}
                      className={`min-h-[38px] border px-3 py-1 font-mono text-[11px] tracking-[0.12em] transition-colors cursor-pointer ${
                        initialStatus === st
                          ? "border-white bg-white/15 text-white font-semibold"
                          : "border-[#1F1F1F] bg-[#050505] text-[#71717A] hover:text-white"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={
                    submitting || !inputText.trim() || !targetOutput.trim()
                  }
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 border border-white bg-white px-6 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#050505] transition-colors hover:bg-[#E4E4E7] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>
                    {submitting
                      ? isTh
                        ? "กำลังบันทึก..."
                        : "SAVING..."
                      : isTh
                      ? `บันทึกเข้า ${selectedModule}`
                      : `COMMIT TO ${selectedModule}`}
                  </span>
                </button>
              </div>
            </form>
          </section>

          {/* 3. RECENT DATA & EXPORT .JSONL */}
          <section
            aria-label="Recent Dataset Entries and JSONL Export"
            className="border border-[#1F1F1F] bg-[#08080A] p-5 sm:p-6"
          >
            <div className="flex flex-col gap-4 border-b border-[#1A1A1E] pb-5 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#71717A]">
                  03 / RECENT CORPUS &amp; JSONL EXPORT
                </div>
                <h2 className="mt-1 text-lg font-medium text-white sm:text-xl">
                  {isTh
                    ? "รายการข้อมูลล่าสุดและส่งออกไฟล์เทรน (.jsonl)"
                    : "Recent Samples & Training Export (.jsonl)"}
                </h2>
              </div>

              {/* Export .jsonl Controls */}
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Export Module Scope"
                  value={exportScope}
                  onChange={(e) =>
                    setExportScope(e.target.value as "ALL" | DatasetModule)
                  }
                  className="min-h-[42px] border border-[#26262B] bg-[#050505] px-3 py-2 font-mono text-xs text-white outline-none focus:border-white"
                >
                  <option value="ALL">
                    {isTh ? "ทุกโมดูล (All Modules)" : "All Modules"}
                  </option>
                  {DATASET_MODULES.map((m) => (
                    <option key={`exp-${m}`} value={m}>
                      {m}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setExportVerifiedOnly((v) => !v)}
                  className={`min-h-[42px] border px-3 py-2 font-mono text-[11px] tracking-[0.1em] transition-colors cursor-pointer ${
                    exportVerifiedOnly
                      ? "border-white bg-white/15 text-white font-semibold"
                      : "border-[#26262B] bg-[#050505] text-[#8A8A8A] hover:text-white"
                  }`}
                >
                  {exportVerifiedOnly
                    ? isTh
                      ? "เฉพาะ VERIFIED"
                      : "VERIFIED ONLY"
                    : isTh
                    ? "รวม RAW+VERIFIED"
                    : "ALL STATUS"}
                </button>

                <button
                  type="button"
                  onClick={handleExportJsonl}
                  disabled={exporting}
                  className="inline-flex min-h-[42px] items-center gap-2 border border-white bg-white px-4 py-2 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#050505] transition-colors hover:bg-[#E4E4E7] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {exporting ? "EXPORTING..." : "EXPORT .JSONL"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => loadWorkspaceData(listFilter)}
                  disabled={loadingData}
                  title={isTh ? "รีเฟรชข้อมูล" : "Refresh"}
                  className="inline-flex min-h-[42px] items-center justify-center border border-[#1F1F1F] bg-[#050505] px-3 text-[#A1A1AA] transition-colors hover:border-white/50 hover:text-white disabled:opacity-40 cursor-pointer"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${
                      loadingData ? "animate-spin text-white" : ""
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {(["ALL", ...DATASET_MODULES] as const).map((f) => {
                const active = listFilter === f;
                return (
                  <button
                    key={`flt-${f}`}
                    type="button"
                    onClick={() => setListFilter(f)}
                    className={`min-h-[36px] border px-3 py-1 font-mono text-[11px] tracking-[0.1em] transition-colors cursor-pointer ${
                      active
                        ? "border-white bg-white text-[#050505] font-semibold"
                        : "border-[#1F1F1F] bg-[#050507] text-[#8A8A8A] hover:border-white/40 hover:text-white"
                    }`}
                  >
                    {f === "ALL" ? (isTh ? "ทั้งหมด (ALL)" : "ALL") : f}
                  </button>
                );
              })}
            </div>

            {/* Dataset Entries List */}
            <div className="mt-5 divide-y divide-[#18181C] border border-[#18181C] bg-[#050507]">
              {loadingData && items.length === 0 ? (
                <div className="p-8 text-center font-mono text-xs text-[#71717A]">
                  {isTh ? "กำลังโหลดข้อมูล..." : "LOADING DATASET ENTRIES..."}
                </div>
              ) : items.length === 0 ? (
                <div className="p-8 text-center font-mono text-xs text-[#71717A]">
                  {isTh
                    ? "ยังไม่มีข้อมูลในหมวดนี้ เริ่มป้อนตัวอย่างแรกจากฟอร์มด้านบนได้เลยครับ"
                    : "No dataset entries found yet. Submit your first training sample above."}
                </div>
              ) : (
                items.map((row) => {
                  const isVerified = row.status === "VERIFIED";
                  const isRowBusy = Boolean(pendingRowMap[row.id]);

                  return (
                    <article
                      key={row.id}
                      className={`flex flex-col gap-3.5 p-4 transition-colors hover:bg-[#09090C] sm:p-5 ${
                        isRowBusy ? "opacity-55" : ""
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="border border-white/25 bg-white/5 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-white">
                            {row.module}
                          </span>
                          <span className="font-mono text-[10.5px] text-[#66666D] tabular-nums">
                            {new Date(row.created_at).toLocaleString(
                              isTh ? "th-TH" : "en-US",
                              {
                                dateStyle: "medium",
                                timeStyle: "short",
                              }
                            )}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() => handleToggleStatus(row)}
                            title={
                              isTh
                                ? "คลิกเพื่อสลับสถานะ RAW / VERIFIED"
                                : "Click to toggle RAW / VERIFIED"
                            }
                            className={`inline-flex min-h-[34px] items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] transition-colors disabled:cursor-not-allowed cursor-pointer ${
                              isVerified
                                ? "border-white bg-white text-[#050505] font-semibold"
                                : "border-[#2E2E34] bg-transparent text-[#A1A1AA] hover:border-white hover:text-white"
                            }`}
                          >
                            {isVerified && <Check className="h-3 w-3" />}
                            <span>{row.status}</span>
                          </button>

                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() => handleDeleteRow(row.id)}
                            title={isTh ? "ลบรายการนี้" : "Delete entry"}
                            className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center border border-[#1F1F1F] bg-[#0A0A0C] text-[#71717A] transition-colors hover:border-white/60 hover:text-white disabled:cursor-not-allowed cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 text-xs leading-relaxed md:grid-cols-3">
                        <div className="border border-[#16161A] bg-[#070709] p-3">
                          <div className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#71717A]">
                            INPUT
                          </div>
                          <p className="mt-1 whitespace-pre-wrap break-words text-[#E4E4E7]">
                            {row.input_text}
                          </p>
                        </div>

                        <div className="border border-[#16161A] bg-[#070709] p-3">
                          <div className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#71717A]">
                            REASONING / TONE
                          </div>
                          <p className="mt-1 whitespace-pre-wrap break-words text-[#A1A1AA]">
                            {row.reasoning_or_tone || "—"}
                          </p>
                        </div>

                        <div className="border border-[#16161A] bg-[#070709] p-3">
                          <div className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#71717A]">
                            TARGET OUTPUT
                          </div>
                          <p className="mt-1 whitespace-pre-wrap break-words text-white">
                            {row.target_output}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        </main>
      )}
    </div>
  );
}
