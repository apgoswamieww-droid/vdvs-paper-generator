// ============================================================
//  Unified AI provider types & errors
// ============================================================

export class AiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiError";
  }
}

export class OllamaError extends AiError {
  constructor(message: string) {
    super(message);
    this.name = "OllamaError";
  }
}

// For backwards compatibility during transition
export class OmniRouteError extends AiError {
  constructor(message: string) {
    super(message);
    this.name = "OmniRouteError";
  }
}

export type AiProviderType = "ollama";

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
