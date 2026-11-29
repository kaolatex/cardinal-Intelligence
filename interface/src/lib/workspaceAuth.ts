import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";

export const WORKSPACE_COOKIE_NAME = "raphael_ws_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days
export const MAX_PIN_LENGTH = 64;

// Sliding-window in-memory brute-force limiter per client IP
const PIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const PIN_MAX_ATTEMPTS = 5;

interface RateLimitBucket {
  failures: number;
  resetAt: number;
}

const pinAttemptStore = new Map<string, RateLimitBucket>();

function getNormalizedConfiguredPin(): string | null {
  const raw = process.env.WORKSPACE_PIN;
  if (!raw) return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function getSigningSecret(): string | null {
  const pin = getNormalizedConfiguredPin();
  if (!pin) return null;
  const dedicatedSecret = process.env.WORKSPACE_SESSION_SECRET?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const entropy =
    dedicatedSecret || serviceKey || "raphael-rc1-local-dev-fallback";
  return crypto
    .createHash("sha256")
    .update(`raphael-ws:v2:${pin}:${entropy}`)
    .digest("hex");
}

export function isWorkspacePinConfigured(): boolean {
  return getNormalizedConfiguredPin() !== null;
}

export function verifyPinConstantTime(candidatePin: string): boolean {
  const expectedPin = getNormalizedConfiguredPin();
  if (!expectedPin) return false;
  if (candidatePin.length === 0 || candidatePin.length > MAX_PIN_LENGTH) {
    return false;
  }

  const a = crypto.createHash("sha256").update(candidatePin).digest();
  const b = crypto.createHash("sha256").update(expectedPin).digest();
  return crypto.timingSafeEqual(a, b);
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  return realIp || "local";
}

export function checkPinRateLimit(ip: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  // Opportunistic cleanup to bound Map size
  if (pinAttemptStore.size > 500) {
    for (const [k, v] of pinAttemptStore) {
      if (v.resetAt <= now) pinAttemptStore.delete(k);
    }
  }

  const bucket = pinAttemptStore.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (bucket.failures >= PIN_MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordPinFailure(ip: string): void {
  const now = Date.now();
  const existing = pinAttemptStore.get(ip);
  if (!existing || existing.resetAt <= now) {
    pinAttemptStore.set(ip, { failures: 1, resetAt: now + PIN_WINDOW_MS });
  } else {
    existing.failures += 1;
  }
}

export function clearPinFailures(ip: string): void {
  pinAttemptStore.delete(ip);
}

/**
 * CSRF & Cross-Origin Defense for state-changing requests (POST / PATCH / DELETE).
 */
export function verifySameOrigin(req: NextRequest): boolean {
  const secFetchSite = req.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite === "cross-site") {
    return false;
  }

  const origin = req.headers.get("origin");
  if (!origin) {
    // Non-browser or same-origin requests without Origin header are allowed only if not cross-site
    return true;
  }

  try {
    const originHost = new URL(origin).host.toLowerCase();
    const forwardedHost = req.headers
      .get("x-forwarded-host")
      ?.split(",")[0]
      ?.trim()
      .toLowerCase();
    const hostHeader = req.headers.get("host")?.trim().toLowerCase();
    return originHost === forwardedHost || originHost === hostHeader;
  } catch {
    return false;
  }
}

export function createSessionToken(): string | null {
  const secret = getSigningSecret();
  if (!secret) return null;

  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const payload = `raphael-workspace.${exp}`;
  const sig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");

  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token || token.length > 256) return false;
  const secret = getSigningSecret();
  if (!secret) return false;

  const parts = token.split(".");
  if (parts.length !== 3) return false;

  const [scope, expStr, providedSig] = parts;
  if (scope !== "raphael-workspace") return false;

  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(`${scope}.${expStr}`)
    .digest("hex");

  if (providedSig.length !== expectedSig.length) return false;
  return crypto.timingSafeEqual(
    Buffer.from(providedSig, "utf8"),
    Buffer.from(expectedSig, "utf8")
  );
}

export async function verifyWorkspaceSession(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(WORKSPACE_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}
