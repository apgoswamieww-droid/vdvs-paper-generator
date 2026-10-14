"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  CreditCard,
  Check,
  X,
  Sliders,
  Sparkles,
  ShieldCheck,
  Zap,
  Building2,
  Calendar,
  Layers,
  Crown,
  Search,
  AlertTriangle,
  RotateCcw,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AVAILABLE_MODULES,
  DEFAULT_PLANS,
  getEffectiveSchoolPlan,
  type ModuleId,
  type PlanLimits,
  type SchoolPlanConfig,
} from "@/lib/plans";
import type { PlanTier } from "@prisma/client";
import { updateSchoolPlan, type SchoolRow } from "./actions";

interface PlansTabProps {
  schools: SchoolRow[];
}

export function PlansTab({ schools }: PlansTabProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Search & Filter
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState<string>("ALL");

  // Customization Dialog State
  const [selectedSchool, setSelectedSchool] = useState<SchoolRow | null>(null);
  const [planTier, setPlanTier] = useState<PlanTier>("FREE");
  const [overrideLimits, setOverrideLimits] = useState(false);
  const [customLimits, setCustomLimits] = useState<PlanLimits>({
    maxTeachers: 3,
    maxStudents: 50,
    maxPapersPerMonth: 15,
    maxQuestions: 200,
    maxAiGenerationsPerMonth: 0,
    storageLimitMb: 150,
  });
  const [moduleOverrides, setModuleOverrides] = useState<Partial<Record<ModuleId, boolean>>>({});
  const [customExpiryDate, setCustomExpiryDate] = useState("");
  const [billingCycle, setBillingCycle] = useState<"MONTHLY" | "ANNUAL" | "LIFETIME">("MONTHLY");
  const [customNotes, setCustomNotes] = useState("");

  // Count schools per tier
  const tierCounts = schools.reduce<Record<PlanTier, number>>(
    (acc, s) => {
      acc[s.planTier] = (acc[s.planTier] || 0) + 1;
      return acc;
    },
    { FREE: 0, STARTER: 0, PRO: 0, ENTERPRISE: 0 }
  );

  const filteredSchools = schools.filter((s) => {
    const matchesTier = tierFilter === "ALL" || s.planTier === tierFilter;
    const matchesSearch =
      !search ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.slug.toLowerCase().includes(search.toLowerCase());
    return matchesTier && matchesSearch;
  });

  const handleOpenCustomizer = (school: SchoolRow) => {
    setSelectedSchool(school);
    setPlanTier(school.planTier);

    const effective = getEffectiveSchoolPlan(school.planTier, school.planConfig);
    const existingConfig: SchoolPlanConfig = school.planConfig || {};

    const hasCustomLimits = Boolean(
      existingConfig.customLimits && Object.keys(existingConfig.customLimits).length > 0
    );

    setOverrideLimits(hasCustomLimits);
    setCustomLimits({ ...effective.limits });
    setModuleOverrides({ ...(existingConfig.moduleOverrides || {}) });
    setCustomExpiryDate(
      existingConfig.customExpiryDate
        ? existingConfig.customExpiryDate.split("T")[0]
        : ""
    );
    setBillingCycle(existingConfig.billingCycle || "MONTHLY");
    setCustomNotes(existingConfig.customNotes || "");
  };

  const handleTierChange = (newTier: PlanTier) => {
    setPlanTier(newTier);
    if (!overrideLimits) {
      const defaultLimits = DEFAULT_PLANS[newTier].limits;
      setCustomLimits({ ...defaultLimits });
    }
  };

  const handleSavePlan = () => {
    if (!selectedSchool) return;

    startTransition(async () => {
      const planConfig: SchoolPlanConfig = {
        customLimits: overrideLimits ? customLimits : undefined,
        moduleOverrides: Object.keys(moduleOverrides).length > 0 ? moduleOverrides : undefined,
        customExpiryDate: customExpiryDate ? new Date(customExpiryDate).toISOString() : null,
        billingCycle,
        customNotes: customNotes.trim() || undefined,
        isCustomPlan: overrideLimits || Object.keys(moduleOverrides).length > 0,
      };

      const res = await updateSchoolPlan({
        schoolId: selectedSchool.id,
        planTier,
        planConfig,
      });

      if (!res.success) {
        toast.error(res.error || "Failed to update school plan.");
        return;
      }

      toast.success(`Plan updated for ${selectedSchool.name}`);
      setSelectedSchool(null);
      router.refresh();
    });
  };

  const handleResetToTierDefaults = () => {
    const base = DEFAULT_PLANS[planTier];
    setOverrideLimits(false);
    setCustomLimits({ ...base.limits });
    setModuleOverrides({});
    toast.info(`Reset to default ${base.name} limits and modules.`);
  };

  // Group modules by category
  const moduleCategories = [
    {
      key: "core",
      label: "Core Tools & Keyboard",
      modules: Object.values(AVAILABLE_MODULES).filter((m) => m.category === "core"),
    },
    {
      key: "authoring",
      label: "Paper Authoring & AI Generation",
      modules: Object.values(AVAILABLE_MODULES).filter((m) => m.category === "authoring"),
    },
    {
      key: "delivery",
      label: "Delivery, Assignments & Reports",
      modules: Object.values(AVAILABLE_MODULES).filter((m) => m.category === "delivery"),
    },
    {
      key: "enterprise",
      label: "Enterprise & White-Labeling",
      modules: Object.values(AVAILABLE_MODULES).filter((m) => m.category === "enterprise"),
    },
  ];

  return (
    <div className="space-y-8">
      {/* SaaS Tier Cards */}
      <div>
        <div className="mb-4">
          <h2 className="text-xl font-bold font-[Rasa] text-foreground">
            SaaS Plan Tiers & Entitlements
          </h2>
          <p className="text-sm text-muted-foreground font-[Nunito]">
            Standard platform tiers. You can customize limits and module access individually for any school tenant below.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {(["FREE", "STARTER", "PRO", "ENTERPRISE"] as PlanTier[]).map((tierKey) => {
            const plan = DEFAULT_PLANS[tierKey];
            const count = tierCounts[tierKey] || 0;
            const isEnterprise = tierKey === "ENTERPRISE";
            const isPro = tierKey === "PRO";

            return (
              <Card
                key={tierKey}
                className={`relative overflow-hidden transition-all duration-200 border-border/60 ${
                  isPro
                    ? "ring-2 ring-primary/60 dark:ring-primary shadow-sm"
                    : isEnterprise
                    ? "bg-gradient-to-b from-amber-500/5 via-transparent to-transparent border-amber-500/30"
                    : ""
                }`}
              >
                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  <span
                    className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full ${
                      tierKey === "FREE"
                        ? "bg-muted text-muted-foreground"
                        : tierKey === "STARTER"
                        ? "bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/20"
                        : tierKey === "PRO"
                        ? "bg-primary/15 text-primary border border-primary/25"
                        : "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/20"
                    }`}
                  >
                    {plan.badge}
                  </span>
                </div>

                <CardHeader className="pb-2">
                  <CardTitle className="text-lg font-bold font-[Rasa] flex items-center gap-2">
                    {tierKey === "ENTERPRISE" ? (
                      <Crown className="w-4 h-4 text-amber-500" />
                    ) : tierKey === "PRO" ? (
                      <Sparkles className="w-4 h-4 text-primary" />
                    ) : tierKey === "STARTER" ? (
                      <Zap className="w-4 h-4 text-blue-500" />
                    ) : (
                      <Layers className="w-4 h-4 text-muted-foreground" />
                    )}
                    {plan.name}
                  </CardTitle>
                  <CardDescription className="text-xs line-clamp-2">
                    {plan.description}
                  </CardDescription>
                  <div className="pt-2 flex items-baseline gap-1">
                    <span className="text-2xl font-extrabold text-foreground font-[Rasa]">
                      {plan.priceMonthly === 0 ? "₹0" : `₹${plan.priceMonthly * 80}`}
                    </span>
                    <span className="text-xs text-muted-foreground">/ month</span>
                  </div>
                </CardHeader>

                <CardContent className="pt-2 space-y-3 text-xs font-[Nunito]">
                  <div className="p-2.5 rounded-lg bg-muted/40 border border-border/40 space-y-1.5">
                    <div className="flex justify-between text-muted-foreground">
                      <span>Teachers:</span>
                      <strong className="text-foreground">
                        {plan.limits.maxTeachers === -1 ? "Unlimited" : plan.limits.maxTeachers}
                      </strong>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Students:</span>
                      <strong className="text-foreground">
                        {plan.limits.maxStudents === -1 ? "Unlimited" : plan.limits.maxStudents}
                      </strong>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Papers / Month:</span>
                      <strong className="text-foreground">
                        {plan.limits.maxPapersPerMonth === -1 ? "Unlimited" : plan.limits.maxPapersPerMonth}
                      </strong>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>AI Generations:</span>
                      <strong className="text-foreground">
                        {plan.limits.maxAiGenerationsPerMonth} / mo
                      </strong>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-border/40 text-xs">
                    <span className="text-muted-foreground">Active Schools:</span>
                    <span className="font-semibold px-2 py-0.5 rounded bg-background border border-border/60">
                      {count} {count === 1 ? "tenant" : "tenants"}
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* School Customization Table */}
      <Card className="border-border/60">
        <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4">
          <div>
            <CardTitle className="text-xl font-bold font-[Rasa] flex items-center gap-2">
              <Sliders className="w-5 h-5 text-primary" />
              School-Wise Plan & Module Access Overrides
            </CardTitle>
            <CardDescription className="font-[Nunito] text-xs">
              Configure custom limits, unlock enterprise modules, or grant tailored packages for individual institutions.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-48 sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search school name or slug..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 h-9 text-xs"
              />
            </div>
            <Select value={tierFilter} onValueChange={(val) => setTierFilter(val || "ALL")}>
              <SelectTrigger className="w-[140px] h-9 text-xs">
                <SelectValue placeholder="All Tiers" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Tiers</SelectItem>
                <SelectItem value="FREE">Free</SelectItem>
                <SelectItem value="STARTER">Starter</SelectItem>
                <SelectItem value="PRO">Pro</SelectItem>
                <SelectItem value="ENTERPRISE">Enterprise</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className="font-[Nunito] font-semibold text-xs">School Tenant</TableHead>
                  <TableHead className="font-[Nunito] font-semibold text-xs">Assigned Tier</TableHead>
                  <TableHead className="font-[Nunito] font-semibold text-xs">Teachers Quota</TableHead>
                  <TableHead className="font-[Nunito] font-semibold text-xs">Students Quota</TableHead>
                  <TableHead className="font-[Nunito] font-semibold text-xs">Custom Overrides</TableHead>
                  <TableHead className="font-[Nunito] font-semibold text-xs">Status</TableHead>
                  <TableHead className="font-[Nunito] font-semibold text-xs text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSchools.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-32 text-center text-muted-foreground text-sm">
                      No schools match the selected filter.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredSchools.map((school) => {
                    const effective = getEffectiveSchoolPlan(school.planTier, school.planConfig);
                    const hasOverrides =
                      Boolean(school.planConfig?.customLimits && Object.keys(school.planConfig.customLimits).length > 0) ||
                      Boolean(school.planConfig?.moduleOverrides && Object.keys(school.planConfig.moduleOverrides).length > 0);

                    return (
                      <TableRow key={school.id} className="hover:bg-muted/30">
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-semibold text-sm text-foreground">{school.name}</span>
                            <span className="text-xs text-muted-foreground font-mono">/{school.slug}</span>
                          </div>
                        </TableCell>

                        <TableCell>
                          <span
                            className={`inline-flex items-center text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                              school.planTier === "FREE"
                                ? "bg-muted text-muted-foreground border-border"
                                : school.planTier === "STARTER"
                                ? "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20"
                                : school.planTier === "PRO"
                                ? "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20"
                                : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20"
                            }`}
                          >
                            {school.planTier}
                          </span>
                        </TableCell>

                        <TableCell className="text-xs">
                          <span className="font-medium text-foreground">{school.teachers}</span>
                          <span className="text-muted-foreground">
                            {" "}
                            / {effective.limits.maxTeachers === -1 ? "∞" : effective.limits.maxTeachers}
                          </span>
                        </TableCell>

                        <TableCell className="text-xs">
                          <span className="font-medium text-foreground">{school.students}</span>
                          <span className="text-muted-foreground">
                            {" "}
                            / {effective.limits.maxStudents === -1 ? "∞" : effective.limits.maxStudents}
                          </span>
                        </TableCell>

                        <TableCell>
                          {hasOverrides ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                              <Sparkles className="w-3 h-3" />
                              Customized
                            </span>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">Default</span>
                          )}
                        </TableCell>

                        <TableCell>
                          <span
                            className={`inline-block w-2 h-2 rounded-full mr-2 ${
                              school.isActive ? "bg-emerald-500" : "bg-red-500"
                            }`}
                          />
                          <span className="text-xs text-muted-foreground">
                            {school.isActive ? "Active" : "Suspended"}
                          </span>
                        </TableCell>

                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 text-xs font-[Nunito]"
                            onClick={() => handleOpenCustomizer(school)}
                          >
                            <Sliders className="w-3.5 h-3.5" />
                            Configure Access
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

      {/* Plan & Module Customizer Modal */}
      {selectedSchool && (
        <Dialog open={Boolean(selectedSchool)} onOpenChange={(open) => !open && setSelectedSchool(null)}>
          <DialogContent className="w-[96vw] sm:max-w-4xl md:max-w-5xl lg:max-w-6xl max-h-[92vh] overflow-y-auto p-6 sm:p-8">
            <DialogHeader>
              <div className="flex items-center justify-between">
                <div>
                  <DialogTitle className="text-xl font-bold font-[Rasa] flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-primary" />
                    Configure Plan & Modules: {selectedSchool.name}
                  </DialogTitle>
                  <DialogDescription className="text-xs font-[Nunito] mt-1">
                    Manage tier subscription, grant custom quota overrides, and toggle individual module access.
                  </DialogDescription>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleResetToTierDefaults}
                  className="h-8 text-xs gap-1 text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset to Tier Defaults
                </Button>
              </div>
            </DialogHeader>

            <div className="space-y-6 py-2">
              {/* Plan Tier & Billing */}
              <div className="p-4 rounded-xl bg-muted/40 border border-border/60 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Base Subscription Tier</Label>
                  <Select value={planTier} onValueChange={(val) => handleTierChange(val as PlanTier)}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="FREE">Free Trial</SelectItem>
                      <SelectItem value="STARTER">Starter School</SelectItem>
                      <SelectItem value="PRO">Pro Campus</SelectItem>
                      <SelectItem value="ENTERPRISE">Enterprise District</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Billing Frequency</Label>
                  <Select
                    value={billingCycle}
                    onValueChange={(val) => setBillingCycle(val as any)}
                  >
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MONTHLY">Monthly</SelectItem>
                      <SelectItem value="ANNUAL">Annual (Prepaid)</SelectItem>
                      <SelectItem value="LIFETIME">Lifetime / Institutional</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Custom Expiry Date</Label>
                  <Input
                    type="date"
                    className="h-9 text-xs"
                    value={customExpiryDate}
                    onChange={(e) => setCustomExpiryDate(e.target.value)}
                  />
                </div>
              </div>

              {/* Custom Limits Overrides */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold font-[Rasa] text-foreground">
                      Quota & Usage Limit Overrides
                    </h3>
                    <p className="text-xs text-muted-foreground font-[Nunito]">
                      Override standard limits specifically for this school. Enter -1 for unlimited.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Label htmlFor="override-toggle" className="text-xs cursor-pointer">
                      Enable Overrides
                    </Label>
                    <Switch
                      id="override-toggle"
                      checked={overrideLimits}
                      onCheckedChange={setOverrideLimits}
                    />
                  </div>
                </div>

                {overrideLimits && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 rounded-xl border border-primary/20 bg-primary/5">
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Max Teachers</Label>
                      <Input
                        type="number"
                        className="h-8 text-xs bg-background"
                        value={customLimits.maxTeachers}
                        onChange={(e) =>
                          setCustomLimits({ ...customLimits, maxTeachers: parseInt(e.target.value) || 0 })
                        }
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Max Students</Label>
                      <Input
                        type="number"
                        className="h-8 text-xs bg-background"
                        value={customLimits.maxStudents}
                        onChange={(e) =>
                          setCustomLimits({ ...customLimits, maxStudents: parseInt(e.target.value) || 0 })
                        }
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Papers / Month</Label>
                      <Input
                        type="number"
                        className="h-8 text-xs bg-background"
                        value={customLimits.maxPapersPerMonth}
                        onChange={(e) =>
                          setCustomLimits({
                            ...customLimits,
                            maxPapersPerMonth: parseInt(e.target.value) || 0,
                          })
                        }
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Question Bank Limit</Label>
                      <Input
                        type="number"
                        className="h-8 text-xs bg-background"
                        value={customLimits.maxQuestions}
                        onChange={(e) =>
                          setCustomLimits({ ...customLimits, maxQuestions: parseInt(e.target.value) || 0 })
                        }
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">AI Generations / Mo</Label>
                      <Input
                        type="number"
                        className="h-8 text-xs bg-background"
                        value={customLimits.maxAiGenerationsPerMonth}
                        onChange={(e) =>
                          setCustomLimits({
                            ...customLimits,
                            maxAiGenerationsPerMonth: parseInt(e.target.value) || 0,
                          })
                        }
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Storage (MB)</Label>
                      <Input
                        type="number"
                        className="h-8 text-xs bg-background"
                        value={customLimits.storageLimitMb}
                        onChange={(e) =>
                          setCustomLimits({
                            ...customLimits,
                            storageLimitMb: parseInt(e.target.value) || 0,
                          })
                        }
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Module Access Gating */}
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold font-[Rasa] text-foreground">
                    Granular Module Entitlements
                  </h3>
                  <p className="text-xs text-muted-foreground font-[Nunito]">
                    Toggle specific platform features on or off. Checked items are active for this school.
                  </p>
                </div>

                <div className="space-y-4">
                  {moduleCategories.map((cat) => (
                    <div key={cat.key} className="space-y-2">
                      <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                        {cat.label}
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {cat.modules.map((mod) => {
                          const baseIncluded = DEFAULT_PLANS[planTier].includedModules.includes(mod.id);
                          const overrideVal = moduleOverrides[mod.id];
                          const isEnabled = overrideVal !== undefined ? overrideVal : baseIncluded;

                          return (
                            <div
                              key={mod.id}
                              onClick={() => {
                                setModuleOverrides((prev) => ({
                                  ...prev,
                                  [mod.id]: !isEnabled,
                                }));
                              }}
                              className={`p-3 rounded-lg border text-left cursor-pointer transition-all flex items-start gap-3 select-none ${
                                isEnabled
                                  ? "bg-card border-primary/30 shadow-xs"
                                  : "bg-muted/20 border-border/40 opacity-70"
                              }`}
                            >
                              <div
                                className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                                  isEnabled
                                    ? "bg-primary border-primary text-primary-foreground"
                                    : "border-muted-foreground/40 bg-background"
                                }`}
                              >
                                {isEnabled && <Check className="w-3 h-3 stroke-[3]" />}
                              </div>

                              <div className="flex-1 space-y-0.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-foreground">
                                    {mod.name}
                                  </span>
                                  {overrideVal !== undefined && (
                                    <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                      Custom
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-muted-foreground leading-snug">
                                  {mod.description}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Internal Admin Notes */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Super Admin Internal Notes</Label>
                <Input
                  placeholder="e.g. Approved custom 500 AI calls grant for annual conference trial."
                  className="h-9 text-xs"
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                size="sm"
                className="text-xs"
                onClick={() => setSelectedSchool(null)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                className="text-xs gap-1.5"
                onClick={handleSavePlan}
                disabled={isPending}
              >
                {isPending ? "Saving changes..." : "Save Plan & Access"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
