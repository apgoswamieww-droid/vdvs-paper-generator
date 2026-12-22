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
  Upload,
  GraduationCap,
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
} from "lucide-react";
import { useConfirm } from "@/components/shared";
import { cn } from "@/lib/utils";
import { deleteStudent, resetStudentPassword, toggleStudentStatus } from "./actions";
import { ImportStudentsDialog } from "../users/import-students-dialog";
import { DUMMY_STUDENT_PHOTO } from "@/components/students/passport-photo-uploader";

export type StudentRow = {
  id: string;
  name: string | null;
  email: string;
  avatarUrl: string | null;
  isActive: boolean;
  classLevelId: string | null;
  className: string | null;
  admissionNumber: string | null;
  rollNumber: string | null;
  section: string | null;
  gender: string | null;
  bloodGroup: string | null;
  category: string | null;
  fatherName: string | null;
  fatherPhone: string | null;
  motherName: string | null;
  phoneNumber: string | null;
};

export function StudentsClient({
  students,
  classes,
  schoolName,
}: {
  students: StudentRow[];
  classes: { id: string; name: string }[];
  schoolName: string;
}) {
  const router = useRouter();
  const { confirm, confirmElement } = useConfirm();
  const [importOpen, setImportOpen] = useState(false);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [selectedClass, setSelectedClass] = useState("ALL");
  const [selectedStatus, setSelectedStatus] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");

  // Password Reset dialog state
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [resetStudentName, setResetStudentName] = useState("");
  const [copied, setCopied] = useState(false);

  // Stats
  const totalCount = students.length;
  const activeCount = useMemo(() => students.filter((s) => s.isActive).length, [students]);
  const inactiveCount = totalCount - activeCount;

  const handleClassFilter = (className: string) => {
    setSelectedClass(className);
    setColumnFilters((prev) => {
      const next = prev.filter((f) => f.id !== "className");
      if (className !== "ALL") next.push({ id: "className", value: className });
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

  const handleResetPassword = async (student: StudentRow) => {
    try {
      const res = await resetStudentPassword({ studentId: student.id });
      if (res.success && res.tempPassword) {
        setTempPassword(res.tempPassword);
        setResetStudentName(student.name || student.email);
        setResetDialogOpen(true);
        toast.success("Password reset successfully!");
      } else {
        toast.error(res.error || "Failed to reset password.");
      }
    } catch {
      toast.error("Could not reset password.");
    }
  };

  const handleToggleStatus = async (student: StudentRow) => {
    const nextStatus = !student.isActive;
    const ok = await confirm({
      title: nextStatus ? "Activate Student Account?" : "Deactivate Student Account?",
      description: nextStatus
        ? `"${student.name || student.email}" will be able to log in and attend online exams.`
        : `"${student.name || student.email}" will immediately be blocked from logging into the portal and mobile app.`,
      confirmLabel: nextStatus ? "Activate" : "Deactivate",
      destructive: !nextStatus,
    });
    if (!ok) return;

    const res = await toggleStudentStatus({ studentId: student.id, isActive: nextStatus });
    if (res.success) {
      toast.success(nextStatus ? "Student activated." : "Student deactivated.");
      router.refresh();
    } else {
      toast.error(res.error || "Failed to update status.");
    }
  };

  const handleDelete = async (student: StudentRow) => {
    const ok = await confirm({
      title: "Delete Student Record?",
      description: `Are you sure you want to delete "${student.name || student.email}"? This permanently removes their profile.`,
      confirmLabel: "Delete Student",
      destructive: true,
    });
    if (!ok) return;

    const res = await deleteStudent({ studentId: student.id });
    if (res.success) {
      toast.success("Student deleted successfully.");
      router.refresh();
    } else {
      toast.error(res.error || "Failed to delete student.");
    }
  };

  const copyToClipboard = () => {
    if (!tempPassword) return;
    navigator.clipboard.writeText(tempPassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success("Copied to clipboard!");
  };

  const columns: ColumnDef<StudentRow>[] = useMemo(
    () => [
      {
        accessorKey: "name",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Student" />,
        cell: ({ row }) => {
          const s = row.original;
          const initials = (s.name ?? s.email)
            .split(" ")
            .map((p) => p[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();

          return (
            <div className="flex items-center gap-3">
              <div className="relative w-8 h-[41px] aspect-[413/531] rounded-sm overflow-hidden border border-border/70 shadow-2xs shrink-0 bg-muted/40">
                <img
                  src={s.avatarUrl || DUMMY_STUDENT_PHOTO}
                  alt={s.name ?? "Avatar"}
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <div className="min-w-0">
                <Link
                  href={`/dashboard/admin/students/${s.id}`}
                  className="font-medium text-foreground hover:underline hover:text-primary transition-colors truncate block"
                >
                  {s.name || "Unnamed Student"}
                </Link>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="truncate">{s.email}</span>
                  {s.admissionNumber && (
                    <>
                      <span>•</span>
                      <span className="font-mono">GR: {s.admissionNumber}</span>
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
          const s = row.original;
          return (
            (s.name ?? "").toLowerCase().includes(q) ||
            s.email.toLowerCase().includes(q) ||
            (s.admissionNumber ?? "").toLowerCase().includes(q) ||
            (s.rollNumber ?? "").toLowerCase().includes(q)
          );
        },
      },
      {
        accessorKey: "className",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Class & Section" />,
        cell: ({ row }) => {
          const s = row.original;
          return (
            <div className="flex items-center gap-1.5">
              <Badge variant="outline" className="font-medium">
                {s.className || "Unassigned"}
              </Badge>
              {s.section && (
                <Badge variant="secondary" className="text-[11px] px-1.5 py-0 font-mono">
                  {s.section}
                </Badge>
              )}
            </div>
          );
        },
        filterFn: (row, id, value) => {
          if (!value || value === "ALL") return true;
          return row.getValue(id) === value;
        },
      },
      {
        accessorKey: "rollNumber",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Roll No" />,
        cell: ({ row }) => {
          const val = row.original.rollNumber;
          return val ? <span className="font-mono font-medium text-xs">{val}</span> : <span className="text-muted-foreground">-</span>;
        },
      },
      {
        accessorKey: "gender",
        header: "Gender / Category",
        cell: ({ row }) => {
          const s = row.original;
          return (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <span className="capitalize">{s.gender?.toLowerCase() || "-"}</span>
              {s.category && (
                <>
                  <span>•</span>
                  <span>{s.category}</span>
                </>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "fatherName",
        header: "Parent Contact",
        cell: ({ row }) => {
          const s = row.original;
          const parentName = s.fatherName || s.motherName;
          const parentPhone = s.fatherPhone || s.phoneNumber;

          return parentName || parentPhone ? (
            <div className="text-xs">
              <p className="font-medium text-foreground">{parentName || "Parent"}</p>
              {parentPhone && <p className="text-muted-foreground">{parentPhone}</p>}
            </div>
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
          const student = row.original;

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
                <DropdownMenuItem onClick={() => router.push(`/dashboard/admin/students/${student.id}`)}>
                  <Eye className="mr-2 h-4 w-4 text-muted-foreground" />
                  View Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push(`/dashboard/admin/students/${student.id}/edit`)}>
                  <Pencil className="mr-2 h-4 w-4 text-muted-foreground" />
                  Edit Details
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleResetPassword(student)}>
                  <KeyRound className="mr-2 h-4 w-4 text-muted-foreground" />
                  Reset Password
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleToggleStatus(student)}>
                  <Power className="mr-2 h-4 w-4 text-muted-foreground" />
                  {student.isActive ? "Deactivate" : "Activate"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => handleDelete(student)}
                  className="text-destructive focus:text-destructive cursor-pointer"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete Student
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
              A one-time temporary password was set for <strong>{resetStudentName}</strong>. They will be required to change it on their next login.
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

      {/* Import Students Dialog */}
      <ImportStudentsDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        schoolName={schoolName}
      />

      {/* Header Bar */}
      <div className="card p-4 mb-4">
        <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-3">
            <div
              className="saas-icon-box"
              style={{ backgroundColor: "rgba(79, 70, 229, 0.12)", color: "#4f46e5" }}
            >
              <GraduationCap size={22} />
            </div>
            <div>
              <div className="d-flex align-items-center gap-2">
                <h1 className="h4 fw-bold mb-0 text-body">Students Directory</h1>
                <Badge variant="secondary" className="fw-semibold">
                  {totalCount} Total
                </Badge>
              </div>
              <p className="small text-body-secondary mb-0 mt-1">
                Manage student enrollments, profiles, academic records, and login credentials.
              </p>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              onClick={() => setImportOpen(true)}
            >
              <Upload size={16} />
              <span>Import Excel</span>
            </Button>
            <Link
              href="/dashboard/admin/students/new"
              className={cn(buttonVariants({ variant: "default" }))}
            >
              <Plus size={16} />
              <span>Enroll Student</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Quick Stat Highlights */}
      <div className="row g-3 g-lg-4 mb-4">
        <div className="col-12 col-md-4">
          <Card className="saas-stat-card h-100">
            <CardContent className="p-4">
              <div className="d-flex align-items-start justify-content-between gap-3">
                <div>
                  <p className="small fw-semibold text-body-secondary mb-1">Total Enrolled</p>
                  <h2 className="display-6 fw-bold mb-1 text-body">{totalCount}</h2>
                  <span className="small text-body-secondary">Across all registered classes</span>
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
                  <p className="small fw-semibold text-body-secondary mb-1">Active Accounts</p>
                  <h2 className="display-6 fw-bold mb-1 text-success">{activeCount}</h2>
                  <span className="small text-body-secondary">Eligible for online exams</span>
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
                  <span className="small text-body-secondary">Login access disabled</span>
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
            data={students}
            searchKey="name"
            searchPlaceholder="Search students by name, email, roll number, GR no..."
            columnFilters={columnFilters}
            onColumnFiltersChange={setColumnFilters}
            pageSizeOptions={[10, 25, 50, 100]}
            initialPageSize={10}
            exportFilename="students_directory.csv"
            toolbarChildren={
              <div className="flex items-center gap-2 flex-wrap">
                {/* Class selector */}
                <div className="w-44">
                  <Select
                    value={selectedClass}
                    onValueChange={(val) => {
                      if (val) handleClassFilter(val);
                    }}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="All Classes" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All Classes</SelectItem>
                      {classes.map((cls) => (
                        <SelectItem key={cls.id} value={cls.name}>
                          {cls.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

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
