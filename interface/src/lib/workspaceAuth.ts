import crypto from "crypto";
import { cookies } from "next/headers";

export const WORKSPACE_COOKIE_NAME = "raphael_ws_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSigningSecret(): string | null {
  const pin = process.env.WORKSPACE_PIN;
  if (!pin || pin.trim().length === 0) return null;
  const salt = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "raphael-rc1-salt";
  return crypto
    .createHash("sha256")
    .update(`raphael-ws:${pin}:${salt}`)
    .digest("hex");
}

export function isWorkspacePinConfigured(): boolean {
  const pin = process.env.WORKSPACE_PIN;
  return Boolean(pin && pin.trim().length > 0);
}

export function verifyPinConstantTime(candidatePin: string): boolean {
  const expectedPin = process.env.WORKSPACE_PIN;
  if (!expectedPin || expectedPin.trim().length === 0) return false;

  const a = crypto.createHash("sha256").update(candidatePin).digest();
  const b = crypto.createHash("sha256").update(expectedPin).digest();
  return crypto.timingSafeEqual(a, b);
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
  if (!token) return false;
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
