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

function getProviderLabel(provider?: string): string {
  if (provider === "ollama") return "Ollama";
  if (provider === "omniroute") return "OmniRoute";
  return provider ? provider.toUpperCase() : "AI";
}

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
  const providerLabel = getProviderLabel(gateway.provider);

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
            ? `Checking ${providerLabel} service…`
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
          ? `Checking ${providerLabel}…`
          : online
            ? `AI online (${providerLabel}: ${gateway.model})`
            : `AI offline (${providerLabel})`}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-7 w-7"
        title={`Re-check ${providerLabel} status`}
        disabled={checking}
        onClick={onRecheck}
      >
        <RefreshCw className={cn("h-3.5 w-3.5", checking && "animate-spin")} />
      </Button>
    </div>
  );
}

// ------------------------------------------------------------
//  Banner — setup help shown while AI service is unreachable
// ------------------------------------------------------------

export function GatewayOfflineBanner({ gateway }: { gateway: GatewayState }) {
  const isOllama = gateway.provider === "ollama";
  const providerLabel = getProviderLabel(gateway.provider);

  return (
    <div className="space-y-2.5 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
      <div className="flex items-center gap-2.5">
        <ServerCog className="h-4 w-4 shrink-0" />
        <p>
          The {providerLabel} service is <strong className="font-semibold">not ready</strong> at{" "}
          <code className="rounded bg-red-500/15 px-1.5 py-0.5 text-xs">{gateway.displayUrl}</code>
          <span className="text-red-400/80"> — {gateway.detail}</span>
        </p>
      </div>
      <ul className="ml-6 list-disc space-y-1 text-xs text-red-300/80">
        {isOllama ? (
          <>
            <li>
              Make sure the local <strong>Ollama</strong> service is running on this computer (launch the Ollama app or run{" "}
              <code className="rounded bg-red-500/15 px-1 py-0.5">ollama serve</code> in terminal).
            </li>
            <li>
              If the model <code className="rounded bg-red-500/15 px-1 py-0.5">{gateway.model}</code> is missing, download it by running{" "}
              <code className="rounded bg-red-500/15 px-1 py-0.5">ollama pull {gateway.model}</code> in your terminal.
            </li>
            <li>
              Check <code className="rounded bg-red-500/15 px-1 py-0.5">OLLAMA_BASE_URL</code> (default:{" "}
              <code className="rounded bg-red-500/15 px-1 py-0.5">http://127.0.0.1:11434</code>) and{" "}
              <code className="rounded bg-red-500/15 px-1 py-0.5">OLLAMA_MODEL</code> in{" "}
              <code className="rounded bg-red-500/15 px-1 py-0.5">.env</code>.
            </li>
          </>
        ) : (
          <>
            <li>
              Start the local <strong>OmniRoute</strong> service on this computer (it serves an OpenAI-compatible API on port{" "}
              <code className="rounded bg-red-500/15 px-1 py-0.5">20128</code> by default).
            </li>
            <li>
              Or configure <code className="rounded bg-red-500/15 px-1 py-0.5">OMNIROUTES_BASE_URL</code> in{" "}
              <code className="rounded bg-red-500/15 px-1 py-0.5">.env</code> to point to your reachable gateway endpoint
              (default: <code className="rounded bg-red-500/15 px-1 py-0.5">http://localhost:20128/v1</code>).
            </li>
            <li>
              Optionally set <code className="rounded bg-red-500/15 px-1 py-0.5">OMNIROUTES_API_KEY</code> if your gateway requires authentication,
              and configure <code className="rounded bg-red-500/15 px-1 py-0.5">OMNIROUTES_MODEL</code> (default: <code className="rounded bg-red-500/15 px-1 py-0.5">auto</code>, currently{" "}
              <span className="font-semibold">{gateway.model}</span>).
            </li>
          </>
        )}
        <li>
          After starting {providerLabel} or updating <code className="rounded bg-red-500/15 px-1 py-0.5">.env</code>, press the{" "}
          <strong>Re-check</strong> button above.
        </li>
      </ul>
    </div>
  );
}
