"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ShieldCheck,
  Shield,
  Plus,
  Pencil,
  Trash2,
  Copy,
  Users,
  CheckCircle2,
  Check,
  FileText,
  HelpCircle,
  FolderTree,
  UserCheck,
  PenLine,
  Settings,
  Sparkles,
  Lock,
  ChevronDown,
  ChevronRight,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  PERMISSION_CATEGORIES,
  ROLE_PRESETS,
  ALL_PERMISSIONS,
  type PermissionCode,
} from "@/lib/permissions";
import {
  saveSchoolRole,
  deleteSchoolRole,
  type SchoolRoleDTO,
} from "./actions";

// Category Icons lookup
const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  papers: FileText,
  questions: HelpCircle,
  curriculum: FolderTree,
  users: Users,
  grading: PenLine,
  settings: Settings,
};

interface RolesClientProps {
  roles: SchoolRoleDTO[];
  schoolId?: string;
  isAudit?: boolean;
}

export function RolesClient({ roles: initialRoles, schoolId, isAudit }: RolesClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Dialog State
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<SchoolRoleDTO | null>(null);
  const [roleToDelete, setRoleToDelete] = useState<SchoolRoleDTO | null>(null);

  // Form State
  const [roleName, setRoleName] = useState("");
  const [roleDescription, setRoleDescription] = useState("");
  const [selectedPerms, setSelectedPerms] = useState<Set<string>>(new Set());
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    papers: true,
    questions: true,
    curriculum: true,
    users: true,
    grading: true,
    settings: true,
  });

  // Open Create Dialog
  const handleOpenCreate = () => {
    setSelectedRole(null);
    setRoleName("");
    setRoleDescription("");
    setSelectedPerms(new Set());
    setDialogOpen(true);
  };

  // Open Edit Dialog
  const handleOpenEdit = (role: SchoolRoleDTO) => {
    setSelectedRole(role);
    setRoleName(role.name);
    setRoleDescription(role.description || "");
    setSelectedPerms(new Set(role.permissions));
    setDialogOpen(true);
  };

  // Open Duplicate Dialog
  const handleDuplicate = (role: SchoolRoleDTO) => {
    setSelectedRole(null);
    setRoleName(`${role.name} (Copy)`);
    setRoleDescription(role.description || "");
    setSelectedPerms(new Set(role.permissions));
    setDialogOpen(true);
  };

  // Toggle Single Permission
  const togglePermission = (code: string) => {
    setSelectedPerms((prev) => {
      const next = new Set(prev);
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.add(code);
      }
      return next;
    });
  };

  // Toggle Category All Permissions
  const toggleCategory = (categoryId: string) => {
    const cat = PERMISSION_CATEGORIES.find((c) => c.id === categoryId);
    if (!cat) return;

    const catCodes = cat.permissions.map((p) => p.code);
    const allSelected = catCodes.every((c) => selectedPerms.has(c));

    setSelectedPerms((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        catCodes.forEach((c) => next.delete(c));
      } else {
        catCodes.forEach((c) => next.add(c));
      }
      return next;
    });
  };

  // Apply a Preset
  const handleApplyPreset = (presetSlug: string) => {
    const preset = ROLE_PRESETS.find((p) => p.slug === presetSlug);
    if (!preset) return;
    setSelectedPerms(new Set(preset.permissions));
    if (!roleName) {
      setRoleName(preset.name);
    }
    if (!roleDescription) {
      setRoleDescription(preset.description);
    }
    toast.info(`Applied "${preset.name}" preset permissions.`);
  };

  // Select / Clear All
  const handleSelectAll = () => {
    setSelectedPerms(new Set(ALL_PERMISSIONS));
  };
  const handleClearAll = () => {
    setSelectedPerms(new Set());
  };

  // Save Role Handler
  const handleSaveRole = async () => {
    if (!roleName.trim()) {
      toast.error("Please enter a role name.");
      return;
    }

    startTransition(async () => {
      const res = await saveSchoolRole({
        id: selectedRole?.id,
        name: roleName.trim(),
        description: roleDescription.trim(),
        permissions: Array.from(selectedPerms),
        schoolId,
      });

      if (res.success) {
        toast.success(
          selectedRole ? "Role updated successfully." : "Custom role created successfully."
        );
        setDialogOpen(false);
        router.refresh();
      } else {
        toast.error(res.error || "Failed to save role.");
      }
    });
  };

  // Delete Role Handler
  const handleDeleteRole = async () => {
    if (!roleToDelete) return;

    startTransition(async () => {
      const res = await deleteSchoolRole(roleToDelete.id, schoolId);
      if (res.success) {
        toast.success(`Role "${roleToDelete.name}" deleted.`);
        setDeleteConfirmOpen(false);
        setRoleToDelete(null);
        router.refresh();
      } else {
        toast.error(res.error || "Failed to delete role.");
      }
    });
  };

  const systemRoles = initialRoles.filter((r) => r.isSystem);
  const customRoles = initialRoles.filter((r) => !r.isSystem);

  return (
    <div className="space-y-6 p-6">
      {/* Header Banner */}
      <div className="card p-4 mb-4">
        <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-3">
            <div
              className="saas-icon-box"
              style={{ backgroundColor: "rgba(79, 70, 229, 0.12)", color: "#4f46e5" }}
            >
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <div className="d-flex align-items-center gap-2">
                <h1 className="h4 fw-bold mb-0 text-body">Roles &amp; Permissions</h1>
                <Badge variant="secondary">રોલ્સ અને પરમિશન્સ</Badge>
              </div>
              <p className="small text-body-secondary mb-0 mt-1">
                Configure granular access rights for paper setters, exam in-charges, reviewers, and teachers.
              </p>
            </div>
          </div>

          <Button onClick={handleOpenCreate}>
            <Plus size={16} />
            Create Custom Role
          </Button>
        </div>
      </div>

      {/* Role Stats Summary Cards */}
      <div className="row g-3 g-lg-4 mb-4">
        <div className="col-12 col-md-4">
          <Card className="saas-stat-card h-100">
            <CardContent className="p-4">
              <p className="small fw-semibold text-body-secondary text-uppercase mb-1">
                Total Staff Roles
              </p>
              <h2 className="display-6 fw-bold mb-1 text-body">{initialRoles.length}</h2>
              <p className="small text-body-secondary mb-0">
                {systemRoles.length} system presets, {customRoles.length} custom defined
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="col-12 col-md-4">
          <Card className="saas-stat-card h-100">
            <CardContent className="p-4">
              <p className="small fw-semibold text-body-secondary text-uppercase mb-1">
                System Presets
              </p>
              <h2 className="display-6 fw-bold mb-1 text-primary">{systemRoles.length}</h2>
              <p className="small text-body-secondary mb-0">
                Built-in workflows (Exam In-Charge, HOD, Reviewer)
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="col-12 col-md-4">
          <Card className="saas-stat-card h-100">
            <CardContent className="p-4">
              <p className="small fw-semibold text-body-secondary text-uppercase mb-1">
                Assigned Staff
              </p>
              <h2 className="display-6 fw-bold mb-1 text-success">
                {initialRoles.reduce((acc, r) => acc + r.userCount, 0)}
              </h2>
              <p className="small text-body-secondary mb-0">
                Staff members mapped to customized roles
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Roles List */}
      <div className="d-flex flex-column gap-3">
        <div className="d-flex align-items-center justify-content-between">
          <h2 className="h5 fw-bold mb-0 text-body">
            Configured Roles ({initialRoles.length})
          </h2>
        </div>

        <div className="row g-3 g-lg-4">
          {initialRoles.map((role) => {
            const permCount = role.permissions.length;
            const isAll = permCount === ALL_PERMISSIONS.length;

            return (
              <div key={role.id} className="col-12 col-md-6 col-lg-4">
              <Card
                className="group relative h-100 d-flex flex-column justify-content-between transition-all"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-base font-semibold group-hover:text-primary transition-colors">
                          {role.name}
                        </CardTitle>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {role.description || "No description provided."}
                      </p>
                    </div>

                    {role.isSystem ? (
                      <Badge variant="outline" className="shrink-0 gap-1 text-[11px] font-normal border-primary/30 text-primary bg-primary/5">
                        <Lock className="h-3 w-3" />
                        Default
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="shrink-0 gap-1 text-[11px] font-normal">
                        <Sparkles className="h-3 w-3 text-amber-500" />
                        Custom
                      </Badge>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pb-4">
                  {/* Permissions count & coverage */}
                  <div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
                      <span className="font-medium">Permissions Granted</span>
                      <span className="font-semibold text-foreground">
                        {isAll ? `Full Access (All ${ALL_PERMISSIONS.length})` : `${permCount} / ${ALL_PERMISSIONS.length}`}
                      </span>
                    </div>

                    {/* Progress indicator */}
                    <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{
                          width: `${Math.round((permCount / ALL_PERMISSIONS.length) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Category Pill Badges */}
                  <div className="flex flex-wrap gap-1">
                    {PERMISSION_CATEGORIES.map((cat) => {
                      const countInCat = cat.permissions.filter((p) =>
                        role.permissions.includes(p.code)
                      ).length;
                      if (countInCat === 0) return null;

                      return (
                        <span
                          key={cat.id}
                          className="inline-flex items-center gap-1 rounded-md bg-secondary/80 px-2 py-0.5 text-[10px] font-medium text-foreground"
                          title={`${cat.label}: ${countInCat}/${cat.permissions.length} permissions`}
                        >
                          <Check className="h-2.5 w-2.5 text-emerald-600 dark:text-emerald-400" />
                          {cat.label.split(" ")[0]} ({countInCat})
                        </span>
                      );
                    })}
                  </div>

                  {/* Assigned Staff Count */}
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground pt-1 border-t border-border/40">
                    <Users className="h-3.5 w-3.5" />
                    <span>
                      {role.userCount === 0
                        ? "No staff currently assigned"
                        : `${role.userCount} staff member${role.userCount > 1 ? "s" : ""} assigned`}
                    </span>
                  </div>
                </CardContent>

                {/* Card Actions */}
                <div className="flex items-center justify-between border-t border-border/50 bg-muted/20 px-4 py-2.5 rounded-b-lg">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDuplicate(role)}
                    className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                    title="Duplicate as new custom role"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Clone
                  </Button>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenEdit(role)}
                      className="h-8 gap-1.5 text-xs font-medium"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Configure
                    </Button>

                    {!role.isSystem && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setRoleToDelete(role);
                          setDeleteConfirmOpen(true);
                        }}
                        className="h-8 w-8 p-0 text-destructive/80 hover:bg-destructive/10 hover:text-destructive"
                        title="Delete Role"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
              </div>
            );
          })}
        </div>
      </div>

      {/* Role Editor Modal */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-xl font-bold font-[Rasa]">
                  {selectedRole ? `Configure "${selectedRole.name}"` : "Create Custom Role"}
                </DialogTitle>
                <DialogDescription className="text-xs">
                  {selectedRole?.isSystem
                    ? "Modify permissions for this system preset role."
                    : "Name the role and select the permissions granted to assigned staff."}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
            {/* Basic Info */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="role-name" className="text-xs font-semibold">
                  Role Title <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="role-name"
                  placeholder="e.g. Senior Paper Moderator"
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="role-desc" className="text-xs font-semibold">
                  Description
                </Label>
                <Input
                  id="role-desc"
                  placeholder="Briefly describe responsibilities..."
                  value={roleDescription}
                  onChange={(e) => setRoleDescription(e.target.value)}
                />
              </div>
            </div>

            {/* Presets Toolbar */}
            <div className="rounded-lg border border-border/80 bg-muted/30 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                  Quick Presets & Bulk Actions
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleSelectAll}
                    className="h-7 text-xs px-2"
                  >
                    Select All
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleClearAll}
                    className="h-7 text-xs px-2 text-muted-foreground"
                  >
                    Clear All
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {ROLE_PRESETS.map((preset) => (
                  <Button
                    key={preset.slug}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleApplyPreset(preset.slug)}
                    className="h-7 text-xs bg-background hover:bg-primary/10 hover:text-primary transition-colors"
                  >
                    {preset.name}
                  </Button>
                ))}
              </div>
            </div>

            {/* Permission Matrix Accordion / Category Groups */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Permissions Matrix ({selectedPerms.size} selected)
                </Label>
              </div>

              <div className="space-y-3">
                {PERMISSION_CATEGORIES.map((category) => {
                  const CatIcon = CATEGORY_ICONS[category.id] || Shield;
                  const catCodes = category.permissions.map((p) => p.code);
                  const selectedInCat = catCodes.filter((c) => selectedPerms.has(c)).length;
                  const allSelectedInCat =
                    selectedInCat === catCodes.length && catCodes.length > 0;
                  const isExpanded = expandedCategories[category.id] ?? true;

                  return (
                    <div
                      key={category.id}
                      className="rounded-lg border border-border bg-card overflow-hidden shadow-xs"
                    >
                      {/* Category Header */}
                      <div className="flex items-center justify-between bg-muted/40 px-4 py-2.5 select-none border-b border-border/50">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCategories((prev) => ({
                              ...prev,
                              [category.id]: !prev[category.id],
                            }))
                          }
                          className="flex items-center gap-2.5 text-left font-medium text-sm text-foreground hover:text-primary transition-colors"
                        >
                          <CatIcon className="h-4 w-4 text-primary" />
                          <span>{category.label}</span>
                          <span className="text-xs text-muted-foreground font-normal">
                            ({category.labelGu})
                          </span>
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                          )}
                        </button>

                        <div className="flex items-center gap-2">
                          <Badge
                            variant={selectedInCat > 0 ? "default" : "secondary"}
                            className="text-[11px] font-mono px-2 py-0 h-5"
                          >
                            {selectedInCat} / {catCodes.length}
                          </Badge>

                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleCategory(category.id)}
                            className="h-6 text-[11px] px-2 text-muted-foreground hover:text-foreground"
                          >
                            {allSelectedInCat ? "Deselect All" : "Select All"}
                          </Button>
                        </div>
                      </div>

                      {/* Category Permissions List */}
                      {isExpanded && (
                        <div className="p-3 grid gap-2.5 sm:grid-cols-2">
                          {category.permissions.map((perm) => {
                            const isChecked = selectedPerms.has(perm.code);
                            const checkboxId = `perm-${perm.code}`;

                            return (
                              <div
                                key={perm.code}
                                onClick={() => togglePermission(perm.code)}
                                className={`flex items-start gap-3 p-2.5 rounded-md border transition-all cursor-pointer ${
                                  isChecked
                                    ? "border-primary/50 bg-primary/5 shadow-xs"
                                    : "border-border/50 bg-background hover:bg-muted/40"
                                }`}
                              >
                                <Checkbox
                                  id={checkboxId}
                                  checked={isChecked}
                                  onCheckedChange={() => togglePermission(perm.code)}
                                  className="mt-0.5"
                                />
                                <div className="space-y-0.5 select-none flex-1">
                                  <div className="flex items-baseline justify-between gap-1">
                                    <label
                                      htmlFor={checkboxId}
                                      className="text-xs font-semibold text-foreground cursor-pointer"
                                    >
                                      {perm.label}
                                    </label>
                                    <span className="text-[11px] text-muted-foreground font-normal">
                                      {perm.labelGu}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-muted-foreground leading-tight">
                                    {perm.description}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <DialogFooter className="px-6 py-4 border-t border-border bg-muted/20">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSaveRole}
              disabled={isPending}
              className="gap-2 font-medium"
            >
              {isPending && <CheckCircle2 className="h-4 w-4 animate-spin" />}
              Save Role & Permissions
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-destructive flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              Delete Role
            </DialogTitle>
            <DialogDescription className="pt-2 text-sm">
              Are you sure you want to delete the role{" "}
              <strong className="text-foreground">{roleToDelete?.name}</strong>?
              {roleToDelete && roleToDelete.userCount > 0 && (
                <span className="mt-2 block p-2 rounded bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs">
                  Warning: There are currently {roleToDelete.userCount} staff member(s) assigned to
                  this role. They will automatically revert to default teacher permissions.
                </span>
              )}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteConfirmOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteRole}
              disabled={isPending}
            >
              {isPending ? "Deleting..." : "Confirm Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
