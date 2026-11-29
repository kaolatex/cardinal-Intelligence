import "server-only";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import {
  DATASET_MODULES,
  DatasetModule,
  MODULE_TARGETS,
  TOTAL_DATASET_TARGET,
  DatasetStatsPayload,
} from "./datasetTypes";

export function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (
    !url ||
    !serviceKey ||
    url.includes("your-project-ref") ||
    serviceKey.includes("your-supabase-service-role-key")
  ) {
    return null;
  }

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function fetchModuleCounts(
  supabase: SupabaseClient | null
): Promise<DatasetStatsPayload> {
  const emptyCounts: Record<DatasetModule, number> = {
    "ToM-Sensor": 0,
    "BROCA-BRIDGE": 0,
    "DSL-Solver": 0,
    "SAS-Engine": 0,
  };

  if (!supabase) {
    return {
      configured: false,
      healthy: false,
      counts: emptyCounts,
      targets: MODULE_TARGETS,
      totalCount: 0,
      totalTarget: TOTAL_DATASET_TARGET,
    };
  }

  let hadError = false;
  const results = await Promise.all(
    DATASET_MODULES.map(async (mod) => {
      const { count, error } = await supabase
        .from("raphael_datasets")
        .select("id", { count: "exact", head: true })
        .eq("module", mod);

      if (error) {
        hadError = true;
        console.error(`[supabaseAdmin] count error for ${mod}:`, error.message);
      }
      return { mod, count: error ? 0 : count ?? 0 };
    })
  );

  let totalCount = 0;
  for (const r of results) {
    emptyCounts[r.mod] = r.count;
    totalCount += r.count;
  }

  return {
    configured: true,
    healthy: !hadError,
    counts: emptyCounts,
    targets: MODULE_TARGETS,
    totalCount,
    totalTarget: TOTAL_DATASET_TARGET,
  };
}
