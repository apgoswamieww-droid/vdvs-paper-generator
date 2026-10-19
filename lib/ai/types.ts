// ============================================================
//  Unified AI provider types & errors
// ============================================================

export class AiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiError";
  }
}

export type AiProviderType = "gemini" | "omniroute" | "opencode";

export type AiChatOptions = {
  system: string;
  user: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  jsonMode?: boolean;
};

export type AiGatewayStatus = {
  online: boolean;
  provider: AiProviderType;
  baseUrl: string;
  displayUrl: string;
  model: string;
  /** Short human detail, e.g. "ready" or the failure reason. */
  detail: string;
};
