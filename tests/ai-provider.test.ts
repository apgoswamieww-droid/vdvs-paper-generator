import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getActiveAiProvider, aiChat, aiStatus } from "@/lib/ai/provider";
import { ollamaChat, ollamaStatus } from "@/lib/ai/ollama";
import { OllamaError } from "@/lib/ai/types";

describe("Local Ollama AI Provider Architecture", () => {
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
    it("resolves to ollama", () => {
      expect(getActiveAiProvider()).toBe("ollama");
    });
  });

  describe("Ollama Provider Chat (ollamaChat)", () => {
    it("calls Ollama /v1/chat/completions endpoint with formatted messages", async () => {
      process.env.OLLAMA_BASE_URL = "http://localhost:11434";
      process.env.OLLAMA_MODEL = "gemma3:4b";

      const mockResponse = {
        choices: [
          {
            message: {
              content: '[{"questionText": "What is chemical reaction?"}]',
            },
          },
        ],
      };

      const fetchSpy = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockResponse,
      });
      vi.stubGlobal("fetch", fetchSpy);

      const result = await ollamaChat({
        system: "System instructions",
        user: "Generate 1 question",
      });

      expect(result).toBe('[{"questionText": "What is chemical reaction?"}]');
      expect(fetchSpy).toHaveBeenCalledTimes(1);

      const [calledUrl, calledOptions] = fetchSpy.mock.calls[0];
      expect(calledUrl).toBe("http://localhost:11434/v1/chat/completions");
      expect(calledOptions.method).toBe("POST");

      const body = JSON.parse(calledOptions.body);
      expect(body.model).toBe("gemma3:4b");
      expect(body.messages).toEqual([
        { role: "system", content: "System instructions" },
        { role: "user", content: "Generate 1 question" },
      ]);
    });

    it("throws friendly error when Ollama returns non-ok status", async () => {
      process.env.OLLAMA_BASE_URL = "http://localhost:11434";
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 500,
          text: async () => "Internal server error in llama.cpp runner",
        })
      );

      await expect(
        ollamaChat({ system: "", user: "test" })
      ).rejects.toThrow(/Ollama responded with HTTP 500/);
    });

    it("throws friendly error when Ollama returns empty response", async () => {
      process.env.OLLAMA_BASE_URL = "http://localhost:11434";
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({ choices: [{ message: { content: "  " } }] }),
        })
      );

      await expect(
        ollamaChat({ system: "", user: "test" })
      ).rejects.toThrow("Ollama returned an empty response.");
    });
  });

  describe("Ollama Status Probe (ollamaStatus)", () => {
    it("reports online and ready when model is in /api/tags", async () => {
      process.env.OLLAMA_BASE_URL = "http://localhost:11434";
      process.env.OLLAMA_MODEL = "gemma3:4b";

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            models: [{ name: "gemma3:4b" }, { name: "llama3.2:latest" }],
          }),
        })
      );

      const status = await ollamaStatus();
      expect(status.online).toBe(true);
      expect(status.provider).toBe("ollama");
      expect(status.model).toBe("gemma3:4b");
      expect(status.detail).toBe("ready");
    });

    it("reports warning when configured model is not installed", async () => {
      process.env.OLLAMA_BASE_URL = "http://localhost:11434";
      process.env.OLLAMA_MODEL = "deepseek-r1:7b";

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            models: [{ name: "gemma3:4b" }],
          }),
        })
      );

      const status = await ollamaStatus();
      expect(status.online).toBe(true);
      expect(status.detail).toContain('model "deepseek-r1:7b" not found');
    });

    it("reports offline when connection is refused", async () => {
      process.env.OLLAMA_BASE_URL = "http://localhost:11434";

      const connError = new Error("connect ECONNREFUSED 127.0.0.1:11434");
      (connError as unknown as { code: string }).code = "ECONNREFUSED";

      vi.stubGlobal(
        "fetch",
        vi.fn().mockRejectedValue(connError)
      );

      const status = await ollamaStatus();
      expect(status.online).toBe(false);
      expect(status.detail).toContain("connection refused");
    });
  });

  describe("aiChat delegation", () => {
    it("routes through ollamaChat automatically", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            choices: [{ message: { content: "delegated response" } }],
          }),
        })
      );

      const res = await aiChat({ system: "sys", user: "usr" });
      expect(res).toBe("delegated response");
    });

    it("routes aiStatus through ollamaStatus", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            models: [{ name: "gemma3:4b" }],
          }),
        })
      );

      const res = await aiStatus();
      expect(res.provider).toBe("ollama");
      expect(res.online).toBe(true);
    });
  });
});
