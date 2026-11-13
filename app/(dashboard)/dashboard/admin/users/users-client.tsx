"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { ColumnDef, ColumnFiltersState } from "@tanstack/react-table";
import { useConfirm } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DataTable,
  DataTableColumnHeader,
} from "@/components/ui/data-table";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Pencil,
  KeyRound,
  Trash2,
  Plus,
  ShieldAlert,
  Copy,
  Check,
  Users,
  Upload,
  GraduationCap,
  Briefcase,
  ArrowRight,
} from "lucide-react";
import { formatDateISO } from "@/lib/utils";
import { createUser, deleteUser, resetUserPassword, updateUser } from "./actions";
import { ImportStudentsDialog } from "./import-students-dialog";
import type { UserRole } from "@/types";

export type AdminUserRow = {
  id: string;
  name: string | null;
  email: string;
  role: UserRole;
  schoolRoleId: string | null;
  schoolRoleName: string | null;
  className: string | null;
  isActive: boolean;
  subjectIds: string[];
  subjectNames: string[];
};

export type SubjectOption = {
  id: string;
  name: string;
  className: string;
};

export type SchoolRoleOption = {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
};

type ClassOption = { id: string; name: string };

const ROLE_LABELS: Record<string, string> = {
  TEACHER: "Teacher",
  STUDENT: "Student",
};

const STATUS_STYLE = {
  completed: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  failed: "border-rose-500/30 bg-rose-500/10 text-rose-400",
  partial: "border-amber-500/30 bg-amber-500/10 text-amber-400",
} as const;

