// ============================================================
//  Unified AI Provider Switcher
//  Connects to Ollama or OmniRoute for AI question generation & translation.
// ============================================================

import { omniChat, omniStatus, omniRouteConfig, omniRouteDisplayUrl } from "./omniroutes";
import { ollamaChat, ollamaStatus, ollamaConfig, ollamaDisplayUrl } from "./ollama";
import { AiChatOptions, AiGatewayStatus, AiProviderType } from "./types";

export * from "./types";
export * from "./omniroutes";
export * from "./ollama";

export function getActiveAiProvider(): AiProviderType {
  const provider = (process.env.AI_PROVIDER ?? "ollama").trim().toLowerCase();
  if (provider === "omniroute") return "omniroute";
  return "ollama";
}

export function getActiveAiConfig() {
  const provider = getActiveAiProvider();
  if (provider === "ollama") {
    return {
      provider,
      ...ollamaConfig(),
      displayUrl: ollamaDisplayUrl(),
    };
  }
  return {
    provider,
    ...omniRouteConfig(),
    displayUrl: omniRouteDisplayUrl(),
  };
}

export async function aiChat(opts: AiChatOptions): Promise<string> {
  const provider = getActiveAiProvider();
  if (provider === "ollama") {
    return ollamaChat(opts);
  }
  return omniChat(opts);
}

export async function aiStatus(timeoutMs?: number): Promise<AiGatewayStatus> {
  const provider = getActiveAiProvider();
  if (provider === "ollama") {
    return ollamaStatus(timeoutMs);
  }
  return omniStatus(timeoutMs);
}
