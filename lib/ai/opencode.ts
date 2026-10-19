// ============================================================
//  OpenCode / OpenAI-compatible provider client
//  Supports local models (Ollama, LM Studio, vLLM) or hosted
//  OpenAI-compatible gateways (OpenRouter, Groq, Together, etc.)
// ============================================================

import { AiChatOptions, AiGatewayStatus, AiError } from "./types";

export function openCodeConfig() {
  const baseUrl = (
    process.env.OPENCODE_BASE_URL ??
    process.env.OPENAI_BASE_URL ??
    "http://localhost:11434/v1"
  ).replace(/\/+$/, "");
  const apiKey = (process.env.OPENCODE_API_KEY ?? process.env.OPENAI_API_KEY ?? "").trim();
  const model = (process.env.OPENCODE_MODEL ?? process.env.OPENAI_MODEL ?? "qwen2.5-coder").trim();
  return { baseUrl, apiKey, model };
}

export function openCodeDisplayUrl() {
  return openCodeConfig().baseUrl.replace(/\/v1\/?$/i, "");
}

function findErrorCode(err: unknown, depth = 0): string | null {
  if (!err || typeof err !== "object" || depth > 4) return null;
  const code = (err as { code?: unknown }).code;
  if (typeof code === "string") return code;
  const cause = (err as { cause?: unknown }).cause;
  return cause ? findErrorCode(cause, depth + 1) : null;
}

export function friendlyOpenCodeError(baseUrl: string, err: unknown): AiError {
  if (err instanceof AiError) return err;
  if (err instanceof Error && err.name === "AbortError") {
    return new AiError(
      "OpenCode request timed out. Try fewer questions at once or verify your local model runner speed."
    );
  }

  const code = findErrorCode(err);
  const displayUrl = openCodeDisplayUrl();
  switch (code) {
    case "ECONNREFUSED":
      return new AiError(
        `OpenCode service is not running at ${displayUrl}. ` +
          "Ensure your local model runner (Ollama, LM Studio, or vLLM) is running, " +
          "or point OPENCODE_BASE_URL in .env to a valid endpoint."
      );
    case "ENOTFOUND":
    case "EAI_AGAIN":
      return new AiError(
        `Could not resolve the OpenCode host (${baseUrl}). Check OPENCODE_BASE_URL in .env.`
      );
    case "ECONNRESET":
    case "EPIPE":
      return new AiError(
        `The OpenCode service at ${displayUrl} dropped the connection. It may be overloaded.`
      );
    default:
      return new AiError(
        `Could not reach OpenCode service at ${displayUrl}: ${err instanceof Error ? err.message : String(err)}`
      );
  }
}

export async function openCodeChat(opts: AiChatOptions): Promise<string> {
  const { baseUrl, apiKey, model } = openCodeConfig();
  const timeoutMs = opts.timeoutMs ?? 150_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: opts.system },
          { role: "user", content: opts.user },
        ],
        temperature: opts.temperature ?? 0.7,
        max_tokens: opts.maxTokens ?? 5000,
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new AiError(`OpenCode responded with HTTP ${res.status}: ${detail.slice(0, 200)}`);
    }

    const data = (await res.json()) as { choices?: { message?: { content?: unknown } }[] };
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      throw new AiError("OpenCode returned an empty response.");
    }
    return content;
  } catch (err) {
    throw friendlyOpenCodeError(baseUrl, err);
  } finally {
    clearTimeout(timer);
  }
}

export async function openCodeStatus(timeoutMs = 4_000): Promise<AiGatewayStatus> {
  const { baseUrl, apiKey, model } = openCodeConfig();
  const displayUrl = openCodeDisplayUrl();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${baseUrl}/models`, {
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
      signal: controller.signal,
      cache: "no-store",
    });

    const detail =
      res.status === 401 || res.status === 403
        ? `needs API key (HTTP ${res.status}) — set OPENCODE_API_KEY`
        : res.ok
          ? "ready"
          : `reachable (HTTP ${res.status})`;

    return {
      online: true,
      provider: "opencode",
      baseUrl,
      displayUrl,
      model,
      detail,
    };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return {
        online: false,
        provider: "opencode",
        baseUrl,
        displayUrl,
        model,
        detail: "timed out",
      };
    }
    const code = findErrorCode(err);
    const detail =
      code === "ECONNREFUSED"
        ? "connection refused — is the local runner active?"
        : code
          ? `unreachable (${code})`
          : "unreachable";

    return {
      online: false,
      provider: "opencode",
      baseUrl,
      displayUrl,
      model,
      detail,
    };
  } finally {
    clearTimeout(timer);
  }
}
