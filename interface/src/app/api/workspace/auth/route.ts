import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  isWorkspacePinConfigured,
  SESSION_MAX_AGE_SECONDS,
  verifyPinConstantTime,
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
  if (!isWorkspacePinConfigured()) {
    return NextResponse.json(
      {
        error:
          "WORKSPACE_PIN is not configured on the server. Add WORKSPACE_PIN to interface/.env.local.",
      },
      { status: 503 }
    );
  }

  let body: { pin?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const pin = typeof body.pin === "string" ? body.pin.trim() : "";
  if (!pin || !verifyPinConstantTime(pin)) {
    return NextResponse.json({ error: "Invalid PIN" }, { status: 401 });
  }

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
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(WORKSPACE_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
