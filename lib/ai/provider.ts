// ============================================================
//  Unified AI Provider Switcher
//  Connects to Local Ollama for AI question generation & translation.
// ============================================================

import { ollamaChat, ollamaStatus } from "./ollama";
import { AiChatOptions, AiGatewayStatus, AiProviderType } from "./types";

export * from "./types";
export * from "./ollama";

export function getActiveAiProvider(): AiProviderType {
  return "ollama";
}

export async function aiChat(opts: AiChatOptions): Promise<string> {
  return ollamaChat(opts);
}

export async function aiStatus(timeoutMs?: number): Promise<AiGatewayStatus> {
  return ollamaStatus(timeoutMs);
}
