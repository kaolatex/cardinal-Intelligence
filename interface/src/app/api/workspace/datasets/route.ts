import { NextRequest, NextResponse } from "next/server";
import { verifySameOrigin, verifyWorkspaceSession } from "@/lib/workspaceAuth";
import { fetchModuleCounts, getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  DatasetRow,
  isValidDatasetModule,
  isValidDatasetStatus,
  isValidUuid,
  MAX_INPUT_TEXT_LENGTH,
  MAX_REASONING_TEXT_LENGTH,
  MAX_TARGET_OUTPUT_LENGTH,
} from "@/lib/datasetTypes";

export const dynamic = "force-dynamic";

const EXPORT_PAGE_SIZE = 1000;
const EXPORT_MAX_ROWS = 5000;

function unconfiguredWarning(): string {
  return process.env.NODE_ENV === "production"
    ? "Database connection is not configured on the server."
    : "Supabase credentials not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in interface/.env.local.";
}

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
      warning: unconfiguredWarning(),
    });
  }

  const { searchParams } = new URL(req.url);
  const modFilter = searchParams.get("module");
  const statusFilter = searchParams.get("status");
  const isExport = searchParams.get("export") === "1";

  const parsedLimit = Number(searchParams.get("limit") ?? 50);
  const safeLimit = Number.isFinite(parsedLimit)
    ? Math.min(200, Math.max(1, Math.floor(parsedLimit)))
    : 50;

  if (isExport) {
    // Paginate cleanly in 1,000-row windows so Supabase PostgREST max-rows never silently truncates exports!
    const allRows: DatasetRow[] = [];
    for (
      let offset = 0;
      offset < EXPORT_MAX_ROWS;
      offset += EXPORT_PAGE_SIZE
    ) {
      let pageQuery = supabase
        .from("raphael_datasets")
        .select("*")
        .order("created_at", { ascending: false })
        .range(offset, offset + EXPORT_PAGE_SIZE - 1);

      if (modFilter && isValidDatasetModule(modFilter)) {
        pageQuery = pageQuery.eq("module", modFilter);
      }
      if (statusFilter && isValidDatasetStatus(statusFilter)) {
        pageQuery = pageQuery.eq("status", statusFilter);
      }

      const { data, error } = await pageQuery;
      if (error) {
        console.error("[datasets GET export] Supabase error:", error.message);
        return NextResponse.json(
          { error: "Failed to export dataset records" },
          { status: 500 }
        );
      }

      const batch = (data ?? []) as DatasetRow[];
      allRows.push(...batch);
      if (batch.length < EXPORT_PAGE_SIZE) break;
    }

    return NextResponse.json({
      configured: true,
      items: allRows,
    });
  }

  let query = supabase
    .from("raphael_datasets")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  if (modFilter && isValidDatasetModule(modFilter)) {
    query = query.eq("module", modFilter);
  }

  const [{ data, error }, stats] = await Promise.all([
    query,
    fetchModuleCounts(supabase),
  ]);

  if (error) {
    console.error("[datasets GET] Supabase error:", error.message);
    return NextResponse.json(
      { error: "Failed to fetch dataset records" },
      { status: 500 }
    );
  }

  return NextResponse.json({
    configured: true,
    items: data ?? [],
    stats,
  });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected" },
      { status: 403 }
    );
  }

  if (!(await verifyWorkspaceSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: unconfiguredWarning() }, { status: 503 });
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

  if (
    inputText.length > MAX_INPUT_TEXT_LENGTH ||
    targetOutput.length > MAX_TARGET_OUTPUT_LENGTH ||
    (reasoningOrTone && reasoningOrTone.length > MAX_REASONING_TEXT_LENGTH)
  ) {
    return NextResponse.json(
      {
        error: `Input exceeds maximum length (${MAX_INPUT_TEXT_LENGTH} chars).`,
      },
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
    console.error("[datasets POST] Supabase error:", error.message);
    return NextResponse.json(
      { error: "Failed to save dataset entry" },
      { status: 500 }
    );
  }

  const stats = await fetchModuleCounts(supabase);
  return NextResponse.json({ item: data, stats }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected" },
      { status: 403 }
    );
  }

  if (!(await verifyWorkspaceSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: unconfiguredWarning() }, { status: 503 });
  }

  let body: { id?: unknown; status?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!isValidUuid(id) || !isValidDatasetStatus(body.status)) {
    return NextResponse.json(
      { error: "Valid UUID id and status ('RAW' | 'VERIFIED') are required" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("raphael_datasets")
    .update({ status: body.status, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    console.error("[datasets PATCH] Supabase error:", error.message);
    return NextResponse.json(
      { error: "Failed to update dataset status" },
      { status: 500 }
    );
  }

  if (!data) {
    return NextResponse.json(
      { error: "Dataset entry not found" },
      { status: 404 }
    );
  }

  return NextResponse.json({ item: data });
}

export async function DELETE(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected" },
      { status: 403 }
    );
  }

  if (!(await verifyWorkspaceSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: unconfiguredWarning() }, { status: 503 });
  }

  const { searchParams } = new URL(req.url);
  let id = (searchParams.get("id") ?? "").trim();

  if (!id) {
    try {
      const body = (await req.json()) as { id?: unknown };
      if (typeof body.id === "string") id = body.id.trim();
    } catch {
      // ignore empty body
    }
  }

  if (!isValidUuid(id)) {
    return NextResponse.json(
      { error: "Invalid dataset UUID" },
      { status: 400 }
    );
  }

  const { error } = await supabase
    .from("raphael_datasets")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("[datasets DELETE] Supabase error:", error.message);
    return NextResponse.json(
      { error: "Failed to delete dataset entry" },
      { status: 500 }
    );
  }

  const stats = await fetchModuleCounts(supabase);
  return NextResponse.json({ ok: true, stats });
}
