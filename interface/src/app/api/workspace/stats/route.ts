import { NextResponse } from "next/server";
import { fetchModuleCounts, getSupabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

/**
 * Public read-only endpoint returning ONLY numeric dataset counts per module.
 * Never exposes dataset text or content.
 */
export async function GET() {
  const supabase = getSupabaseAdmin();
  const stats = await fetchModuleCounts(supabase);
  return NextResponse.json(stats);
}
