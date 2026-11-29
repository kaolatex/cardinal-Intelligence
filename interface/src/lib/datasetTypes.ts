export const DATASET_MODULES = [
  "ToM-Sensor",
  "BROCA-BRIDGE",
  "DSL-Solver",
  "SAS-Engine",
] as const;

export type DatasetModule = (typeof DATASET_MODULES)[number];

export type DatasetStatus = "RAW" | "VERIFIED";

export const MODULE_TARGETS: Record<DatasetModule, number> = {
  "ToM-Sensor": 200,
  "BROCA-BRIDGE": 150,
  "DSL-Solver": 300,
  "SAS-Engine": 100,
};

export const TOTAL_DATASET_TARGET = 750;

export interface DatasetRow {
  id: string;
  module: DatasetModule;
  input_text: string;
  reasoning_or_tone: string | null;
  target_output: string;
  status: DatasetStatus;
  created_at: string;
}

export interface DatasetStatsPayload {
  configured: boolean;
  counts: Record<DatasetModule, number>;
  targets: Record<DatasetModule, number>;
  totalCount: number;
  totalTarget: number;
}

export function isValidDatasetModule(val: unknown): val is DatasetModule {
  return (
    typeof val === "string" &&
    (DATASET_MODULES as readonly string[]).includes(val)
  );
}

export function isValidDatasetStatus(val: unknown): val is DatasetStatus {
  return val === "RAW" || val === "VERIFIED";
}
