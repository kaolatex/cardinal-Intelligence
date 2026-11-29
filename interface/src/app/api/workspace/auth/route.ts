import { NextRequest, NextResponse } from "next/server";
import {
  checkPinRateLimit,
  clearPinFailures,
  createSessionToken,
  getClientIp,
  isWorkspacePinConfigured,
  MAX_PIN_LENGTH,
  recordPinFailure,
  SESSION_MAX_AGE_SECONDS,
  verifyPinConstantTime,
  verifySameOrigin,
  verifyWorkspaceSession,
  WORKSPACE_COOKIE_NAME,
} from "@/lib/workspaceAuth";

export const dynamic = "force-dynamic";

export async function GET() {
  const authenticated = await verifyWorkspaceSession();
  return NextResponse.json({
    authenticated,
    configured: isWorkspacePinConfigured(),
  });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected" },
      { status: 403 }
    );
  }

  if (!isWorkspacePinConfigured()) {
    return NextResponse.json(
      {
        error:
          process.env.NODE_ENV === "production"
            ? "Workspace authentication is not configured on the server."
            : "WORKSPACE_PIN is not configured. Add WORKSPACE_PIN to interface/.env.local.",
      },
      { status: 503 }
    );
  }

  const clientIp = getClientIp(req);
  const rateCheck = checkPinRateLimit(clientIp);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error: `Too many failed PIN attempts. Try again in ${rateCheck.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateCheck.retryAfterSeconds) },
      }
    );
  }

  let body: { pin?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const rawPin = typeof body.pin === "string" ? body.pin.trim() : "";
  if (!rawPin || rawPin.length > MAX_PIN_LENGTH) {
    recordPinFailure(clientIp);
    return NextResponse.json({ error: "Invalid PIN" }, { status: 401 });
  }

  if (!verifyPinConstantTime(rawPin)) {
    recordPinFailure(clientIp);
    return NextResponse.json({ error: "Invalid PIN" }, { status: 401 });
  }

  clearPinFailures(clientIp);

  const token = createSessionToken();
  if (!token) {
    return NextResponse.json(
      { error: "Unable to create session" },
      { status: 500 }
    );
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(WORKSPACE_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return res;
}

export async function DELETE(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected" },
      { status: 403 }
    );
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(WORKSPACE_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
