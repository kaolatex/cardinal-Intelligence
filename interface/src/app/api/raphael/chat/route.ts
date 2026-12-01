import { NextRequest, NextResponse } from "next/server";
import {
  MAX_CHAT_HISTORY_ITEMS,
  MAX_CHAT_MESSAGE_LENGTH,
  RaphaelChatHistoryItem,
  RaphaelChatResponse,
  RaphaelChatTrace,
} from "@/lib/raphaelChatTypes";

export const dynamic = "force-dynamic";

const UPSTREAM_TIMEOUT_MS = 8000;

type NormalizedLang = "en" | "th";

/**
 * Prioritize the explicit UI `lang` ("TH" / "EN" / "th" / "en") over message text.
 * Only falls back to Thai script detection when `lang` is omitted or invalid.
 */
function normalizeLang(
  requested: unknown,
  fallbackMessage: string
): NormalizedLang {
  if (typeof requested === "string") {
    const clean = requested.trim().toLowerCase();
    if (clean === "th" || clean.startsWith("th-")) {
      return "th";
    }
    if (clean === "en" || clean.startsWith("en-")) {
      return "en";
    }
  }
  return /[\u0E00-\u0E7F]/.test(fallbackMessage) ? "th" : "en";
}

function sanitizeHistory(raw: unknown): RaphaelChatHistoryItem[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: RaphaelChatHistoryItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if (
      (role === "user" || role === "assistant") &&
      typeof content === "string" &&
      content.trim().length > 0
    ) {
      cleaned.push({
        role,
        content: content.trim().slice(0, MAX_CHAT_MESSAGE_LENGTH),
      });
    }
  }
  return cleaned.slice(-MAX_CHAT_HISTORY_ITEMS);
}

