// ============================================================
//  Local Ollama AI Provider Client
//  Connects to local Ollama (http://127.0.0.1:11434) for AI question
//  generation and question translation.
// ============================================================

import { AiChatOptions, AiGatewayStatus, AiError, OllamaError } from "./types";

export function ollamaConfig() {
  const baseUrl = (process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434")
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/v1\/?$/i, "");
  const model = (process.env.OLLAMA_MODEL ?? "qwen3:4b").trim();
  const defaultTimeoutMs = Number(process.env.OLLAMA_TIMEOUT_MS) || 300_000;
  return { baseUrl, model, defaultTimeoutMs };
}

export function ollamaDisplayUrl() {
  return ollamaConfig().baseUrl;
}

function findErrorCode(err: unknown, depth = 0): string | null {
  if (!err || typeof err !== "object" || depth > 4) return null;
  const code = (err as { code?: unknown }).code;
  if (typeof code === "string") return code;
  const cause = (err as { cause?: unknown }).cause;
  return cause ? findErrorCode(cause, depth + 1) : null;
}

export function friendlyOllamaError(baseUrl: string, err: unknown, timeoutSec?: number): AiError {
  if (err instanceof AiError) return err;

  if (err instanceof Error && err.name === "AbortError") {
    const secNotice = timeoutSec ? ` after ${timeoutSec}s` : "";
    return new OllamaError(
      `Ollama request timed out${secNotice}. Local inference takes ~30–60s per question on CPU. Try generating fewer questions at a time, or increase OLLAMA_TIMEOUT_MS in .env.`
    );
  }

  const code = findErrorCode(err);
  const displayUrl = ollamaDisplayUrl();

  switch (code) {
    case "ECONNREFUSED":
      return new OllamaError(
        `Ollama service is not running at ${displayUrl}. ` +
          "Please start Ollama (run 'ollama serve' in terminal or launch the Ollama app)."
      );
    case "ENOTFOUND":
    case "EAI_AGAIN":
      return new OllamaError(
        `Could not resolve Ollama host (${baseUrl}). Check OLLAMA_BASE_URL in .env.`
      );
    case "ECONNRESET":
    case "EPIPE":
      return new OllamaError(
        `The Ollama service at ${displayUrl} dropped the connection. It may be overloaded or out of memory.`
      );
    default:
      return new OllamaError(
        `Could not reach Ollama service at ${displayUrl}: ${err instanceof Error ? err.message : String(err)}`
      );
  }
}

export async function ollamaChat(opts: AiChatOptions): Promise<string> {
  const { baseUrl, model, defaultTimeoutMs } = ollamaConfig();
  const timeoutMs = opts.timeoutMs ?? defaultTimeoutMs;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: opts.system },
          { role: "user", content: opts.user },
        ],
        stream: false,
        options: {
          temperature: opts.temperature ?? 0.3,
          num_predict: opts.maxTokens ?? 4000,
        },
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new OllamaError(`Ollama responded with HTTP ${res.status}: ${detail.slice(0, 200)}`);
    }

    const data = (await res.json()) as {
      message?: { content?: unknown; thinking?: unknown };
      error?: string;
    };

    if (data.error) {
      throw new OllamaError(`Ollama error: ${data.error}`);
    }

    const content =
      typeof data.message?.content === "string" && data.message.content.trim()
        ? data.message.content
        : typeof data.message?.thinking === "string" && data.message.thinking.trim()
          ? data.message.thinking
          : null;

    if (!content) {
      throw new OllamaError("Ollama returned an empty response.");
    }

    return content;
  } catch (err) {
    throw friendlyOllamaError(baseUrl, err, Math.round(timeoutMs / 1000));
  } finally {
    clearTimeout(timer);
  }
}

export async function ollamaStatus(timeoutMs = 4_000): Promise<AiGatewayStatus> {
  const { baseUrl, model } = ollamaConfig();
  const displayUrl = ollamaDisplayUrl();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${baseUrl}/api/tags`, {
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      return {
        online: false,
        provider: "ollama",
        baseUrl,
        displayUrl,
        model,
        detail: `service reachable but returned HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as {
      models?: { name?: string; model?: string }[];
    };
    const installed = data.models ?? [];
    const targetModelLower = model.toLowerCase();
    const modelFound = installed.some((m) => {
      const name = (m.name ?? m.model ?? "").toLowerCase();
      return (
        name === targetModelLower ||
        name === `${targetModelLower}:latest` ||
        name.startsWith(`${targetModelLower}:`) ||
        targetModelLower.startsWith(`${name}:`)
      );
    });

    const detail = modelFound
      ? "ready"
      : installed.length > 0
        ? `model "${model}" not found — run 'ollama pull ${model}'`
        : "ready (no models downloaded yet)";

    return {
      online: true,
      provider: "ollama",
      baseUrl,
      displayUrl,
      model,
      detail,
    };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return {
        online: false,
        provider: "ollama",
        baseUrl,
        displayUrl,
        model,
        detail: "timed out",
      };
    }
    const code = findErrorCode(err);
    const detail =
      code === "ECONNREFUSED"
        ? "connection refused — is Ollama running?"
        : code
          ? `unreachable (${code})`
          : "unreachable";

    return {
      online: false,
      provider: "ollama",
      baseUrl,
      displayUrl,
      model,
      detail,
    };
  } finally {
    clearTimeout(timer);
  }
}
