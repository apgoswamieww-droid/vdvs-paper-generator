// ============================================================
//  Google Gemini Provider client
//  Calls the official Google Gemini REST API directly with fetch.
// ============================================================

import { AiChatOptions, AiGatewayStatus, AiError } from "./types";

export function geminiConfig() {
  const apiKey = (process.env.GEMINI_API_KEY ?? "").trim();
  const model = (process.env.GEMINI_MODEL ?? "gemini-1.5-flash").trim();
  return { apiKey, model };
}

export async function geminiChat(opts: AiChatOptions): Promise<string> {
  const { apiKey, model } = geminiConfig();
  if (!apiKey) {
    throw new AiError(
      "GEMINI_API_KEY is not set in .env. Please configure your Google Gemini API key."
    );
  }

  const timeoutMs = opts.timeoutMs ?? 150_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${apiKey}`;

    const generationConfig: Record<string, unknown> = {
      temperature: opts.temperature ?? 0.7,
      maxOutputTokens: opts.maxTokens ?? 5000,
    };
    if (opts.jsonMode !== false) {
      generationConfig.responseMimeType = "application/json";
    }

    const payload: Record<string, unknown> = {
      contents: [
        {
          role: "user",
          parts: [{ text: opts.user }],
        },
      ],
      generationConfig,
    };

    if (opts.system?.trim()) {
      payload.systemInstruction = {
        parts: [{ text: opts.system }],
      };
    }

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      let errorMsg = `Google Gemini responded with HTTP ${res.status}`;
      try {
        const parsed = JSON.parse(detail) as { error?: { message?: string } };
        if (parsed.error?.message) {
          errorMsg = `Google Gemini: ${parsed.error.message}`;
        }
      } catch {
        if (detail) {
          errorMsg = `Google Gemini: ${detail.slice(0, 200)}`;
        }
      }
      throw new AiError(errorMsg);
    }

    const data = (await res.json()) as {
      candidates?: {
        content?: { parts?: { text?: string }[] };
        finishReason?: string;
      }[];
      promptFeedback?: { blockReason?: string };
    };

    const candidate = data.candidates?.[0];
    const parts = candidate?.content?.parts;
    const content = Array.isArray(parts) ? parts.map((p) => p.text ?? "").join("") : "";

    if (!content.trim()) {
      if (candidate?.finishReason === "SAFETY" || data.promptFeedback?.blockReason) {
        throw new AiError("Google Gemini blocked the generation due to safety filters.");
      }
      if (candidate?.finishReason && candidate.finishReason !== "STOP") {
        throw new AiError(`Google Gemini finished with reason: ${candidate.finishReason}`);
      }
      throw new AiError("Google Gemini returned an empty response.");
    }

    return content;
  } catch (err) {
    if (err instanceof AiError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new AiError("Google Gemini request timed out. Please try again with fewer questions.");
    }
    throw new AiError(
      `Could not reach Google Gemini API: ${err instanceof Error ? err.message : String(err)}`
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function geminiStatus(timeoutMs = 5_000): Promise<AiGatewayStatus> {
  const { apiKey, model } = geminiConfig();
  const baseUrl = "https://generativelanguage.googleapis.com";
  const displayUrl = `Google Gemini (${model})`;

  if (!apiKey) {
    return {
      online: false,
      provider: "gemini",
      baseUrl,
      displayUrl,
      model,
      detail: "needs GEMINI_API_KEY in .env",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}?key=${apiKey}`,
      {
        signal: controller.signal,
        cache: "no-store",
      }
    );

    if (res.ok) {
      return {
        online: true,
        provider: "gemini",
        baseUrl,
        displayUrl,
        model,
        detail: "ready",
      };
    }

    const detail = await res.text().catch(() => "");
    let errorDetail = `HTTP ${res.status}`;
    try {
      const parsed = JSON.parse(detail) as { error?: { message?: string } };
      if (parsed.error?.message) {
        errorDetail = parsed.error.message;
      }
    } catch {
      // ignore
    }

    return {
      online: false,
      provider: "gemini",
      baseUrl,
      displayUrl,
      model,
      detail: `API error (${errorDetail})`,
    };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return {
        online: false,
        provider: "gemini",
        baseUrl,
        displayUrl,
        model,
        detail: "timed out",
      };
    }
    return {
      online: false,
      provider: "gemini",
      baseUrl,
      displayUrl,
      model,
      detail: err instanceof Error ? err.message : "unreachable",
    };
  } finally {
    clearTimeout(timer);
  }
}
