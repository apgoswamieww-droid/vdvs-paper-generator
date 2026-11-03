// ============================================================
//  Local Ollama AI Provider Client
//  Connects to local Ollama (http://127.0.0.1:11434) for AI question
//  generation and question translation.
// ============================================================

import http from "node:http";
import https from "node:https";
import { AiChatOptions, AiGatewayStatus, AiError, OllamaError } from "./types";

export function ollamaConfig() {
  const baseUrl = (process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434")
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/v1\/?$/i, "");
  const model = (process.env.OLLAMA_MODEL ?? "qwen3:4b").trim();
  const defaultTimeoutMs = Number(process.env.OLLAMA_TIMEOUT_MS) || 600_000;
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

  const code = findErrorCode(err);
  if (
    code === "UND_ERR_HEADERS_TIMEOUT" ||
    (err instanceof Error && err.name === "AbortError") ||
    (err instanceof Error && err.message.includes("timed out"))
  ) {
    const secNotice = timeoutSec ? ` after ${timeoutSec}s` : "";
    return new OllamaError(
      `Ollama request timed out${secNotice}. Local inference on CPU takes ~2–4 minutes per question for reasoning models like qwen3:4b. Try generating 1 question at a time, or switch to a lightweight non-reasoning model (e.g. 'ollama pull qwen2.5:3b' or 'llama3.2:3b') which generates in 20–30s on CPU.`
    );
  }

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

/**
 * Direct HTTP POST to Ollama bypassing Node's undici 300s headersTimeout limit.
 * Crucial for local CPU inference where generation can take 4–8 minutes without aborting.
 */
function ollamaHttpJsonPost(urlStr: string, bodyJson: string, timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    let parsed: URL;
    try {
      parsed = new URL(urlStr);
    } catch {
      reject(new OllamaError(`Invalid Ollama URL: ${urlStr}`));
      return;
    }

    const client = parsed.protocol === "https:" ? https : http;

    const req = client.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === "https:" ? 443 : 80),
        path: parsed.pathname + parsed.search,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(bodyJson),
        },
        timeout: timeoutMs,
      },
      (res) => {
        let responseBody = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          responseBody += chunk;
        });
        res.on("end", () => {
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
            resolve(responseBody);
          } else {
            reject(
              new OllamaError(
                `Ollama responded with HTTP ${res.statusCode}: ${responseBody.slice(0, 200)}`
              )
            );
          }
        });
      }
    );

    req.on("timeout", () => {
      req.destroy(
        new OllamaError(
          `Ollama request timed out after ${Math.round(timeoutMs / 1000)}s. Local inference on CPU takes ~2–4 minutes per question for reasoning models like qwen3:4b. Try generating 1 question at a time, or switch to a lightweight non-reasoning model (e.g. 'ollama pull qwen2.5:3b' or 'llama3.2:3b') which generates in 20–30s on CPU.`
        )
      );
    });

    req.on("error", (err) => {
      reject(friendlyOllamaError(urlStr, err, Math.round(timeoutMs / 1000)));
    });

    req.write(bodyJson);
    req.end();
  });
}

export let ollamaPostTransport = ollamaHttpJsonPost;
export function setOllamaPostTransport(fn: typeof ollamaHttpJsonPost) {
  ollamaPostTransport = fn;
}

export async function ollamaChat(opts: AiChatOptions): Promise<string> {
  const { baseUrl, model, defaultTimeoutMs } = ollamaConfig();
  const timeoutMs = opts.timeoutMs ?? defaultTimeoutMs;
  const numPredict = Math.max(3500, opts.maxTokens ?? 3500);

  const payload = JSON.stringify({
    model,
    messages: [
      { role: "system", content: opts.system },
      { role: "user", content: opts.user },
    ],
    stream: false,
    options: {
      temperature: opts.temperature ?? 0.2,
      num_predict: numPredict,
      num_thread: 8,
    },
  });

  const rawJson = await ollamaPostTransport(`${baseUrl}/api/chat`, payload, timeoutMs);

  let data: {
    message?: { content?: unknown; thinking?: unknown };
    error?: string;
  };

  try {
    data = JSON.parse(rawJson);
  } catch {
    throw new OllamaError("Ollama returned invalid JSON response.");
  }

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
