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

export const MAX_INPUT_TEXT_LENGTH = 12000;
export const MAX_REASONING_TEXT_LENGTH = 8000;
export const MAX_TARGET_OUTPUT_LENGTH = 12000;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
  healthy?: boolean;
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

export function isValidUuid(val: unknown): val is string {
  return typeof val === "string" && UUID_REGEX.test(val.trim());
}
