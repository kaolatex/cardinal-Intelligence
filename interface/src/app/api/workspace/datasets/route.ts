import { NextRequest, NextResponse } from "next/server";
import { verifyWorkspaceSession } from "@/lib/workspaceAuth";
import { fetchModuleCounts, getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  isValidDatasetModule,
  isValidDatasetStatus,
} from "@/lib/datasetTypes";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await verifyWorkspaceSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    const stats = await fetchModuleCounts(null);
    return NextResponse.json({
      configured: false,
      items: [],
      stats,
      warning:
        "Supabase credentials not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in interface/.env.local.",
    });
  }

  const { searchParams } = new URL(req.url);
  const modFilter = searchParams.get("module");
  const isExport = searchParams.get("export") === "1";
  const limit = isExport
    ? 5000
    : Math.min(200, Math.max(1, Number(searchParams.get("limit") ?? 50)));

  let query = supabase
    .from("raphael_datasets")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (modFilter && isValidDatasetModule(modFilter)) {
    query = query.eq("module", modFilter);
  }

  const [{ data, error }, stats] = await Promise.all([
    query,
    fetchModuleCounts(supabase),
  ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    configured: true,
    items: data ?? [],
    stats,
  });
}

export async function POST(req: NextRequest) {
  if (!(await verifyWorkspaceSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      {
        error:
          "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in interface/.env.local.",
      },
      { status: 503 }
    );
  }

  let body: {
    module?: unknown;
    input_text?: unknown;
    reasoning_or_tone?: unknown;
    target_output?: unknown;
    status?: unknown;
  } = {};

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (!isValidDatasetModule(body.module)) {
    return NextResponse.json({ error: "Invalid module" }, { status: 400 });
  }

  const inputText =
    typeof body.input_text === "string" ? body.input_text.trim() : "";
  const targetOutput =
    typeof body.target_output === "string" ? body.target_output.trim() : "";
  const reasoningOrTone =
    typeof body.reasoning_or_tone === "string" &&
    body.reasoning_or_tone.trim().length > 0
      ? body.reasoning_or_tone.trim()
      : null;
  const status = isValidDatasetStatus(body.status) ? body.status : "RAW";

  if (!inputText || !targetOutput) {
    return NextResponse.json(
      { error: "input_text and target_output are required" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("raphael_datasets")
    .insert({
      module: body.module,
      input_text: inputText,
      reasoning_or_tone: reasoningOrTone,
      target_output: targetOutput,
      status,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const stats = await fetchModuleCounts(supabase);
  return NextResponse.json({ item: data, stats }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  if (!(await verifyWorkspaceSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured" },
      { status: 503 }
    );
  }

  let body: { id?: unknown; status?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!id || !isValidDatasetStatus(body.status)) {
    return NextResponse.json(
      { error: "Valid id and status ('RAW' | 'VERIFIED') are required" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("raphael_datasets")
    .update({ status: body.status })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ item: data });
}

export async function DELETE(req: NextRequest) {
  if (!(await verifyWorkspaceSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured" },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(req.url);
  let id = searchParams.get("id") ?? "";

  if (!id) {
    try {
      const body = (await req.json()) as { id?: unknown };
      if (typeof body.id === "string") id = body.id.trim();
    } catch {
      // ignore empty body
    }
  }

  if (!id) {
    return NextResponse.json({ error: "Missing dataset id" }, { status: 400 });
  }

  const { error } = await supabase
    .from("raphael_datasets")
    .delete()
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const stats = await fetchModuleCounts(supabase);
  return NextResponse.json({ ok: true, stats });
}
