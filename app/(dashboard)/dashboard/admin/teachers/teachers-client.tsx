"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ColumnDef, ColumnFiltersState } from "@tanstack/react-table";
import {
  DataTable,
  DataTableColumnHeader,
} from "@/components/ui/data-table";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Plus,
  Briefcase,
  MoreHorizontal,
  Eye,
  Pencil,
  KeyRound,
  Trash2,
  Copy,
  Check,
  Power,
  Users,
  CheckCircle2,
  XCircle,
  BookOpen,
} from "lucide-react";
import { useConfirm } from "@/components/shared";
import { cn } from "@/lib/utils";
import { deleteTeacher, resetTeacherPassword, toggleTeacherStatus } from "./actions";

export type TeacherRow = {
  id: string;
  name: string | null;
  email: string;
  avatarUrl: string | null;
  isActive: boolean;
  schoolRoleId: string | null;
  roleName: string | null;
  employeeCode: string | null;
  designation: string | null;
  qualification: string | null;
  phoneNumber: string | null;
  experienceYears: number;
  subjectNames: string[];
  paperCount: number;
};

export function TeachersClient({
  teachers,
  roles,
}: {
  teachers: TeacherRow[];
  roles: { id: string; name: string }[];
}) {
  const router = useRouter();
  const { confirm, confirmElement } = useConfirm();
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [selectedRole, setSelectedRole] = useState("ALL");
  const [selectedStatus, setSelectedStatus] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");

  // Reset dialog state
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [resetTeacherName, setResetTeacherName] = useState("");
  const [copied, setCopied] = useState(false);

  // Stats
  const totalCount = teachers.length;
  const activeCount = useMemo(() => teachers.filter((t) => t.isActive).length, [teachers]);
  const inactiveCount = totalCount - activeCount;

  const handleRoleFilter = (role: string) => {
    setSelectedRole(role);
    setColumnFilters((prev) => {
      const next = prev.filter((f) => f.id !== "roleName");
      if (role !== "ALL") next.push({ id: "roleName", value: role });
      return next;
    });
  };

  const handleStatusFilter = (status: "ALL" | "ACTIVE" | "INACTIVE") => {
    setSelectedStatus(status);
    setColumnFilters((prev) => {
      const next = prev.filter((f) => f.id !== "isActive");
      if (status !== "ALL") next.push({ id: "isActive", value: status === "ACTIVE" });
      return next;
    });
  };

  const handleResetPassword = async (teacher: TeacherRow) => {
    try {
      const res = await resetTeacherPassword({ teacherId: teacher.id });
      if (res.success && res.tempPassword) {
        setTempPassword(res.tempPassword);
        setResetTeacherName(teacher.name || teacher.email);
        setResetDialogOpen(true);
        toast.success("Password reset successfully!");
      } else {
        toast.error(res.error || "Failed to reset password.");
      }
    } catch {
      toast.error("Could not reset password.");
    }
  };

  const handleToggleStatus = async (teacher: TeacherRow) => {
    const nextStatus = !teacher.isActive;
    const ok = await confirm({
      title: nextStatus ? "Activate Teacher Account?" : "Deactivate Teacher Account?",
      description: nextStatus
        ? `"${teacher.name || teacher.email}" will regain access to manage curriculum and papers.`
        : `"${teacher.name || teacher.email}" will immediately be blocked from logging into the portal.`,
      confirmLabel: nextStatus ? "Activate" : "Deactivate",
      destructive: !nextStatus,
    });
    if (!ok) return;

    const res = await toggleTeacherStatus({ teacherId: teacher.id, isActive: nextStatus });
    if (res.success) {
      toast.success(nextStatus ? "Teacher activated." : "Teacher deactivated.");
      router.refresh();
    } else {
      toast.error(res.error || "Failed to update status.");
    }
  };

  const handleDelete = async (teacher: TeacherRow) => {
    const ok = await confirm({
      title: "Delete Teacher Record?",
      description: `Are you sure you want to delete "${teacher.name || teacher.email}"? This permanently removes their faculty account.`,
      confirmLabel: "Delete Teacher",
      destructive: true,
    });
    if (!ok) return;

    const res = await deleteTeacher({ teacherId: teacher.id });
    if (res.success) {
      toast.success("Teacher deleted successfully.");
      router.refresh();
    } else {
      toast.error(res.error || "Failed to delete teacher.");
    }
  };

  const copyToClipboard = () => {
    if (!tempPassword) return;
    navigator.clipboard.writeText(tempPassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success("Copied to clipboard!");
  };

  const columns: ColumnDef<TeacherRow>[] = useMemo(
    () => [
      {
        accessorKey: "name",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Teacher" />,
        cell: ({ row }) => {
          const t = row.original;
          const initials = (t.name ?? t.email)
            .split(" ")
            .map((p) => p[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();

          return (
            <div className="flex items-center gap-3">
              <Avatar className="h-9 w-9 border">
                {t.avatarUrl && <AvatarImage src={t.avatarUrl} alt={t.name ?? "Avatar"} />}
                <AvatarFallback className="text-xs font-semibold bg-violet-500/10 text-violet-600 dark:text-violet-400">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <Link
                  href={`/dashboard/admin/teachers/${t.id}`}
                  className="font-medium text-foreground hover:underline hover:text-primary transition-colors truncate block"
                >
                  {t.name || "Unnamed Teacher"}
                </Link>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="truncate">{t.email}</span>
                  {t.employeeCode && (
                    <>
                      <span>•</span>
                      <span className="font-mono">ID: {t.employeeCode}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        },
        filterFn: (row, id, filterValue) => {
          const q = String(filterValue || "").toLowerCase().trim();
          if (!q) return true;
          const t = row.original;
          return (
            (t.name ?? "").toLowerCase().includes(q) ||
            t.email.toLowerCase().includes(q) ||
            (t.employeeCode ?? "").toLowerCase().includes(q) ||
            (t.designation ?? "").toLowerCase().includes(q)
          );
        },
      },
      {
        accessorKey: "designation",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Designation & Role" />,
        cell: ({ row }) => {
          const t = row.original;
          return (
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">
                {t.designation || "Faculty Member"}
              </p>
              <div className="flex items-center gap-1.5 flex-wrap">
                <Badge
                  variant="outline"
                  className="text-[10px] font-normal border-primary/30 text-primary bg-primary/5"
                >
                  {t.roleName || "Standard Teacher"}
                </Badge>
                {t.qualification && (
                  <span className="text-[11px] text-muted-foreground truncate max-w-[150px]">
                    {t.qualification}
                  </span>
                )}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "subjectNames",
        header: "Assigned Subjects",
        cell: ({ row }) => {
          const subs = row.original.subjectNames;
          if (!subs || subs.length === 0) {
            return <span className="text-xs text-muted-foreground italic">None assigned</span>;
          }

          return (
            <div className="flex items-center gap-1 flex-wrap max-w-xs">
              {subs.slice(0, 2).map((s, idx) => (
                <Badge key={idx} variant="secondary" className="text-[11px] font-normal">
                  {s}
                </Badge>
              ))}
              {subs.length > 2 && (
                <Badge variant="outline" className="text-[10px] text-muted-foreground">
                  +{subs.length - 2} more
                </Badge>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "phoneNumber",
        header: "Phone / Contact",
        cell: ({ row }) => {
          const p = row.original.phoneNumber;
          return p ? (
            <span className="text-xs font-mono">{p}</span>
          ) : (
            <span className="text-xs text-muted-foreground">-</span>
          );
        },
      },
      {
        accessorKey: "isActive",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
        cell: ({ row }) => {
          const active = row.original.isActive;
          return (
            <Badge
              variant={active ? "default" : "secondary"}
              className={`text-[11px] font-semibold ${
                active
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {active ? "Active" : "Inactive"}
            </Badge>
          );
        },
        filterFn: (row, id, value) => {
          if (value === undefined || value === null) return true;
          return row.original.isActive === value;
        },
      },
      {
        id: "actions",
        cell: ({ row }) => {
          const teacher = row.original;

          return (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button variant="ghost" size="icon" className="h-8 w-8 p-0">
                    <span className="sr-only">Open menu</span>
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                }
              />
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                <DropdownMenuItem onClick={() => router.push(`/dashboard/admin/teachers/${teacher.id}`)}>
                  <Eye className="mr-2 h-4 w-4 text-muted-foreground" />
                  View Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push(`/dashboard/admin/teachers/${teacher.id}/edit`)}>
                  <Pencil className="mr-2 h-4 w-4 text-muted-foreground" />
                  Edit Details
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleResetPassword(teacher)}>
                  <KeyRound className="mr-2 h-4 w-4 text-muted-foreground" />
                  Reset Password
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleToggleStatus(teacher)}>
                  <Power className="mr-2 h-4 w-4 text-muted-foreground" />
                  {teacher.isActive ? "Deactivate" : "Activate"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => handleDelete(teacher)}
                  className="text-destructive focus:text-destructive cursor-pointer"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete Teacher
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    [router]
  );

  return (
    <div className="space-y-6">
      {confirmElement}

      {/* Password Reset Modal */}
      <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-primary" />
              Temporary Password Generated
            </DialogTitle>
            <DialogDescription>
              A one-time temporary password was set for <strong>{resetTeacherName}</strong>. They will be required to change it on their next login.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-between rounded-lg border bg-muted/50 p-4 font-mono text-base font-semibold">
            <span className="tracking-wider">{tempPassword}</span>
            <Button size="sm" variant="ghost" onClick={copyToClipboard}>
              {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
          <DialogFooter>
            <Button onClick={() => setResetDialogOpen(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Header Bar */}
      <div className="card p-4 mb-4">
        <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-3">
            <div
              className="saas-icon-box"
              style={{ backgroundColor: "rgba(79, 70, 229, 0.12)", color: "#4f46e5" }}
            >
              <Users size={22} />
            </div>
            <div>
              <div className="d-flex align-items-center gap-2">
                <h1 className="h4 fw-bold mb-0 text-body">Faculty &amp; Teachers</h1>
                <Badge variant="secondary" className="fw-semibold">
                  {totalCount} Total
                </Badge>
              </div>
              <p className="small text-body-secondary mb-0 mt-1">
                Manage teacher profiles, designations, assigned curriculum subjects, and system roles.
              </p>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            <Link
              href="/dashboard/admin/teachers/new"
              className={cn(buttonVariants({ variant: "default" }))}
            >
              <Plus size={16} />
              <span>Add Teacher</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Highlights */}
      <div className="row g-3 g-lg-4 mb-4">
        <div className="col-12 col-md-4">
          <Card className="saas-stat-card h-100">
            <CardContent className="p-4">
              <div className="d-flex align-items-start justify-content-between gap-3">
                <div>
                  <p className="small fw-semibold text-body-secondary mb-1">Total Faculty</p>
                  <h2 className="display-6 fw-bold mb-1 text-body">{totalCount}</h2>
                  <span className="small text-body-secondary">Teaching and academic staff</span>
                </div>
                <div
                  className="saas-icon-box"
                  style={{ backgroundColor: "rgba(79, 70, 229, 0.12)", color: "#4f46e5" }}
                >
                  <Users size={22} />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="col-12 col-md-4">
          <Card className="saas-stat-card h-100">
            <CardContent className="p-4">
              <div className="d-flex align-items-start justify-content-between gap-3">
                <div>
                  <p className="small fw-semibold text-body-secondary mb-1">Active Staff</p>
                  <h2 className="display-6 fw-bold mb-1 text-success">{activeCount}</h2>
                  <span className="small text-body-secondary">Full access to authoring</span>
                </div>
                <div
                  className="saas-icon-box"
                  style={{ backgroundColor: "rgba(16, 185, 129, 0.12)", color: "#10b981" }}
                >
                  <CheckCircle2 size={22} />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="col-12 col-md-4">
          <Card className="saas-stat-card h-100">
            <CardContent className="p-4">
              <div className="d-flex align-items-start justify-content-between gap-3">
                <div>
                  <p className="small fw-semibold text-body-secondary mb-1">Inactive / Suspended</p>
                  <h2 className="display-6 fw-bold mb-1 text-body-secondary">{inactiveCount}</h2>
                  <span className="small text-body-secondary">Portal login restricted</span>
                </div>
                <div
                  className="saas-icon-box"
                  style={{ backgroundColor: "rgba(239, 68, 68, 0.10)", color: "#ef4444" }}
                >
                  <XCircle size={22} />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Data Table */}
      <Card>
        <CardContent className="pt-6">
          <DataTable
            columns={columns}
            data={teachers}
            searchKey="name"
            searchPlaceholder="Search faculty by name, email, employee ID, designation..."
            columnFilters={columnFilters}
            onColumnFiltersChange={setColumnFilters}
            pageSizeOptions={[10, 25, 50, 100]}
            initialPageSize={10}
            exportFilename="faculty_directory.csv"
            toolbarChildren={
              <div className="flex items-center gap-2 flex-wrap">
                {/* Role Filter */}
                {roles.length > 0 && (
                  <div className="w-44">
                    <Select
                      value={selectedRole}
                      onValueChange={(val) => {
                        if (val) handleRoleFilter(val);
                      }}
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="All Roles" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">All Roles</SelectItem>
                        {roles.map((r) => (
                          <SelectItem key={r.id} value={r.name}>
                            {r.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Status selector pills */}
                <div className="flex items-center gap-1 rounded-lg bg-muted p-1 text-xs">
                  {(["ALL", "ACTIVE", "INACTIVE"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleStatusFilter(st)}
                      className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                        selectedStatus === st
                          ? "bg-background text-foreground shadow-xs font-semibold"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {st === "ALL" ? "All Status" : st === "ACTIVE" ? "Active" : "Inactive"}
                    </button>
                  ))}
                </div>
              </div>
            }
          />
        </CardContent>
      </Card>
    </div>
  );
}
