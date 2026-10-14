"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  Palette,
  Globe,
  Building2,
  Sparkles,
  Search,
  Check,
  Eye,
  ShieldCheck,
  Sliders,
  ExternalLink,
  HelpCircle,
  Copy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  parseWhiteLabelConfig,
  type SchoolWhiteLabelConfig,
} from "@/lib/plans";
import { updateSchoolWhiteLabel, type SchoolRow } from "./actions";

interface WhiteLabelTabProps {
  schools: SchoolRow[];
}

export function WhiteLabelTab({ schools }: WhiteLabelTabProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState("");
  const [selectedSchool, setSelectedSchool] = useState<SchoolRow | null>(null);

  // Form State
  const [enabled, setEnabled] = useState(false);
  const [brandName, setBrandName] = useState("");
  const [customDomain, setCustomDomain] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#2563eb");
  const [secondaryColor, setSecondaryColor] = useState("#f59e0b");
  const [headerBgColor, setHeaderBgColor] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [darkLogoUrl, setDarkLogoUrl] = useState("");
  const [faviconUrl, setFaviconUrl] = useState("");
  const [loginTitle, setLoginTitle] = useState("");
  const [loginSubtitle, setLoginSubtitle] = useState("");
  const [loginBannerUrl, setLoginBannerUrl] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [supportPhone, setSupportPhone] = useState("");
  const [footerText, setFooterText] = useState("");
  const [hidePlatformBranding, setHidePlatformBranding] = useState(false);

  // Active white-labeled schools count
  const activeCount = schools.filter(
    (s) => s.whiteLabelConfig && s.whiteLabelConfig.enabled
  ).length;

  const filteredSchools = schools.filter(
    (s) =>
      !search ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.slug.toLowerCase().includes(search.toLowerCase()) ||
      (s.whiteLabelConfig?.customDomain &&
        s.whiteLabelConfig.customDomain.toLowerCase().includes(search.toLowerCase()))
  );

  const handleOpenConfig = (school: SchoolRow) => {
    setSelectedSchool(school);
    const config = school.whiteLabelConfig || { enabled: false, hidePlatformBranding: false };

    setEnabled(Boolean(config.enabled));
    setBrandName(config.brandName || school.name);
    setCustomDomain(config.customDomain || "");
    setPrimaryColor(config.primaryColor || "#2563eb");
    setSecondaryColor(config.secondaryColor || "#f59e0b");
    setHeaderBgColor(config.headerBgColor || "");
    setLogoUrl(config.logoUrl || "");
    setDarkLogoUrl(config.darkLogoUrl || "");
    setFaviconUrl(config.faviconUrl || "");
    setLoginTitle(config.loginTitle || `Welcome to ${school.name}`);
    setLoginSubtitle(
      config.loginSubtitle || "Sign in to access examination papers and assessments"
    );
    setLoginBannerUrl(config.loginBannerUrl || "");
    setSupportEmail(config.supportEmail || "");
    setSupportPhone(config.supportPhone || "");
    setFooterText(config.footerText || `© ${new Date().getFullYear()} ${school.name}. All rights reserved.`);
    setHidePlatformBranding(Boolean(config.hidePlatformBranding));
  };

  const handleSave = () => {
    if (!selectedSchool) return;

    startTransition(async () => {
      const config: SchoolWhiteLabelConfig = {
        enabled,
        brandName: brandName.trim() || undefined,
        customDomain: customDomain.trim().toLowerCase() || undefined,
        primaryColor: primaryColor.trim() || undefined,
        secondaryColor: secondaryColor.trim() || undefined,
        headerBgColor: headerBgColor.trim() || undefined,
        logoUrl: logoUrl.trim() || undefined,
        darkLogoUrl: darkLogoUrl.trim() || undefined,
        faviconUrl: faviconUrl.trim() || undefined,
        loginTitle: loginTitle.trim() || undefined,
        loginSubtitle: loginSubtitle.trim() || undefined,
        loginBannerUrl: loginBannerUrl.trim() || undefined,
        supportEmail: supportEmail.trim() || undefined,
        supportPhone: supportPhone.trim() || undefined,
        footerText: footerText.trim() || undefined,
        hidePlatformBranding,
      };

      const res = await updateSchoolWhiteLabel({
        schoolId: selectedSchool.id,
        whiteLabelConfig: config,
      });

      if (!res.success) {
        toast.error(res.error || "Failed to update white-label configuration.");
        return;
      }

      toast.success(`White-labeling updated for ${selectedSchool.name}`);
      setSelectedSchool(null);
      router.refresh();
    });
  };

  return (
    <div className="space-y-8">
      {/* Banner & Intro */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-gradient-to-r from-primary/10 via-background to-secondary/10 border border-primary/20">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-primary text-primary-foreground">
              <Palette className="w-5 h-5" />
            </span>
            <h2 className="text-2xl font-bold font-[Rasa] text-foreground">
              Institutional White-Labeling & Custom Domains
            </h2>
          </div>
          <p className="text-xs text-muted-foreground font-[Nunito] max-w-2xl">
            Empower client schools with their own branded identity: custom subdomains/domains, school logos, custom color themes, personalized login portals, and optional removal of platform branding.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-[Nunito]">
          <div className="px-4 py-2 rounded-xl bg-card border border-border shadow-xs text-center">
            <p className="text-muted-foreground">White-Labeled</p>
            <p className="text-xl font-bold font-[Rasa] text-primary">{activeCount}</p>
          </div>
          <div className="px-4 py-2 rounded-xl bg-card border border-border shadow-xs text-center">
            <p className="text-muted-foreground">Total Tenants</p>
            <p className="text-xl font-bold font-[Rasa] text-foreground">{schools.length}</p>
          </div>
        </div>
      </div>

      {/* Schools White-Labeling Table */}
      <Card className="border-border/60">
        <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4">
          <div>
            <CardTitle className="text-xl font-bold font-[Rasa] flex items-center gap-2">
              <Globe className="w-5 h-5 text-primary" />
              School Tenant Branding Directory
            </CardTitle>
            <CardDescription className="text-xs font-[Nunito]">
              Select any school to enable or customize their brand identity, custom domain, and login experience.
            </CardDescription>
          </div>

          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search school or domain..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-9 text-xs"
            />
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className="font-[Nunito] font-semibold text-xs">School Tenant</TableHead>
                  <TableHead className="font-[Nunito] font-semibold text-xs">Plan Tier</TableHead>
                  <TableHead className="font-[Nunito] font-semibold text-xs">White-Label Status</TableHead>
                  <TableHead className="font-[Nunito] font-semibold text-xs">Custom Domain</TableHead>
                  <TableHead className="font-[Nunito] font-semibold text-xs">Brand Colors</TableHead>
                  <TableHead className="font-[Nunito] font-semibold text-xs">Platform Mark</TableHead>
                  <TableHead className="font-[Nunito] font-semibold text-xs text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSchools.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-32 text-center text-muted-foreground text-sm">
                      No schools found matching your search.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredSchools.map((school) => {
                    const wl = school.whiteLabelConfig;
                    const isEnabled = Boolean(wl?.enabled);

                    return (
                      <TableRow key={school.id} className="hover:bg-muted/30">
                        <TableCell>
                          <div className="flex items-center gap-3">
                            {wl?.logoUrl ? (
                              <img
                                src={wl.logoUrl}
                                alt={school.name}
                                className="w-8 h-8 rounded-lg object-contain bg-background border p-0.5"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                                {school.name.substring(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <p className="font-semibold text-sm text-foreground">
                                {wl?.brandName || school.name}
                              </p>
                              <p className="text-xs text-muted-foreground font-mono">
                                /{school.slug}
                              </p>
                            </div>
                          </div>
                        </TableCell>

                        <TableCell>
                          <span
                            className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                              school.planTier === "ENTERPRISE"
                                ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20"
                                : school.planTier === "PRO"
                                ? "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20"
                                : "bg-muted text-muted-foreground border-border"
                            }`}
                          >
                            {school.planTier}
                          </span>
                        </TableCell>

                        <TableCell>
                          {isEnabled ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              Active White-Label
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground px-2 py-0.5 rounded-full bg-muted/60">
                              Standard Platform
                            </span>
                          )}
                        </TableCell>

                        <TableCell className="text-xs font-mono">
                          {wl?.customDomain ? (
                            <span className="text-primary font-medium hover:underline flex items-center gap-1">
                              {wl.customDomain}
                              <ExternalLink className="w-3 h-3" />
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>

                        <TableCell>
                          {isEnabled && wl?.primaryColor ? (
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-4 h-4 rounded-full border shadow-xs"
                                style={{ backgroundColor: wl.primaryColor }}
                                title={`Primary: ${wl.primaryColor}`}
                              />
                              {wl.secondaryColor && (
                                <span
                                  className="w-4 h-4 rounded-full border shadow-xs"
                                  style={{ backgroundColor: wl.secondaryColor }}
                                  title={`Secondary: ${wl.secondaryColor}`}
                                />
                              )}
                              <span className="text-[11px] font-mono text-muted-foreground">
                                {wl.primaryColor}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">Default</span>
                          )}
                        </TableCell>

                        <TableCell className="text-xs">
                          {wl?.hidePlatformBranding ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                              Hidden (100% White)
                            </span>
                          ) : (
                            <span className="text-muted-foreground">Platform badge shown</span>
                          )}
                        </TableCell>

                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 text-xs font-[Nunito]"
                            onClick={() => handleOpenConfig(school)}
                          >
                            <Palette className="w-3.5 h-3.5" />
                            Branding Settings
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* White-Labeling Configuration Modal */}
      {selectedSchool && (
        <Dialog open={Boolean(selectedSchool)} onOpenChange={(open) => !open && setSelectedSchool(null)}>
          <DialogContent className="w-[96vw] sm:max-w-4xl md:max-w-5xl lg:max-w-6xl xl:max-w-7xl max-h-[92vh] overflow-y-auto p-6 sm:p-8">
            <DialogHeader className="border-b pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
                    <Palette className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <DialogTitle className="text-xl sm:text-2xl font-bold font-[Rasa] text-foreground">
                        White-Label Customizer: {selectedSchool.name}
                      </DialogTitle>
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-mono">
                        /{selectedSchool.slug}
                      </span>
                    </div>
                    <DialogDescription className="text-xs font-[Nunito] mt-0.5 text-muted-foreground">
                      Configure custom branding, domain mapping, custom logo assets, color scheme, and customized login gateway.
                    </DialogDescription>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-semibold px-3 py-1 rounded-full border ${
                      enabled
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
                        : "bg-muted text-muted-foreground border-border"
                    }`}
                  >
                    {enabled ? "White-Labeling Active" : "Standard SaaS Platform"}
                  </span>
                </div>
              </div>
            </DialogHeader>

            <div className="space-y-6 py-4">
              {/* Master White-Labeling Switch Card */}
              <div
                className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  enabled
                    ? "bg-primary/5 border-primary/30 shadow-xs"
                    : "bg-muted/30 border-border/60"
                }`}
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm sm:text-base font-bold text-foreground">
                      Enable White-Labeling for {selectedSchool.name}
                    </h3>
                    {selectedSchool.planTier !== "ENTERPRISE" && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                        {selectedSchool.planTier} Tier Override
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground font-[Nunito]">
                    When activated, all client portal headers, sidebars, domain mapping, and the sign-in gateway switch to the school’s bespoke identity.
                  </p>
                </div>
                <div className="flex items-center gap-3 self-end sm:self-center">
                  <span className="text-xs font-semibold text-foreground">
                    {enabled ? "Active" : "Disabled"}
                  </span>
                  <Switch checked={enabled} onCheckedChange={setEnabled} className="scale-110" />
                </div>
              </div>

              {enabled && (
                <>
                  {/* Two Column Grid */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
                    {/* Column 1: Brand Identity & Domain */}
                    <Card className="border-border/60 shadow-xs">
                      <CardHeader className="pb-3 border-b bg-muted/20">
                        <CardTitle className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-primary" />
                          Brand Identity & Domain Mapping
                        </CardTitle>
                        <CardDescription className="text-xs font-[Nunito]">
                          Configure domain routing, platform naming, and color palette.
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="p-4 sm:p-5 space-y-4">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-semibold text-foreground">
                            Custom Portal / Brand Name
                          </Label>
                          <Input
                            value={brandName}
                            onChange={(e) => setBrandName(e.target.value)}
                            placeholder="e.g. Delhi Public School Examination Portal"
                            className="h-10 text-xs"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs font-semibold text-foreground">
                              Custom Domain / Subdomain
                            </Label>
                            <span className="text-[11px] text-muted-foreground font-mono">
                              DNS: CNAME
                            </span>
                          </div>
                          <Input
                            value={customDomain}
                            onChange={(e) => setCustomDomain(e.target.value)}
                            placeholder="e.g. exams.dpssurat.edu.in"
                            className="h-10 text-xs font-mono"
                          />
                          <div className="p-2.5 rounded-lg bg-muted/40 border border-border/50 text-[11px] text-muted-foreground flex items-start gap-2">
                            <Globe className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                            <span>
                              Point your DNS CNAME record to{" "}
                              <code className="text-primary font-mono font-bold">cname.vdvs.app</code>
                            </span>
                          </div>
                        </div>

                        {/* Color Pickers & Presets */}
                        <div className="space-y-3 pt-1">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs font-semibold text-foreground">
                              Theme Color Palette
                            </Label>
                            <span className="text-[11px] text-muted-foreground">Click swatch to pick</span>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <span className="text-[11px] font-medium text-muted-foreground">
                                Primary Brand Color
                              </span>
                              <div className="flex items-center gap-2">
                                <input
                                  type="color"
                                  value={primaryColor}
                                  onChange={(e) => setPrimaryColor(e.target.value)}
                                  className="w-10 h-10 p-1 rounded-lg border border-border cursor-pointer bg-background shrink-0"
                                />
                                <Input
                                  value={primaryColor}
                                  onChange={(e) => setPrimaryColor(e.target.value)}
                                  className="h-10 text-xs font-mono uppercase"
                                />
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <span className="text-[11px] font-medium text-muted-foreground">
                                Accent / Secondary Color
                              </span>
                              <div className="flex items-center gap-2">
                                <input
                                  type="color"
                                  value={secondaryColor}
                                  onChange={(e) => setSecondaryColor(e.target.value)}
                                  className="w-10 h-10 p-1 rounded-lg border border-border cursor-pointer bg-background shrink-0"
                                />
                                <Input
                                  value={secondaryColor}
                                  onChange={(e) => setSecondaryColor(e.target.value)}
                                  className="h-10 text-xs font-mono uppercase"
                                />
                              </div>
                            </div>
                          </div>

                          {/* Quick Palette Presets */}
                          <div className="space-y-1.5 pt-1">
                            <span className="text-[11px] text-muted-foreground font-medium">
                              Quick Preset Color Schemes:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                { name: "Navy & Gold", p: "#1e3a8a", s: "#f59e0b" },
                                { name: "Royal & Emerald", p: "#2563eb", s: "#10b981" },
                                { name: "Emerald & Amber", p: "#047857", s: "#f59e0b" },
                                { name: "Maroon & Gold", p: "#991b1b", s: "#f59e0b" },
                                { name: "Violet & Cyan", p: "#6d28d9", s: "#06b6d4" },
                                { name: "Slate & Blue", p: "#1e293b", s: "#3b82f6" },
                              ].map((preset) => (
                                <button
                                  key={preset.name}
                                  type="button"
                                  onClick={() => {
                                    setPrimaryColor(preset.p);
                                    setSecondaryColor(preset.s);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border bg-muted/40 hover:bg-muted transition-colors cursor-pointer"
                                >
                                  <span
                                    className="w-2.5 h-2.5 rounded-full border border-black/20"
                                    style={{ backgroundColor: preset.p }}
                                  />
                                  <span
                                    className="w-2.5 h-2.5 rounded-full border border-black/20"
                                    style={{ backgroundColor: preset.s }}
                                  />
                                  <span>{preset.name}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Logos with preview */}
                        <div className="space-y-3 pt-2 border-t">
                          <div className="space-y-1.5">
                            <Label className="text-xs font-semibold text-foreground">
                              Light Mode Logo URL
                            </Label>
                            <div className="flex items-center gap-2">
                              {logoUrl ? (
                                <img
                                  src={logoUrl}
                                  alt="Logo"
                                  className="w-10 h-10 rounded-lg object-contain bg-white border border-border p-1 shrink-0"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-lg bg-muted border border-border flex items-center justify-center text-[10px] text-muted-foreground shrink-0">
                                  Logo
                                </div>
                              )}
                              <Input
                                value={logoUrl}
                                onChange={(e) => setLogoUrl(e.target.value)}
                                placeholder="https://domain.com/school-logo.png"
                                className="h-10 text-xs flex-1"
                              />
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <Label className="text-xs font-semibold text-foreground">
                              Dark Mode Logo URL (Optional)
                            </Label>
                            <div className="flex items-center gap-2">
                              {darkLogoUrl ? (
                                <img
                                  src={darkLogoUrl}
                                  alt="Dark Logo"
                                  className="w-10 h-10 rounded-lg object-contain bg-slate-900 border border-border p-1 shrink-0"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-lg bg-slate-900 border border-border flex items-center justify-center text-[10px] text-slate-400 shrink-0">
                                  Dark
                                </div>
                              )}
                              <Input
                                value={darkLogoUrl}
                                onChange={(e) => setDarkLogoUrl(e.target.value)}
                                placeholder="https://domain.com/school-logo-dark.png"
                                className="h-10 text-xs flex-1"
                              />
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <Label className="text-xs font-semibold text-foreground">
                              Favicon URL (Optional)
                            </Label>
                            <Input
                              value={faviconUrl}
                              onChange={(e) => setFaviconUrl(e.target.value)}
                              placeholder="https://domain.com/favicon.ico"
                              className="h-10 text-xs"
                            />
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Column 2: Login Experience & Support */}
                    <Card className="border-border/60 shadow-xs">
                      <CardHeader className="pb-3 border-b bg-muted/20">
                        <CardTitle className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-primary" />
                          Custom Login Gateway & Contacts
                        </CardTitle>
                        <CardDescription className="text-xs font-[Nunito]">
                          Customize the institutional sign-in experience and contact details.
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="p-4 sm:p-5 space-y-4">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-semibold text-foreground">
                            Login Page Title
                          </Label>
                          <Input
                            value={loginTitle}
                            onChange={(e) => setLoginTitle(e.target.value)}
                            placeholder="e.g. Welcome to DPS Examination Portal"
                            className="h-10 text-xs"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label className="text-xs font-semibold text-foreground">
                            Login Page Subtitle
                          </Label>
                          <Input
                            value={loginSubtitle}
                            onChange={(e) => setLoginSubtitle(e.target.value)}
                            placeholder="e.g. Authorized assessment portal for faculty and students"
                            className="h-10 text-xs"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label className="text-xs font-semibold text-foreground">
                            Login Hero Background Banner URL (Optional)
                          </Label>
                          <Input
                            value={loginBannerUrl}
                            onChange={(e) => setLoginBannerUrl(e.target.value)}
                            placeholder="https://images.unsplash.com/photo-..."
                            className="h-10 text-xs"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          <div className="space-y-1.5">
                            <Label className="text-xs font-semibold text-foreground">
                              School Support Email
                            </Label>
                            <Input
                              value={supportEmail}
                              onChange={(e) => setSupportEmail(e.target.value)}
                              placeholder="exam.cell@school.edu"
                              className="h-10 text-xs"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <Label className="text-xs font-semibold text-foreground">
                              School Support Phone
                            </Label>
                            <Input
                              value={supportPhone}
                              onChange={(e) => setSupportPhone(e.target.value)}
                              placeholder="+91 98765 43210"
                              className="h-10 text-xs"
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5 pt-1">
                          <Label className="text-xs font-semibold text-foreground">
                            Footer Copyright Text
                          </Label>
                          <Input
                            value={footerText}
                            onChange={(e) => setFooterText(e.target.value)}
                            placeholder="© 2026 Delhi Public School. All rights reserved."
                            className="h-10 text-xs"
                          />
                        </div>

                        <div className="p-3.5 rounded-xl border bg-muted/40 flex items-center justify-between gap-4 mt-2">
                          <div className="space-y-0.5">
                            <Label htmlFor="hide-badge" className="text-xs font-bold text-foreground cursor-pointer">
                              Remove "Powered by ExamSaaS"
                            </Label>
                            <p className="text-[11px] text-muted-foreground leading-snug">
                              100% Pure White-Labeling: strips out all references to the SaaS platform in navigation, footer, and generated PDF papers.
                            </p>
                          </div>
                          <Switch
                            id="hide-badge"
                            checked={hidePlatformBranding}
                            onCheckedChange={setHidePlatformBranding}
                            className="scale-105"
                          />
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Real-time Interactive Live Preview Hub */}
                  <Card className="border-border/60 shadow-xs overflow-hidden">
                    <CardHeader className="pb-3 border-b bg-muted/20">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Eye className="w-4 h-4 text-primary" />
                          <CardTitle className="text-sm font-bold uppercase tracking-wider text-foreground">
                            Live Interactive Visual Preview Hub
                          </CardTitle>
                        </div>
                        <span className="text-xs text-muted-foreground font-[Nunito]">
                          Real-time rendering of client navbar & login experience
                        </span>
                      </div>
                    </CardHeader>

                    <CardContent className="p-5 sm:p-6 bg-muted/15 space-y-6">
                      {/* Simulated Browser Bar */}
                      <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
                        <div className="px-4 py-2 bg-muted/50 border-b border-border/60 flex items-center gap-3">
                          <div className="flex items-center gap-1.5">
                            <div className="w-2.5 h-2.5 rounded-full bg-red-400" />
                            <div className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                            <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                          </div>
                          <div className="flex-1 max-w-md mx-auto h-6 rounded-md bg-background border px-3 flex items-center text-[11px] font-mono text-muted-foreground">
                            https://{customDomain || `${selectedSchool.slug}.vdvs.app`}
                          </div>
                        </div>

                        {/* Simulated School Header */}
                        <div
                          className="px-5 py-3.5 flex items-center justify-between text-white transition-colors duration-200"
                          style={{ backgroundColor: primaryColor || "#2563eb" }}
                        >
                          <div className="flex items-center gap-3">
                            {logoUrl ? (
                              <img
                                src={logoUrl}
                                alt="Logo"
                                className="w-8 h-8 rounded-lg object-contain bg-white/20 p-1 border border-white/30"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center font-bold text-xs border border-white/30">
                                {brandName ? brandName.substring(0, 2).toUpperCase() : "EX"}
                              </div>
                            )}
                            <div>
                              <span className="font-bold text-base font-[Rasa] tracking-tight block leading-tight">
                                {brandName || selectedSchool.name}
                              </span>
                              <span className="text-[10px] opacity-80 font-[Nunito]">
                                Institutional Exam Management
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-4 text-xs font-[Nunito]">
                            <span className="hidden sm:inline-block opacity-90 hover:opacity-100 cursor-pointer">
                              Question Bank
                            </span>
                            <span className="hidden sm:inline-block opacity-90 hover:opacity-100 cursor-pointer">
                              Papers
                            </span>
                            <span className="hidden sm:inline-block opacity-90 hover:opacity-100 cursor-pointer">
                              Assignments
                            </span>
                            <span
                              className="px-2.5 py-1 rounded-md font-bold text-[11px] text-slate-900 shadow-xs"
                              style={{ backgroundColor: secondaryColor || "#f59e0b" }}
                            >
                              Portal Active
                            </span>
                          </div>
                        </div>

                        {/* Simulated Login Card in center */}
                        <div className="p-8 sm:p-12 bg-gradient-to-b from-muted/30 to-muted/10 flex items-center justify-center">
                          <div className="w-full max-w-sm p-6 rounded-2xl border bg-card shadow-lg space-y-4">
                            <div className="text-center space-y-1.5">
                              {logoUrl ? (
                                <img
                                  src={logoUrl}
                                  alt="Logo"
                                  className="w-12 h-12 mx-auto rounded-xl object-contain bg-white border p-1 mb-2 shadow-xs"
                                />
                              ) : (
                                <div
                                  className="w-12 h-12 mx-auto rounded-xl flex items-center justify-center font-bold text-white text-base mb-2 shadow-xs"
                                  style={{ backgroundColor: primaryColor }}
                                >
                                  {brandName ? brandName.substring(0, 2).toUpperCase() : "EX"}
                                </div>
                              )}
                              <h5
                                className="font-bold text-lg font-[Rasa]"
                                style={{ color: primaryColor }}
                              >
                                {loginTitle || `Welcome to ${brandName || selectedSchool.name}`}
                              </h5>
                              <p className="text-xs text-muted-foreground font-[Nunito]">
                                {loginSubtitle || "Sign in to access your examination portal"}
                              </p>
                            </div>

                            <div className="space-y-2.5 pt-1">
                              <div className="h-9 rounded-lg bg-muted/50 border border-border/60 px-3 flex items-center text-xs text-muted-foreground">
                                teacher@school.edu
                              </div>
                              <div className="h-9 rounded-lg bg-muted/50 border border-border/60 px-3 flex items-center text-xs text-muted-foreground">
                                ••••••••••••
                              </div>
                              <div
                                className="h-9 rounded-lg flex items-center justify-center text-white text-xs font-semibold shadow-xs cursor-pointer transition-opacity hover:opacity-95"
                                style={{ backgroundColor: primaryColor }}
                              >
                                Sign In to {brandName || selectedSchool.name}
                              </div>
                            </div>

                            <div className="pt-3 text-center text-[10px] text-muted-foreground border-t space-y-0.5">
                              <p>{footerText}</p>
                              {!hidePlatformBranding && (
                                <p className="opacity-60 text-[9px]">
                                  Powered by ExamSaaS Platform
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </>
              )}
            </div>

            <DialogFooter className="sticky bottom-0 z-10 bg-background/95 backdrop-blur-md pt-4 pb-1 border-t mt-4 flex flex-row items-center justify-end gap-3">
              <Button
                variant="outline"
                size="sm"
                className="text-xs font-[Nunito]"
                onClick={() => setSelectedSchool(null)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                className="text-xs gap-1.5 font-[Nunito]"
                onClick={handleSave}
                disabled={isPending}
              >
                {isPending ? "Saving configuration..." : "Save White-Labeling"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
