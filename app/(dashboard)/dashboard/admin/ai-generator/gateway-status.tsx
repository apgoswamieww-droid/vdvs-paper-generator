"use client";

import { Loader2, RefreshCw, ServerCog, Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type GatewayState = {
  online: boolean | null; // null = still probing
  provider?: string;
  baseUrl?: string;
  displayUrl: string;
  model: string;
  detail: string;
};

// ------------------------------------------------------------
//  Pill — "AI online / offline / checking…"
// ------------------------------------------------------------

export function GatewayStatusPill({
  gateway,
  checking,
  onRecheck,
}: {
  gateway: GatewayState;
  checking: boolean;
  onRecheck: () => void;
}) {
  const online = gateway.online;
  const providerLabel =
    gateway.provider === "gemini"
      ? "Gemini"
      : gateway.provider === "opencode"
        ? "OpenCode"
        : "OmniRoute";

  return (
    <div className="flex items-center gap-1.5">
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium",
          checking
            ? "border-border bg-muted/40 text-muted-foreground"
            : online
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
              : "border-red-500/40 bg-red-500/10 text-red-400"
        )}
        title={
          checking
            ? "Checking the AI provider…"
            : online
              ? `AI ready via ${providerLabel} (${gateway.displayUrl}, model: ${gateway.model})`
              : `AI unreachable (${providerLabel}) at ${gateway.displayUrl} — ${gateway.detail}`
        }
      >
        {checking ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : online ? (
          <Wifi className="h-3 w-3" />
        ) : (
          <WifiOff className="h-3 w-3" />
        )}
        {checking
          ? "Checking AI…"
          : online
            ? `AI online (${providerLabel})`
            : `AI offline (${providerLabel})`}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-7 w-7"
        title="Re-check AI provider"
        disabled={checking}
        onClick={onRecheck}
      >
        <RefreshCw className={cn("h-3.5 w-3.5", checking && "animate-spin")} />
      </Button>
    </div>
  );
}

// ------------------------------------------------------------
//  Banner — setup help shown while the gateway is unreachable
// ------------------------------------------------------------

export function GatewayOfflineBanner({ gateway }: { gateway: GatewayState }) {
  if (gateway.provider === "gemini") {
    return (
      <div className="space-y-2.5 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
        <div className="flex items-center gap-2.5">
          <ServerCog className="h-4 w-4 shrink-0" />
          <p>
            Google Gemini is <strong className="font-semibold">not ready</strong>
            <span className="text-red-400/80"> — {gateway.detail}</span>
          </p>
        </div>
        <ul className="ml-6 list-disc space-y-1 text-xs text-red-300/80">
          <li>
            Set <code className="rounded bg-red-500/15 px-1 py-0.5">GEMINI_API_KEY</code> in{" "}
            <code className="rounded bg-red-500/15 px-1 py-0.5">.env</code>. You can obtain a free API key from{" "}
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2 hover:text-red-200"
            >
              Google AI Studio
            </a>.
          </li>
          <li>
            Selected model:{" "}
            <code className="rounded bg-red-500/15 px-1 py-0.5">
              GEMINI_MODEL={gateway.model}
            </code>{" "}
            (e.g., <code className="rounded bg-red-500/15 px-1 py-0.5">gemini-1.5-flash</code> or{" "}
            <code className="rounded bg-red-500/15 px-1 py-0.5">gemini-2.0-flash</code>).
          </li>
          <li>
            Set <code className="rounded bg-red-500/15 px-1 py-0.5">AI_PROVIDER=gemini</code> in{" "}
            <code className="rounded bg-red-500/15 px-1 py-0.5">.env</code>.
          </li>
          <li>
            Restart <code className="rounded bg-red-500/15 px-1 py-0.5">npm run dev</code> after editing{" "}
            <code className="rounded bg-red-500/15 px-1 py-0.5">.env</code>, then press re-check above.
          </li>
        </ul>
      </div>
    );
  }

  if (gateway.provider === "opencode") {
    return (
      <div className="space-y-2.5 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
        <div className="flex items-center gap-2.5">
          <ServerCog className="h-4 w-4 shrink-0" />
          <p>
            OpenCode service is <strong className="font-semibold">not reachable</strong> at{" "}
            <code className="rounded bg-red-500/15 px-1.5 py-0.5 text-xs">{gateway.displayUrl}</code>
            <span className="text-red-400/80"> — {gateway.detail}</span>
          </p>
        </div>
        <ul className="ml-6 list-disc space-y-1 text-xs text-red-300/80">
          <li>
            Ensure your OpenCode / OpenAI-compatible server (such as Ollama, LM Studio, vLLM, or OpenRouter) is running.
          </li>
          <li>
            Configure <code className="rounded bg-red-500/15 px-1 py-0.5">OPENCODE_BASE_URL</code> (e.g.{" "}
            <code className="rounded bg-red-500/15 px-1 py-0.5">http://localhost:11434/v1</code> for Ollama) and{" "}
            <code className="rounded bg-red-500/15 px-1 py-0.5">OPENCODE_MODEL</code> in{" "}
            <code className="rounded bg-red-500/15 px-1 py-0.5">.env</code> (currently:{" "}
            <span className="font-semibold">{gateway.model}</span>).
          </li>
          <li>
            Restart <code className="rounded bg-red-500/15 px-1 py-0.5">npm run dev</code> after changing the env, then
            press re-check above.
          </li>
        </ul>
      </div>
    );
  }

  return (
    <div className="space-y-2.5 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
      <div className="flex items-center gap-2.5">
        <ServerCog className="h-4 w-4 shrink-0" />
        <p>
          The AI gateway is <strong className="font-semibold">not reachable</strong> at{" "}
          <code className="rounded bg-red-500/15 px-1.5 py-0.5 text-xs">{gateway.displayUrl}</code>
          <span className="text-red-400/80"> — {gateway.detail}</span>
        </p>
      </div>
      <ul className="ml-6 list-disc space-y-1 text-xs text-red-300/80">
        <li>
          Start the local <strong>OmniRoute</strong> service on this machine — it serves an OpenAI-compatible API on port{" "}
          <code className="rounded bg-red-500/15 px-1 py-0.5">20128</code> by default.
        </li>
        <li>
          Or set <code className="rounded bg-red-500/15 px-1 py-0.5">OMNIROUTES_BASE_URL</code> in{" "}
          <code className="rounded bg-red-500/15 px-1 py-0.5">.env</code> to another reachable gateway
          (optionally <code className="rounded bg-red-500/15 px-1 py-0.5">OMNIROUTES_MODEL</code>, currently{" "}
          <span className="font-semibold">{gateway.model}</span>).
        </li>
        <li>
          Or switch provider with <code className="rounded bg-red-500/15 px-1 py-0.5">AI_PROVIDER=gemini</code> in{" "}
          <code className="rounded bg-red-500/15 px-1 py-0.5">.env</code>.
        </li>
        <li>
          Restart <code className="rounded bg-red-500/15 px-1 py-0.5">npm run dev</code> after changing the env, then
          press the re-check button above.
        </li>
      </ul>
    </div>
  );
}