function RolePill({ role }: { role: string }) {
  const isTeacher = role === "TEACHER";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
        isTeacher
          ? "bg-violet-500/10 text-violet-400 ring-violet-500/30"
          : "bg-sky-500/10 text-sky-400 ring-sky-500/30"
      }`}
    >
      {ROLE_LABELS[role] ?? role}
    </span>
  );
}

const EMPTY_FORM = {
  name: "",
  email: "",
  password: "",
  role: "STUDENT",
  classLevelId: "",
  schoolRoleId: "",
  subjectIds: [] as string[],
};

function SubjectPicker({
  options,
  value,
  onChange,
}: {
  options: SubjectOption[];
  value: string[];
  onChange: (subjectIds: string[]) => void;
}) {
  const grouped = useMemo(() => {
    const map = new Map<string, SubjectOption[]>();
    for (const o of options) {
      const list = map.get(o.className) ?? [];
      list.push(o);
      map.set(o.className, list);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [options]);

  return (
    <div className="max-h-52 space-y-3 overflow-y-auto rounded-lg border border-slate-800 p-3">
      {grouped.length === 0 && (
        <p className="text-xs text-muted-foreground">
          No subjects set up yet — add subjects under Classes first.
        </p>
      )}
      {grouped.map(([className, subs]) => (
        <div key={className}>
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {className}
          </p>
          <div className="space-y-1.5">
            {subs.map((s) => {
              const checked = value.includes(s.id);
              return (
                <label key={s.id} className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      onChange(checked ? value.filter((v) => v !== s.id) : [...value, s.id])
                    }
                    className="size-4 accent-blue-600"
                  />
                  {s.name}
                </label>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export type ImportHistoryRow = {
  id: string;
  fileName: string;
  kind: "QUESTION" | "STUDENT";
  status: "PENDING" | "PARTIAL" | "COMPLETED" | "FAILED";
  totalCount: number;
  successCount: number;
  failedCount: number;
  createdAt: string;
};

export function UsersClient({
  users,
  classes,
  subjects,
  schoolRoles = [],
  schoolName,
  isAudit,
  auditSchoolId,
  importHistory,
}: {
  users: AdminUserRow[];
  classes: ClassOption[];
  subjects: SubjectOption[];
  schoolRoles?: SchoolRoleOption[];
  schoolName: string;
  isAudit: boolean;
  auditSchoolId: string;
  importHistory: ImportHistoryRow[];
}) {
  const router = useRouter();
  const { confirm, confirmElement, confirmReset } = useConfirm();

  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);

  // Add dialog
  const [addOpen, setAddOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  // Bulk import dialog
  const [importOpen, setImportOpen] = useState(false);

  // Edit dialog
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<AdminUserRow | null>(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);

  // Reset dialog
  const [resetOpen, setResetOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<AdminUserRow | null>(null);
  const [tempPassword, setTempPassword] = useState("");
  const [resetting, setResetting] = useState(false);
  const [copied, setCopied] = useState(false);

  function initials(name: string | null) {
    const parts = (name ?? "?").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    if (parts.length === 1) return parts[0][0].toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function resetForm() {
    setForm(EMPTY_FORM);
  }

  // Synchronize role tab with column filters
  const currentRoleFilter = columnFilters.find((f) => f.id === "role")?.value;
  const activeTab: "ALL" | "TEACHER" | "STUDENT" =
    currentRoleFilter === "TEACHER"
      ? "TEACHER"
      : currentRoleFilter === "STUDENT"
        ? "STUDENT"
        : "ALL";

  function handleTabSelect(newTab: "ALL" | "TEACHER" | "STUDENT") {
    setColumnFilters((prev) => {
      const rest = prev.filter((f) => f.id !== "role");
      if (newTab === "ALL") return rest;
      return [...rest, { id: "role", value: newTab }];
    });
  }

  const columns = useMemo<ColumnDef<AdminUserRow>[]>(() => [
    {
      accessorKey: "name",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Name" />,
      cell: ({ row }) => {
        const u = row.original;
        return (
          <div className="flex items-center gap-3">
            <Avatar className="h-8 w-8">
              <AvatarFallback className="bg-primary/20 text-[10px] font-bold">
                {initials(u.name)}
              </AvatarFallback>
            </Avatar>
            <span className="font-[Nunito] text-sm font-medium">{u.name ?? "—"}</span>
          </div>
        );
      },
      filterFn: (row, id, filterValue) => {
        const q = String(filterValue || "").toLowerCase().trim();
        if (!q) return true;
        const name = String(row.original.name ?? "").toLowerCase();
        const email = String(row.original.email ?? "").toLowerCase();
        return name.includes(q) || email.includes(q);
      },
    },
    {
      accessorKey: "email",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Email" />,
      cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.email}</span>,
    },
    {
      accessorKey: "role",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Role" />,
      cell: ({ row }) => {
        const u = row.original;
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <RolePill role={u.role} />
            {u.schoolRoleName && (
              <Badge variant="outline" className="text-[10px] font-normal border-primary/30 text-primary bg-primary/5">
                {u.schoolRoleName}
              </Badge>
            )}
          </div>
        );
      },
      filterFn: (row, id, filterValue) => {
        if (!filterValue || (Array.isArray(filterValue) && filterValue.length === 0)) return true;
        if (Array.isArray(filterValue)) return filterValue.includes(row.getValue(id));
        return row.getValue(id) === filterValue;
      },
    },
    {
      id: "classOrSubjects",
      header: "Class / Subject",
      accessorFn: (row) =>
        row.role === "STUDENT"
          ? (row.className ?? "")
          : (row.subjectNames.join(", ") ?? ""),
      cell: ({ row }) => {
        const u = row.original;
        return (
          <span className="text-sm text-muted-foreground">
            {u.role === "STUDENT"
              ? (u.className ?? "—")
              : u.subjectNames.length > 0
                ? u.subjectNames.join(", ")
                : "—"}
          </span>
        );
      },
    },
    {
      accessorKey: "isActive",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
      cell: ({ row }) => {
        const active = row.original.isActive;
        return active ? (
          <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold bg-emerald-500/10 text-emerald-400 ring-1 ring-inset ring-emerald-500/30">
            Active
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold bg-rose-500/10 text-rose-400 ring-1 ring-inset ring-rose-500/30">
            Inactive
          </span>
        );
      },
      filterFn: (row, id, filterValue) => {
        if (!filterValue || (Array.isArray(filterValue) && filterValue.length === 0)) return true;
        const str = String(row.original.isActive);
        if (Array.isArray(filterValue)) return filterValue.includes(str);
        return str === filterValue;
      },
    },
    {
      id: "actions",
      header: () => <div className="text-right">Actions</div>,
      cell: ({ row }) => {
        const u = row.original;
        return (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              title="Edit"
              onClick={() => openEdit(u)}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              title="Reset password"
              onClick={() => openReset(u)}
            >
              <KeyRound className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              title="Delete"
              className="text-red-400 hover:text-red-300"
              onClick={() => void handleDelete(u)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        );
      },
    },
  ], [classes]);

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    const result = await createUser({
      name: form.name,
      email: form.email,
      password: form.password,
      role: form.role,
      classLevelId: form.role === "STUDENT" ? form.classLevelId || null : null,
      schoolRoleId: form.role === "TEACHER" ? form.schoolRoleId || null : null,
      subjectIds: form.role === "TEACHER" ? form.subjectIds : [],
      schoolId: isAudit ? auditSchoolId : undefined,
    });
    setSubmitting(false);
    if (!result.success) {
      toast.error(result.error ?? "Could not create the user.");
      return;
    }
    toast.success(`${ROLE_LABELS[form.role]} created.`);
    resetForm();
    setAddOpen(false);
    router.refresh();
  }

  function openEdit(u: AdminUserRow) {
    setEditing(u);
    setEditForm({
      name: u.name ?? "",
      email: u.email,
      password: "",
      role: u.role,
      classLevelId: classes.find((c) => c.name === u.className)?.id ?? "",
      schoolRoleId: u.schoolRoleId ?? "",
      subjectIds: u.subjectIds,
    });
    setEditOpen(true);
  }

  async function handleUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    setSubmitting(true);
    const result = await updateUser({
      userId: editing.id,
      name: editForm.name,
      email: editForm.email,
      role: editForm.role,
      classLevelId: editForm.role === "STUDENT" ? editForm.classLevelId || null : null,
      schoolRoleId: editForm.role === "TEACHER" ? editForm.schoolRoleId || null : null,
      subjectIds: editForm.role === "TEACHER" ? editForm.subjectIds : [],
      schoolId: isAudit ? auditSchoolId : undefined,
    });
    setSubmitting(false);
    if (!result.success) {
      toast.error(result.error ?? "Could not update the user.");
      return;
    }
    toast.success("User updated.");
    setEditOpen(false);
    router.refresh();
  }

  function openReset(u: AdminUserRow) {
    setResetTarget(u);
    setTempPassword("");
    setCopied(false);
    setResetOpen(true);
  }

  async function handleReset() {
    if (!resetTarget) return;
    setResetting(true);
    const result = await resetUserPassword({
      userId: resetTarget.id,
      schoolId: isAudit ? auditSchoolId : undefined,
    });
    setResetting(false);
    if (!result.success) {
      toast.error(result.error ?? "Could not reset the password.");
      return;
    }
    setTempPassword(result.tempPassword ?? "");
    toast.success("Password reset. Copy the temporary password.");
  }

  async function copyTemp() {
    if (!tempPassword) return;
    await navigator.clipboard.writeText(tempPassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleDelete(u: AdminUserRow) {
    const ok = await confirm({
      title: `Delete ${u.name ?? u.email}?`,
      description:
        "This permanently removes the account. Papers or imports created by a teacher are kept on record.",
    });
    if (!ok) return;
    const result = await deleteUser({ userId: u.id, schoolId: isAudit ? auditSchoolId : undefined });
    confirmReset();
    if (result.success) {
      toast.success("User deleted.");
      router.refresh();
    } else {
      toast.error(result.error ?? "Could not delete the user.");
    }
  }

  const tabs: Array<{ key: "ALL" | "TEACHER" | "STUDENT"; label: string }> = [
    { key: "ALL", label: `All (${users.length})` },
    { key: "TEACHER", label: `Teachers (${users.filter((u) => u.role === "TEACHER").length})` },
    { key: "STUDENT", label: `Students (${users.filter((u) => u.role === "STUDENT").length})` },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-[Rasa] text-3xl font-bold tracking-tight">Users & Staff</h1>
          <p className="font-[Nunito] mt-1 text-sm text-muted-foreground">
            Teachers and students belonging to {schoolName}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="gap-2 font-[Nunito]"
            onClick={() => setImportOpen(true)}
            disabled={isAudit}
            title={isAudit ? "Not available in audit mode" : "Bulk import students from Excel"}
          >
            <Upload className="h-4 w-4" />
            Import Students
          </Button>
          <Button className="gap-2 font-[Nunito]" onClick={() => { resetForm(); setAddOpen(true); }}>
            <Plus className="h-4 w-4" />
            Add User
          </Button>
        </div>
      </div>

      {isAudit && (
        <div className="flex items-center gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          Audit mode — view-only scoping into <strong className="font-semibold">{schoolName}</strong>.
        </div>
      )}

      {/* Role-Specific Dedicated Management Modules */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="hover:border-primary/50 transition-colors bg-card/60">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-sky-500/10 text-sky-500">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base font-semibold">Students Directory & SMS</CardTitle>
                <p className="text-xs text-muted-foreground">{users.filter((u) => u.role === "STUDENT").length} Students Enrolled</p>
              </div>
            </div>
            <Link
              href="/dashboard/admin/students"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              Manage Students
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="pt-0">
            <p className="text-xs text-muted-foreground">
              Full student profiles, GR/roll numbers, parent & emergency contacts, medical records, and detailed page-based registration.
            </p>
          </CardContent>
        </Card>

        <Card className="hover:border-primary/50 transition-colors bg-card/60">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-violet-500/10 text-violet-500">
                <Briefcase className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base font-semibold">Faculty & Teachers Directory</CardTitle>
                <p className="text-xs text-muted-foreground">{users.filter((u) => u.role === "TEACHER").length} Teachers Registered</p>
              </div>
            </div>
            <Link
              href="/dashboard/admin/teachers"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              Manage Teachers
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="pt-0">
            <p className="text-xs text-muted-foreground">
              Staff IDs, designations, qualifications, teaching experience, subject assignments, and teacher profile pages.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* shadcn DataTable Component */}
      <DataTable
        columns={columns}
        data={users}
        searchKey="name"
        searchPlaceholder="Search by name or email…"
        columnFilters={columnFilters}
        onColumnFiltersChange={setColumnFilters}
        pageSizeOptions={[10, 25, 50, 100]}
        initialPageSize={10}
        exportFilename="school_users.csv"
        toolbarChildren={
          <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => handleTabSelect(t.key)}
                className={`rounded-md px-3 py-1 font-[Nunito] text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === t.key
                    ? "bg-secondary text-primary shadow-xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        }
        emptyMessage={
          <div className="flex flex-col items-center justify-center space-y-2 py-8 text-center text-muted-foreground">
            <Users className="h-8 w-8 opacity-40" />
            <span className="font-semibold text-foreground">
              {users.length === 0
                ? "No users yet — click “Add User” to create your first teacher or student."
                : "No users match the current search and filter."}
            </span>
          </div>
        }
      />

      {/* ── Bulk import students dialog ── */}
      <ImportStudentsDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        schoolName={schoolName}
      />

      {/* ── Import history (questions + students) ── */}
      {importHistory.length > 0 && !isAudit && (
        <Card className="border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="font-[Rasa] text-lg font-semibold">Import History</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="divide-y divide-border/60">
              {importHistory.map((h) => (
                <div key={h.id} className="flex flex-wrap items-center gap-2 py-2 text-sm first:pt-0 last:pb-0">
                  <Badge
                    variant="outline"
                    className={`shrink-0 text-[10px] ${
                      h.kind === "STUDENT"
                        ? "border-sky-500/30 bg-sky-500/10 text-sky-400"
                        : "border-violet-500/30 bg-violet-500/10 text-violet-400"
                    }`}
                  >
                    {h.kind === "STUDENT" ? "Students" : "Questions"}
                  </Badge>
                  <span className="min-w-0 flex-1 truncate">{h.fileName}</span>
                  <Badge
                    variant="outline"
                    className={`shrink-0 text-[10px] ${
                      h.status === "COMPLETED"
                        ? STATUS_STYLE.completed
                        : h.status === "FAILED"
                          ? STATUS_STYLE.failed
                          : STATUS_STYLE.partial
                    }`}
                  >
                    {h.status}
                  </Badge>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {h.successCount}/{h.totalCount} · {formatDateISO(h.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Add User dialog ── */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add New User</DialogTitle>
            <DialogDescription>
              Registers a teacher or student under {schoolName}. Students can be assigned to a class.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="u-name">Full Name *</Label>
              <Input id="u-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="u-email">Email *</Label>
              <Input id="u-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@school.edu" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="u-password">Password *</Label>
                <Input id="u-password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Min. 8 characters" minLength={8} required />
              </div>
              <div className="space-y-1.5">
                <Label>Role *</Label>
                <Select
                  items={[
                    { value: "TEACHER", label: "Teacher" },
                    { value: "STUDENT", label: "Student" },
                  ]}
                  value={form.role}
                  onValueChange={(v) =>
                    setForm({ ...form, role: typeof v === "string" ? v : "STUDENT" })
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TEACHER">Teacher</SelectItem>
                    <SelectItem value="STUDENT">Student</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {form.role === "TEACHER" && (
              <>
                <div className="space-y-1.5">
                  <Label>Staff Role (Granular Permissions)</Label>
                  <Select
                    items={[
                      { value: "STANDARD", label: "Default Teacher (Standard)" },
                      ...schoolRoles.map((r) => ({
                        value: r.id,
                        label: `${r.name}${r.isSystem ? " (Preset)" : " (Custom)"}`,
                      })),
                    ]}
                    value={form.schoolRoleId || "STANDARD"}
                    onValueChange={(v) =>
                      setForm({
                        ...form,
                        schoolRoleId: typeof v === "string" && v !== "STANDARD" ? v : "",
                      })
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Default Teacher (Standard)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="STANDARD">Default Teacher (Standard)</SelectItem>
                      {schoolRoles.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name} {r.isSystem ? "(Preset)" : "(Custom)"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">
                    Custom roles (Exam In-Charge, Paper Setter, HOD, etc.) grant specific permissions.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label>Subjects to teach</Label>
                  <SubjectPicker
                    options={subjects}
                    value={form.subjectIds}
                    onChange={(ids) => setForm({ ...form, subjectIds: ids })}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Teachers see only question-bank questions in these subjects.
                  </p>
                </div>
              </>
            )}
            {form.role === "STUDENT" && (
              <div className="space-y-1.5">
                <Label>Class / Section (optional)</Label>
                <Select
                  items={classes.map((c) => ({ value: c.id, label: c.name }))}
                  value={form.classLevelId || null}
                  onValueChange={(v) => setForm({ ...form, classLevelId: typeof v === "string" ? v : "" })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="No class" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="font-[Nunito]">
                {submitting ? "Creating…" : "Create user"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Edit dialog ── */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>Update details for this {editing ? ROLE_LABELS[editing.role] : "user"}.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="e-name">Full Name *</Label>
              <Input id="e-name" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="e-email">Email *</Label>
              <Input id="e-email" type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} required />
            </div>
            <div className="space-y-1.5">
              <Label>Role *</Label>
              <Select
                items={[
                  { value: "TEACHER", label: "Teacher" },
                  { value: "STUDENT", label: "Student" },
                ]}
                value={editForm.role}
                onValueChange={(v) => setEditForm({ ...editForm, role: typeof v === "string" ? v : "STUDENT" })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TEACHER">Teacher</SelectItem>
                  <SelectItem value="STUDENT">Student</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {editForm.role === "TEACHER" && (
              <>
                <div className="space-y-1.5">
                  <Label>Staff Role (Granular Permissions)</Label>
                  <Select
                    items={[
                      { value: "STANDARD", label: "Default Teacher (Standard)" },
                      ...schoolRoles.map((r) => ({
                        value: r.id,
                        label: `${r.name}${r.isSystem ? " (Preset)" : " (Custom)"}`,
                      })),
                    ]}
                    value={editForm.schoolRoleId || "STANDARD"}
                    onValueChange={(v) =>
                      setEditForm({
                        ...editForm,
                        schoolRoleId: typeof v === "string" && v !== "STANDARD" ? v : "",
                      })
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Default Teacher (Standard)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="STANDARD">Default Teacher (Standard)</SelectItem>
                      {schoolRoles.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name} {r.isSystem ? "(Preset)" : "(Custom)"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">
                    Custom roles (Exam In-Charge, Paper Setter, HOD, etc.) grant specific permissions.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label>Subjects to teach</Label>
                  <SubjectPicker
                    options={subjects}
                    value={editForm.subjectIds}
                    onChange={(ids) => setEditForm({ ...editForm, subjectIds: ids })}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Teachers see only question-bank questions in these subjects.
                  </p>
                </div>
              </>
            )}
            {editForm.role === "STUDENT" && (
              <div className="space-y-1.5">
                <Label>Class / Section (optional)</Label>
                <Select
                  items={classes.map((c) => ({ value: c.id, label: c.name }))}
                  value={editForm.classLevelId || null}
                  onValueChange={(v) => setEditForm({ ...editForm, classLevelId: typeof v === "string" ? v : "" })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="No class" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="font-[Nunito]">
                {submitting ? "Saving…" : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Reset password dialog ── */}
      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset Password</DialogTitle>
            <DialogDescription>
              Generate a new temporary password for {resetTarget?.name ?? "this user"}. The user must
              change it after signing in.
            </DialogDescription>
          </DialogHeader>
          {tempPassword ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-emerald-800 bg-emerald-950/40 p-4">
                <p className="font-[Nunito] text-sm font-semibold text-emerald-300">
                  Temporary password (shown once):
                </p>
                <p className="mt-2 rounded-md bg-muted px-3 py-2 font-mono text-lg text-emerald-600 dark:text-emerald-300">
                  {tempPassword}
                </p>
                <Button variant="outline" size="sm" className="mt-3 gap-1.5 font-[Nunito] text-xs" onClick={() => void copyTemp()}>
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
              <DialogFooter>
                <Button onClick={() => setResetOpen(false)}>
                  Done
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <DialogFooter>
              <Button variant="outline" onClick={() => setResetOpen(false)} disabled={resetting}>
                Cancel
              </Button>
              <Button onClick={() => void handleReset()} disabled={resetting} className="font-[Nunito]">
                {resetting ? "Generating…" : "Generate password"}
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      {confirmElement}
    </div>
  );
}