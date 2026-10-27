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
  const providerLabel = "Ollama";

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
            ? "Checking local Ollama service…"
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
          ? "Checking Ollama…"
          : online
            ? `AI online (${providerLabel}: ${gateway.model})`
            : `AI offline (${providerLabel})`}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-7 w-7"
        title="Re-check Ollama status"
        disabled={checking}
        onClick={onRecheck}
      >
        <RefreshCw className={cn("h-3.5 w-3.5", checking && "animate-spin")} />
      </Button>
    </div>
  );
}

// ------------------------------------------------------------
//  Banner — setup help shown while Ollama is unreachable
// ------------------------------------------------------------

export function GatewayOfflineBanner({ gateway }: { gateway: GatewayState }) {
  return (
    <div className="space-y-2.5 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
      <div className="flex items-center gap-2.5">
        <ServerCog className="h-4 w-4 shrink-0" />
        <p>
          Local Ollama service is <strong className="font-semibold">not ready</strong> at{" "}
          <code className="rounded bg-red-500/15 px-1.5 py-0.5 text-xs">{gateway.displayUrl}</code>
          <span className="text-red-400/80"> — {gateway.detail}</span>
        </p>
      </div>
      <ul className="ml-6 list-disc space-y-1 text-xs text-red-300/80">
        <li>
          Make sure Ollama is running on this computer. You can launch the Ollama app or run{" "}
          <code className="rounded bg-red-500/15 px-1 py-0.5">ollama serve</code> in your terminal.
        </li>
        <li>
          Ensure the configured model is installed: run{" "}
          <code className="rounded bg-red-500/15 px-1 py-0.5">ollama pull {gateway.model || "gemma3:4b"}</code>.
        </li>
        <li>
          Verify your <code className="rounded bg-red-500/15 px-1 py-0.5">OLLAMA_BASE_URL</code> (default:{" "}
          <code className="rounded bg-red-500/15 px-1 py-0.5">http://localhost:11434</code>) and{" "}
          <code className="rounded bg-red-500/15 px-1 py-0.5">OLLAMA_MODEL</code> in{" "}
          <code className="rounded bg-red-500/15 px-1 py-0.5">.env</code>.
        </li>
        <li>
          After starting Ollama or updating <code className="rounded bg-red-500/15 px-1 py-0.5">.env</code>, press the{" "}
          <strong>Re-check</strong> button above.
        </li>
      </ul>
    </div>
  );
}
