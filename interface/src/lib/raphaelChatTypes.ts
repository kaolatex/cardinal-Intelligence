export type RaphaelChatMode = "LIVE" | "SANDBOX";
export type RaphaelChatLang = "en" | "th" | "EN" | "TH";

export interface RaphaelChatHistoryItem {
  role: "user" | "assistant";
  content: string;
}

export interface RaphaelChatRequest {
  message: string;
  history?: RaphaelChatHistoryItem[];
  lang?: RaphaelChatLang;
}

export interface RaphaelChatTrace {
  module: string;
  tone: string;
  latencyMs: number;
  resonance?: number;
  proposerNote?: string;
  arbiterNote?: string;
}

export interface RaphaelChatResponse {
  reply: string;
  mode: RaphaelChatMode;
  trace: RaphaelChatTrace;
}

export interface RaphaelCortexPulseDetail {
  message: string;
}

export const RAPHAEL_CORTEX_PULSE_EVENT = "raphael:cortex-pulse";
export const MAX_CHAT_MESSAGE_LENGTH = 1000;
export const MAX_CHAT_HISTORY_ITEMS = 12;
