// ============================================================
//  OmniRoute client — local OpenAI-compatible AI gateway.
//
//  OmniRoute serves an OpenAI-compatible /v1 endpoint on the local machine,
//  defaulting to http://localhost:20128/v1 (keyless auto-route on a fresh install).
//  Config via env (see .env.example):
//    OMNIROUTES_BASE_URL  default http://localhost:20128/v1
//    OMNIROUTES_API_KEY   optional bearer key
//    OMNIROUTES_MODEL     default "auto" (gateway picks the best provider)
//    OMNIROUTES_TIMEOUT_MS default 150000
// ============================================================

import { AiError, OmniRouteError, AiGatewayStatus, AiChatOptions } from "./types";

export function omniRouteConfig() {
  const raw = (process.env.OMNIROUTES_BASE_URL ?? "http://localhost:20128/v1").trim().replace(/\/+$/, "");
  const baseUrl = raw.endsWith("/v1") ? raw : `${raw}/v1`;
  const apiKey = (process.env.OMNIROUTES_API_KEY ?? "").trim();
  const model = (process.env.OMNIROUTES_MODEL ?? "auto").trim();
  const defaultTimeoutMs = Number(process.env.OMNIROUTES_TIMEOUT_MS) || 150_000;
  return { baseUrl, apiKey, model, defaultTimeoutMs };
}

/** Human-friendly base origin for UI hints, e.g. "http://localhost:20128". */
export function omniRouteDisplayUrl() {
  return omniRouteConfig().baseUrl.replace(/\/v1\/?$/i, "");
}

function findErrorCode(err: unknown, depth = 0): string | null {
  if (!err || typeof err !== "object" || depth > 4) return null;
  const code = (err as { code?: unknown }).code;
  if (typeof code === "string") return code;
  const cause = (err as { cause?: unknown }).cause;
  return cause ? findErrorCode(cause, depth + 1) : null;
}

export function friendlyGatewayError(baseUrl: string, err: unknown, timeoutSec?: number): OmniRouteError {
  if (err instanceof OmniRouteError) return err;
  if (err instanceof AiError) return new OmniRouteError(err.message);

  if (err instanceof Error && err.name === "AbortError") {
    const secNotice = timeoutSec ? ` after ${timeoutSec}s` : "";
    return new OmniRouteError(
      `OmniRoute request timed out${secNotice}. The AI gateway accepted the request but generation timed out. Try generating fewer questions at once or increase OMNIROUTES_TIMEOUT_MS.`
    );
  }

  const code = findErrorCode(err);
  const displayUrl = omniRouteDisplayUrl();

  switch (code) {
    case "ECONNREFUSED":
      return new OmniRouteError(
        `OmniRoute service is not running at ${displayUrl}. ` +
          "Start the local OmniRoute service (default port 20128), " +
          "or point OMNIROUTES_BASE_URL at a reachable gateway, then try again."
      );
    case "ENOTFOUND":
    case "EAI_AGAIN":
      return new OmniRouteError(
        `Could not resolve the AI gateway host configured in OMNIROUTES_BASE_URL (${baseUrl}). ` +
          "Check the URL in .env and try again."
      );
    case "ECONNRESET":
    case "EPIPE":
      return new OmniRouteError(
        `The OmniRoute service at ${displayUrl} dropped the connection. ` +
          "It may be restarting or overloaded — try again in a moment."
      );
    default:
      return new OmniRouteError(
        `Could not reach OmniRoute service at ${displayUrl}: ${err instanceof Error ? err.message : String(err)}`
      );
  }
}

export async function omniChat(opts: AiChatOptions): Promise<string> {
  const { baseUrl, apiKey, model, defaultTimeoutMs } = omniRouteConfig();
  const timeoutMs = opts.timeoutMs ?? defaultTimeoutMs;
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
        ...(opts.jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new OmniRouteError(`OmniRoute responded with HTTP ${res.status}: ${detail.slice(0, 200)}`);
    }

    const data = (await res.json()) as { choices?: { message?: { content?: unknown } }[] };
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      throw new OmniRouteError("OmniRoute returned an empty response.");
    }
    return content;
  } catch (err) {
    throw friendlyGatewayError(baseUrl, err, Math.round(timeoutMs / 1000));
  } finally {
    clearTimeout(timer);
  }
}

// ------------------------------------------------------------
//  Gateway health probe
//  Used by GET /api/ai/status to power the status indicator.
// ------------------------------------------------------------

export type OmniGatewayStatus = AiGatewayStatus;

export async function omniStatus(timeoutMs = 4_000): Promise<OmniGatewayStatus> {
  const { baseUrl, apiKey, model } = omniRouteConfig();
  const displayUrl = omniRouteDisplayUrl();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${baseUrl}/models`, {
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
      signal: controller.signal,
      cache: "no-store",
    });

    // The service is up — 401/403 means auth is required
    const detail =
      res.status === 401 || res.status === 403
        ? `needs an API key (HTTP ${res.status}) — set OMNIROUTES_API_KEY`
        : res.ok
          ? "ready"
          : `reachable (HTTP ${res.status})`;

    return {
      online: true,
      provider: "omniroute",
      baseUrl,
      displayUrl,
      model,
      detail,
    };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return {
        online: false,
        provider: "omniroute",
        baseUrl,
        displayUrl,
        model,
        detail: "timed out",
      };
    }
    const code = findErrorCode(err);
    const detail =
      code === "ECONNREFUSED"
        ? "connection refused — is the service running?"
        : code
          ? `unreachable (${code})`
          : "unreachable";

    return {
      online: false,
      provider: "omniroute",
      baseUrl,
      displayUrl,
      model,
      detail,
    };
  } finally {
    clearTimeout(timer);
  }
}
