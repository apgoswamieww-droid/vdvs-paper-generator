"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Save, Smartphone, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { LoadingButton } from "@/components/shared";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { AppConfigView } from "@/lib/app-config";
import { updateAppConfig } from "./actions";

const SEMVER = /^\d+\.\d+\.\d+$/;

function switchRow(
  label: string,
  description: string,
  checked: boolean,
  onChange: (value: boolean) => void
) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-border/50 bg-muted/30 px-4 py-3">
      <div>
        <p className="font-[Nunito] text-sm font-medium">{label}</p>
        <p className="font-[Nunito] text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function VersionField({
  id,
  label,
  hint,
  value,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const invalid = !SEMVER.test(value.trim());
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="font-[Nunito] text-sm">
        {label}
      </Label>
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="1.0.0"
        inputMode="decimal"
        aria-invalid={invalid}
        className="max-w-40 font-mono"
      />
      <p
        className={
          invalid
            ? "font-[Nunito] text-xs text-destructive"
            : "font-[Nunito] text-xs text-muted-foreground"
        }
      >
        {invalid ? "Use semantic versioning, e.g. 1.2.3." : hint}
      </p>
    </div>
  );
}

export function AppConfigClient({ config }: { config: AppConfigView }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [androidVersion, setAndroidVersion] = useState(config.androidVersion);
  const [androidCompulsory, setAndroidCompulsory] = useState(
    config.androidCompulsoryUpdate
  );
  const [iosVersion, setIosVersion] = useState(config.iosVersion);
  const [iosCompulsory, setIosCompulsory] = useState(
    config.iosCompulsoryUpdate
  );
  const [maintenanceMode, setMaintenanceMode] = useState(config.maintenanceMode);

  const versionsValid =
    SEMVER.test(androidVersion.trim()) && SEMVER.test(iosVersion.trim());

  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!versionsValid) {
      toast.error("Versions must look like 1.2.3.");
      return;
    }
    startTransition(async () => {
      const result = await updateAppConfig({
        androidVersion: androidVersion.trim(),
        androidCompulsoryUpdate: androidCompulsory,
        iosVersion: iosVersion.trim(),
        iosCompulsoryUpdate: iosCompulsory,
        maintenanceMode,
      });
      if (!result.success) {
        toast.error(result.error ?? "Could not save the app configuration.");
        return;
      }
      toast.success("App configuration saved.");
      router.refresh();
    });
  }

  return (
    <form onSubmit={save} className="container-fluid px-0 d-flex flex-column gap-4" style={{ maxWidth: 960 }}>
      <div className="card p-4">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-3">
            <div
              className="saas-icon-box"
              style={{ backgroundColor: "rgba(79, 70, 229, 0.12)", color: "#4f46e5" }}
            >
              <Smartphone size={22} />
            </div>
            <div>
              <h1 className="h4 fw-bold mb-1 text-body">App Configuration</h1>
              <p className="small text-body-secondary mb-0">
                Version gates and maintenance mode for the mobile app — checked on every launch via{" "}
                <code className="bg-body-tertiary px-1 rounded small">GET /api/app/init</code>.
              </p>
            </div>
          </div>
          <Badge
            variant={maintenanceMode ? "destructive" : "outline"}
            className={
              maintenanceMode
                ? undefined
                : "bg-success-subtle text-success-emphasis border-success-subtle"
            }
          >
            {maintenanceMode ? "Maintenance ON" : "Live"}
          </Badge>
        </div>
      </div>

      {maintenanceMode && (
        <div className="alert alert-warning d-flex align-items-start gap-2 mb-0 small">
          <TriangleAlert size={16} className="mt-1 flex-shrink-0" />
          <span>
            Maintenance mode is ON — mobile users will see the Under Maintenance screen and cannot use the app until you turn it off.
          </span>
        </div>
      )}

      <div className="row g-3 g-lg-4">
        <div className="col-12 col-lg-6">
          <Card className="h-100">
            <CardHeader>
              <CardTitle className="d-flex align-items-center gap-2">
                <Smartphone size={17} className="text-primary" /> Android
              </CardTitle>
              <CardDescription>
                Build served to Android users from the Play Store.
              </CardDescription>
            </CardHeader>
            <CardContent className="d-flex flex-column gap-3">
              <VersionField
                id="android-version"
                label="Version"
                hint="Compared against the installed app version on launch."
                value={androidVersion}
                onChange={setAndroidVersion}
              />
              {switchRow(
                "Compulsory update",
                "Older builds must update before they can continue.",
                androidCompulsory,
                setAndroidCompulsory
              )}
            </CardContent>
          </Card>
        </div>

        <div className="col-12 col-lg-6">
          <Card className="h-100">
            <CardHeader>
              <CardTitle className="d-flex align-items-center gap-2">
                <Smartphone size={17} className="text-primary" /> iOS
              </CardTitle>
              <CardDescription>
                Build served to iOS users from the App Store.
              </CardDescription>
            </CardHeader>
            <CardContent className="d-flex flex-column gap-3">
              <VersionField
                id="ios-version"
                label="Version"
                hint="Compared against the installed app version on launch."
                value={iosVersion}
                onChange={setIosVersion}
              />
              {switchRow(
                "Compulsory update",
                "Older builds must update before they can continue.",
                iosCompulsory,
                setIosCompulsory
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Maintenance mode</CardTitle>
          <CardDescription>
            Block the mobile app entirely while you fix or deploy something.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {switchRow(
            "Enable maintenance mode",
            "Every mobile launch is redirected to the Under Maintenance screen until this is turned off.",
            maintenanceMode,
            setMaintenanceMode
          )}
        </CardContent>
      </Card>

      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 border-top pt-3">
        <p className="small text-body-secondary mb-0">
          Last updated{" "}
          <time dateTime={config.updatedAt}>
            {new Date(config.updatedAt).toLocaleString("en-US", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
              timeZone: "UTC",
            })}
          </time>{" "}
          UTC
        </p>
        <LoadingButton
          type="submit"
          loading={isPending}
          loadingText="Saving…"
          disabled={!versionsValid}
        >
          <Save size={16} />
          Save changes
        </LoadingButton>
      </div>
    </form>
  );
}
