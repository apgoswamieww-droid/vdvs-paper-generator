import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getActiveAiProvider, aiChat, aiStatus } from "@/lib/ai/provider";
import { geminiChat, geminiStatus } from "@/lib/ai/gemini";
import { openCodeChat, openCodeStatus } from "@/lib/ai/opencode";
import { omniChat, omniStatus } from "@/lib/ai/omniroutes";
import { AiError } from "@/lib/ai/types";

describe("AI Provider Architecture", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  describe("Provider resolution (getActiveAiProvider)", () => {
    it("resolves to gemini when AI_PROVIDER is set to gemini", () => {
      process.env.AI_PROVIDER = "gemini";
      expect(getActiveAiProvider()).toBe("gemini");
    });

    it("resolves to gemini with case-insensitive / aliases", () => {
      process.env.AI_PROVIDER = "  GOOGLE  ";
      expect(getActiveAiProvider()).toBe("gemini");

      process.env.AI_PROVIDER = "google-gemini";
      expect(getActiveAiProvider()).toBe("gemini");
    });

    it("resolves to opencode when AI_PROVIDER is set to opencode or openai", () => {
      process.env.AI_PROVIDER = "opencode";
      expect(getActiveAiProvider()).toBe("opencode");

      process.env.AI_PROVIDER = "openai";
      expect(getActiveAiProvider()).toBe("opencode");
    });

    it("resolves to omniroute when AI_PROVIDER is set to omniroute", () => {
      process.env.AI_PROVIDER = "omniroute";
      expect(getActiveAiProvider()).toBe("omniroute");
    });

    it("defaults to omniroute when no provider or key is set", () => {
      delete process.env.AI_PROVIDER;
      delete process.env.GEMINI_API_KEY;
      expect(getActiveAiProvider()).toBe("omniroute");
    });

    it("defaults to gemini if AI_PROVIDER is omitted but GEMINI_API_KEY is present", () => {
      delete process.env.AI_PROVIDER;
      process.env.GEMINI_API_KEY = "test-key";
      expect(getActiveAiProvider()).toBe("gemini");
    });
  });

  describe("Google Gemini Provider", () => {
    it("fails early when GEMINI_API_KEY is missing", async () => {
      process.env.GEMINI_API_KEY = "";
      await expect(
        geminiChat({ system: "You are an assistant", user: "Hello" })
      ).rejects.toThrow("GEMINI_API_KEY is not set");
    });

    it("reports offline status when GEMINI_API_KEY is missing", async () => {
      process.env.GEMINI_API_KEY = "";
      const status = await geminiStatus();
      expect(status.online).toBe(false);
      expect(status.provider).toBe("gemini");
      expect(status.detail).toContain("needs GEMINI_API_KEY");
    });

    it("calls Google Gemini API with systemInstruction and JSON generationConfig", async () => {
      process.env.GEMINI_API_KEY = "valid-key";
      process.env.GEMINI_MODEL = "gemini-1.5-flash";

      const mockResponse = {
        candidates: [
          {
            content: {
              parts: [{ text: '[{"questionText": "What is force?"}]' }],
            },
            finishReason: "STOP",
          },
        ],
      };

      const fetchSpy = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockResponse,
      });
      vi.stubGlobal("fetch", fetchSpy);

      const result = await geminiChat({
        system: "System prompt here",
        user: "User prompt here",
      });

      expect(result).toBe('[{"questionText": "What is force?"}]');
      expect(fetchSpy).toHaveBeenCalledTimes(1);

      const [calledUrl, calledOptions] = fetchSpy.mock.calls[0];
      expect(calledUrl).toContain("https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=valid-key");
      const parsedBody = JSON.parse(calledOptions.body);
      expect(parsedBody.systemInstruction.parts[0].text).toBe("System prompt here");
      expect(parsedBody.contents[0].parts[0].text).toBe("User prompt here");
      expect(parsedBody.generationConfig.responseMimeType).toBe("application/json");
    });

    it("handles Gemini safety blocks gracefully", async () => {
      process.env.GEMINI_API_KEY = "valid-key";
      const mockResponse = {
        candidates: [
          {
            content: { parts: [] },
            finishReason: "SAFETY",
          },
        ],
      };

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => mockResponse,
        })
      );

      await expect(
        geminiChat({ system: "", user: "test" })
      ).rejects.toThrow("safety filters");
    });
  });

  describe("OpenCode Provider", () => {
    it("calls OpenAI-compatible /chat/completions endpoint", async () => {
      process.env.OPENCODE_BASE_URL = "http://localhost:11434/v1";
      process.env.OPENCODE_MODEL = "qwen2.5-coder";

      const mockResponse = {
        choices: [
          {
            message: { content: '[{"questionText": "What is gravity?"}]' },
          },
        ],
      };

      const fetchSpy = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockResponse,
      });
      vi.stubGlobal("fetch", fetchSpy);

      const result = await openCodeChat({
        system: "System instructions",
        user: "Generate questions",
      });

      expect(result).toBe('[{"questionText": "What is gravity?"}]');
      expect(fetchSpy).toHaveBeenCalledWith(
        "http://localhost:11434/v1/chat/completions",
        expect.objectContaining({
          method: "POST",
        })
      );
    });
  });

  describe("aiChat delegation", () => {
    it("routes through active provider dynamically", async () => {
      process.env.AI_PROVIDER = "gemini";
      process.env.GEMINI_API_KEY = "key";

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            candidates: [{ content: { parts: [{ text: "Gemini response" }] } }],
          }),
        })
      );

      const res = await aiChat({ system: "sys", user: "usr" });
      expect(res).toBe("Gemini response");
    });
  });
});
