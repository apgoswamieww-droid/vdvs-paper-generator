import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getActiveAiProvider, getActiveAiConfig, aiChat, aiStatus } from "@/lib/ai/provider";
import { omniChat, omniStatus } from "@/lib/ai/omniroutes";
import {
  ollamaChat,
  ollamaStatus,
  ollamaPostTransport,
  setOllamaPostTransport,
} from "@/lib/ai/ollama";
import { OllamaError } from "@/lib/ai/types";

describe("Unified AI Provider Architecture", () => {
  const originalEnv = process.env;
  const originalOllamaTransport = ollamaPostTransport;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
    setOllamaPostTransport(originalOllamaTransport);
  });

  afterEach(() => {
    process.env = originalEnv;
    setOllamaPostTransport(originalOllamaTransport);
    vi.restoreAllMocks();
  });

  describe("Provider resolution (getActiveAiProvider)", () => {
    it("resolves to ollama when AI_PROVIDER is set to ollama", () => {
      process.env.AI_PROVIDER = "ollama";
      expect(getActiveAiProvider()).toBe("ollama");
    });

    it("resolves to omniroute when AI_PROVIDER is set to omniroute", () => {
      process.env.AI_PROVIDER = "omniroute";
      expect(getActiveAiProvider()).toBe("omniroute");
    });

    it("defaults to ollama when AI_PROVIDER is not set", () => {
      delete process.env.AI_PROVIDER;
      expect(getActiveAiProvider()).toBe("ollama");
    });
  });

  describe("getActiveAiConfig", () => {
    it("returns Ollama config when active provider is ollama", () => {
      process.env.AI_PROVIDER = "ollama";
      process.env.OLLAMA_BASE_URL = "http://127.0.0.1:11434";
      process.env.OLLAMA_MODEL = "qwen3:4b";

      const cfg = getActiveAiConfig();
      expect(cfg.provider).toBe("ollama");
      expect(cfg.baseUrl).toBe("http://127.0.0.1:11434");
      expect(cfg.model).toBe("qwen3:4b");
    });

    it("returns OmniRoute config when active provider is omniroute", () => {
      process.env.AI_PROVIDER = "omniroute";
      process.env.OMNIROUTES_BASE_URL = "http://localhost:20128/v1";
      process.env.OMNIROUTES_MODEL = "auto";

      const cfg = getActiveAiConfig();
      expect(cfg.provider).toBe("omniroute");
      expect(cfg.baseUrl).toBe("http://localhost:20128/v1");
      expect(cfg.model).toBe("auto");
    });
  });

  describe("Ollama Provider Chat (ollamaChat)", () => {
    it("calls Ollama /api/chat endpoint with messages and returns content", async () => {
      process.env.OLLAMA_BASE_URL = "http://127.0.0.1:11434";
      process.env.OLLAMA_MODEL = "qwen3:4b";

      const mockResponse = JSON.stringify({
        message: {
          role: "assistant",
          content: '[{"questionText": "What is plant cell?"}]',
        },
      });

      const postSpy = vi.fn().mockResolvedValue(mockResponse);
      setOllamaPostTransport(postSpy);

      const result = await ollamaChat({
        system: "System instructions",
        user: "Generate 1 question",
      });

      expect(result).toBe('[{"questionText": "What is plant cell?"}]');
      expect(postSpy).toHaveBeenCalledTimes(1);

      const [calledUrl, calledBody] = postSpy.mock.calls[0];
      expect(calledUrl).toBe("http://127.0.0.1:11434/api/chat");

      const body = JSON.parse(calledBody);
      expect(body.model).toBe("qwen3:4b");
      expect(body.stream).toBe(false);
      expect(body.messages).toEqual([
        { role: "system", content: "System instructions" },
        { role: "user", content: "Generate 1 question" },
      ]);
    });

    it("extracts thinking when content is empty in reasoning models", async () => {
      process.env.OLLAMA_BASE_URL = "http://127.0.0.1:11434";
      process.env.OLLAMA_MODEL = "qwen3:4b";

      const mockResponse = JSON.stringify({
        message: {
          role: "assistant",
          content: "",
          thinking: '[{"questionText": "From thinking"}]',
        },
      });

      setOllamaPostTransport(vi.fn().mockResolvedValue(mockResponse));

      const result = await ollamaChat({
        system: "sys",
        user: "usr",
      });

      expect(result).toBe('[{"questionText": "From thinking"}]');
    });

    it("throws friendly error when Ollama returns non-ok status", async () => {
      process.env.OLLAMA_BASE_URL = "http://127.0.0.1:11434";
      setOllamaPostTransport(
        vi.fn().mockRejectedValue(new OllamaError("Ollama responded with HTTP 500: Server error"))
      );

      await expect(
        ollamaChat({ system: "", user: "test" })
      ).rejects.toThrow(/Ollama responded with HTTP 500/);
    });
  });

  describe("Ollama Status Probe (ollamaStatus)", () => {
    it("reports online and ready when /api/tags returns model match", async () => {
      process.env.OLLAMA_BASE_URL = "http://127.0.0.1:11434";
      process.env.OLLAMA_MODEL = "qwen3:4b";

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({ models: [{ name: "qwen3:4b" }] }),
        })
      );

      const status = await ollamaStatus();
      expect(status.online).toBe(true);
      expect(status.provider).toBe("ollama");
      expect(status.model).toBe("qwen3:4b");
      expect(status.detail).toBe("ready");
    });

    it("reports missing model when target model is not in list", async () => {
      process.env.OLLAMA_BASE_URL = "http://127.0.0.1:11434";
      process.env.OLLAMA_MODEL = "llama3:8b";

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({ models: [{ name: "qwen3:4b" }] }),
        })
      );

      const status = await ollamaStatus();
      expect(status.online).toBe(true);
      expect(status.detail).toContain('model "llama3:8b" not found');
    });

    it("reports offline when connection is refused", async () => {
      process.env.OLLAMA_BASE_URL = "http://127.0.0.1:11434";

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

  describe("OmniRoute Provider Chat (omniChat)", () => {
    it("calls OmniRoute /chat/completions endpoint with formatted messages and model", async () => {
      process.env.OMNIROUTES_BASE_URL = "http://localhost:20128/v1";
      process.env.OMNIROUTES_MODEL = "auto";
      delete process.env.OMNIROUTES_API_KEY;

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

      const result = await omniChat({
        system: "System instructions",
        user: "Generate 1 question",
      });

      expect(result).toBe('[{"questionText": "What is chemical reaction?"}]');
      expect(fetchSpy).toHaveBeenCalledTimes(1);

      const [calledUrl, calledOptions] = fetchSpy.mock.calls[0];
      expect(calledUrl).toBe("http://localhost:20128/v1/chat/completions");
      expect(calledOptions.method).toBe("POST");

      const body = JSON.parse(calledOptions.body);
      expect(body.model).toBe("auto");
      expect(body.messages).toEqual([
        { role: "system", content: "System instructions" },
        { role: "user", content: "Generate 1 question" },
      ]);
      expect(calledOptions.headers.Authorization).toBeUndefined();
    });
  });

  describe("aiChat and aiStatus delegation", () => {
    it("routes through ollama by default", async () => {
      process.env.AI_PROVIDER = "ollama";
      setOllamaPostTransport(
        vi.fn().mockResolvedValue(
          JSON.stringify({
            message: { content: "ollama delegated response" },
          })
        )
      );

      const res = await aiChat({ system: "sys", user: "usr" });
      expect(res).toBe("ollama delegated response");
    });

    it("routes through omniroute when AI_PROVIDER is omniroute", async () => {
      process.env.AI_PROVIDER = "omniroute";
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            choices: [{ message: { content: "omniroute delegated response" } }],
          }),
        })
      );

      const res = await aiChat({ system: "sys", user: "usr" });
      expect(res).toBe("omniroute delegated response");
    });

    it("routes aiStatus through ollamaStatus when provider is ollama", async () => {
      process.env.AI_PROVIDER = "ollama";
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({ models: [{ name: "qwen3:4b" }] }),
        })
      );

      const res = await aiStatus();
      expect(res.provider).toBe("ollama");
      expect(res.online).toBe(true);
      expect(res.detail).toBe("ready");
    });
  });
});