function resolveUpstreamEndpoint(): string | null {
  const raw = (
    process.env.RC1_API_URL ||
    process.env.NEXT_PUBLIC_RC1_API_URL ||
    ""
  ).trim();
  if (!raw) return null;
  if (!/^https?:\/\//i.test(raw)) return null;
  const trimmed = raw.replace(/\/+$/, "");
  return trimmed.endsWith("/chat") ? trimmed : `${trimmed}/chat`;
}

function buildSandboxResponse(
  message: string,
  lang: NormalizedLang,
  startedAt: number
): RaphaelChatResponse {
  const lower = message.toLowerCase();
  const resonance = Number((82 + ((message.length * 7) % 15) + 0.3).toFixed(1));
  const latencyMs = Math.max(12, Date.now() - startedAt);

  const isGreeting =
    /^(hi|hello|hey|yo|sup|สวัสดี|หวัดดี|ดีครับ|ดีค่ะ)/i.test(message.trim());
  const isStatusQuery =
    /(status|phase|model|rc-1|rc1|สถานะ|เฟส|โมเดล)/i.test(lower);

  let reply: string;
  let tone: string;
  let activeModule: string;

  if (lang === "th") {
    if (isGreeting) {
      reply =
        "สวัสดีครับ — ตอนนี้ RAPHAEL // LINK ทำงานในโหมด SANDBOX (ยังไม่ได้ต่อเซิร์ฟเวอร์ Python RC-1) พิมพ์ทดสอบการโต้ตอบหรือกระตุ้นคลื่นสมอง 3D ได้เลยครับ";
      tone = "calm-analytical";
      activeModule = "L6 · BROCA-SANDBOX";
    } else if (isStatusQuery) {
      reply =
        "สถานะปัจจุบัน: Frontend พร้อมรับท่อต่อ Phase 3 (POST /api/raphael/chat) แล้ว เมื่อเปิดเซิร์ฟเวอร์ FastAPI (rc1/server.py) และตั้งค่า RC1_API_URL ระบบจะสลับเป็น LIVE NERVE อัตโนมัติครับ";
      tone = "telemetry-report";
      activeModule = "L4 · DSL-SOLVER (SIM)";
    } else {
      const preview =
        message.length > 48 ? `${message.slice(0, 48)}…` : message;
      reply = `รับข้อความ "${preview}" แล้วครับ (โหมด SANDBOX · Resonance ${resonance}%) — เมื่อเชื่อมโมเดล Python Phase 3 เข้ามา ข้อความนี้จะถูกส่งผ่าน PRG → PIM → DSL → BROCA โดยตรงครับ`;
      tone = "measured-focus";
      activeModule = "L4 · DSL-SOLVER → L6 · BROCA";
    }
  } else {
    if (isGreeting) {
      reply =
        "Link established — currently running in SANDBOX mode (no live RC-1 Python server attached). You can test prompts and trigger 3D cortex pulses here.";
      tone = "calm-analytical";
      activeModule = "L6 · BROCA-SANDBOX";
    } else if (isStatusQuery) {
      reply =
        "Status: Interface bridge is ready for Phase 3 (POST /api/raphael/chat). Configure RC1_API_URL pointing to rc1/server.py to switch automatically to LIVE NERVE mode.";
      tone = "telemetry-report";
      activeModule = "L4 · DSL-SOLVER (SIM)";
    } else {
      const preview =
        message.length > 48 ? `${message.slice(0, 48)}…` : message;
      reply = `Received "${preview}" in SANDBOX mode (Resonance ${resonance}%). Once the Phase 3 Python FastAPI server is connected, this prompt will route directly through PRG → PIM → DSL → BROCA.`;
      tone = "measured-focus";
      activeModule = "L4 · DSL-SOLVER → L6 · BROCA";
    }
  }

  return {
    reply,
    mode: "SANDBOX",
    trace: {
      module: activeModule,
      tone,
      latencyMs,
      resonance,
    },
  };
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();

  let body: { message?: unknown; history?: unknown; lang?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body" },
      { status: 400 }
    );
  }

  const rawMessage = typeof body.message === "string" ? body.message.trim() : "";
  if (!rawMessage) {
    return NextResponse.json(
      { error: "Message must not be empty" },
      { status: 400 }
    );
  }

  if (rawMessage.length > MAX_CHAT_MESSAGE_LENGTH) {
    return NextResponse.json(
      {
        error: `Message exceeds maximum length of ${MAX_CHAT_MESSAGE_LENGTH} characters`,
      },
      { status: 400 }
    );
  }

  const lang = normalizeLang(body.lang, rawMessage);
  const history = sanitizeHistory(body.history);
  const upstreamUrl = resolveUpstreamEndpoint();

  if (upstreamUrl) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

    try {
      const upstreamRes = await fetch(upstreamUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          message: rawMessage,
          history,
          lang: lang.toUpperCase(),
        }),
        signal: controller.signal,
        cache: "no-store",
      });

      if (upstreamRes.ok) {
        const data = (await upstreamRes.json().catch(() => null)) as {
          reply?: unknown;
          trace?: {
            module?: unknown;
            tone?: unknown;
            latencyMs?: unknown;
            latency_ms?: unknown;
            resonance?: unknown;
            proposerNote?: unknown;
            proposer_note?: unknown;
            arbiterNote?: unknown;
            arbiter_note?: unknown;
          };
        } | null;

        if (data && typeof data.reply === "string" && data.reply.trim()) {
          const rawTrace = data.trace ?? {};
          const parsedLatency =
            typeof rawTrace.latencyMs === "number"
              ? rawTrace.latencyMs
              : typeof rawTrace.latency_ms === "number"
              ? rawTrace.latency_ms
              : Date.now() - startedAt;

          const proposerNote =
            typeof rawTrace.proposerNote === "string"
              ? rawTrace.proposerNote.trim()
              : typeof rawTrace.proposer_note === "string"
              ? rawTrace.proposer_note.trim()
              : "";

          const arbiterNote =
            typeof rawTrace.arbiterNote === "string"
              ? rawTrace.arbiterNote.trim()
              : typeof rawTrace.arbiter_note === "string"
              ? rawTrace.arbiter_note.trim()
              : "";

          const trace: RaphaelChatTrace = {
            module:
              typeof rawTrace.module === "string" && rawTrace.module.trim()
                ? rawTrace.module.trim()
                : "RC-1 · LIVE",
            tone:
              typeof rawTrace.tone === "string" && rawTrace.tone.trim()
                ? rawTrace.tone.trim()
                : "neutral",
            latencyMs: Math.max(0, Math.round(parsedLatency)),
            ...(typeof rawTrace.resonance === "number"
              ? { resonance: Number(rawTrace.resonance.toFixed(1)) }
              : {}),
            ...(proposerNote ? { proposerNote } : {}),
            ...(arbiterNote ? { arbiterNote } : {}),
          };

          const livePayload: RaphaelChatResponse = {
            reply: data.reply.trim(),
            mode: "LIVE",
            trace,
          };

          return NextResponse.json(livePayload, { status: 200 });
        }
      }
    } catch {
      // Upstream unreachable or timed out -> gracefully fall back to SANDBOX
    } finally {
      clearTimeout(timeoutId);
    }
  }

  const sandboxPayload = buildSandboxResponse(rawMessage, lang, startedAt);
  return NextResponse.json(sandboxPayload, { status: 200 });
}
