// ============================================================
//  Unified AI Provider Switcher
//  Routes AI generation & translation to the provider selected
//  in AI_PROVIDER environment variable ("gemini" | "omniroute" | "opencode").
// ============================================================

import { geminiChat, geminiStatus } from "./gemini";
import { omniChat, omniStatus } from "./omniroutes";
import { openCodeChat, openCodeStatus } from "./opencode";
import { AiChatOptions, AiGatewayStatus, AiProviderType } from "./types";

export * from "./types";
export * from "./gemini";
export * from "./omniroutes";
export * from "./opencode";

export function getActiveAiProvider(): AiProviderType {
  const envVal = (process.env.AI_PROVIDER ?? "").toLowerCase().trim();

  if (envVal === "gemini" || envVal === "google" || envVal === "google-gemini") {
    return "gemini";
  }

  if (envVal === "opencode" || envVal === "openai" || envVal === "openrouter") {
    return "opencode";
  }

  if (envVal === "omniroute") {
    return "omniroute";
  }

  // If AI_PROVIDER is not set, check if GEMINI_API_KEY is present;
  // otherwise default to omniroute for backwards compatibility.
  if (process.env.GEMINI_API_KEY?.trim()) {
    return "gemini";
  }

  return "omniroute";
}

export async function aiChat(opts: AiChatOptions): Promise<string> {
  const provider = getActiveAiProvider();
  switch (provider) {
    case "gemini":
      return geminiChat(opts);
    case "opencode":
      return openCodeChat(opts);
    case "omniroute":
    default:
      return omniChat(opts);
  }
}

export async function aiStatus(timeoutMs?: number): Promise<AiGatewayStatus> {
  const provider = getActiveAiProvider();
  switch (provider) {
    case "gemini":
      return geminiStatus(timeoutMs);
    case "opencode":
      return openCodeStatus(timeoutMs);
    case "omniroute":
    default:
      return omniStatus(timeoutMs);
  }
}
