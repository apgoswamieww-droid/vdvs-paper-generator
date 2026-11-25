"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  Pencil,
  KeyRound,
  Trash2,
  Copy,
  Check,
  Power,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useConfirm } from "@/components/shared";
import { cn } from "@/lib/utils";
import { deleteStudent, resetStudentPassword, toggleStudentStatus } from "../actions";
import { DUMMY_STUDENT_PHOTO } from "@/components/students/passport-photo-uploader";

export function StudentProfileHeader({
  student,
}: {
  student: {
    id: string;
    name: string | null;
    email: string;
    avatarUrl: string | null;
    isActive: boolean;
    className: string | null;
    rollNumber: string | null;
    admissionNumber: string | null;
    section: string | null;
  };
}) {
  const router = useRouter();
  const { confirm, confirmElement } = useConfirm();
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [generatedPassword, setGeneratedPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  const initials = (student.name ?? student.email)
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleResetPassword = async () => {
    setLoading(true);
    try {
      const res = await resetStudentPassword({ studentId: student.id });
      if (res.success && res.tempPassword) {
        setGeneratedPassword(res.tempPassword);
        setResetDialogOpen(true);
        toast.success("Password reset successfully!");
      } else {
        toast.error(res.error || "Failed to reset password.");
      }
    } catch {
      toast.error("An error occurred.");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async () => {
    const nextStatus = !student.isActive;
    const ok = await confirm({
      title: nextStatus ? "Activate Student Account?" : "Deactivate Student Account?",
      description: nextStatus
        ? "The student will regain access to take exams and log in."
        : "The student will immediately be blocked from logging into the portal and mobile app.",
      confirmLabel: nextStatus ? "Activate" : "Deactivate",
      destructive: !nextStatus,
    });
    if (!ok) return;

    const res = await toggleStudentStatus({ studentId: student.id, isActive: nextStatus });
    if (res.success) {
      toast.success(nextStatus ? "Student activated." : "Student deactivated.");
      router.refresh();
    } else {
      toast.error(res.error || "Failed to change status.");
    }
  };

  const handleDelete = async () => {
    const ok = await confirm({
      title: "Delete Student Record?",
      description: `Are you sure you want to permanently delete "${student.name || student.email}"? This will remove their profile and all associated data.`,
      confirmLabel: "Delete Student",
      destructive: true,
    });
    if (!ok) return;

    const res = await deleteStudent({ studentId: student.id });
    if (res.success) {
      toast.success("Student deleted successfully.");
      router.push("/dashboard/admin/students");
    } else {
      toast.error(res.error || "Failed to delete student.");
    }
  };

  const copyToClipboard = () => {
    if (!generatedPassword) return;
    navigator.clipboard.writeText(generatedPassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success("Copied to clipboard!");
  };

  return (
    <>
      {confirmElement}

      {/* Temp Password Dialog */}
      <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-primary" />
              Temporary Password Generated
            </DialogTitle>
            <DialogDescription>
              Share this one-time temporary password with {student.name ?? "the student"}. They will be prompted to set a new password on their next login.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-between rounded-lg border bg-muted/50 p-4 font-mono text-base font-semibold">
            <span className="tracking-wider">{generatedPassword}</span>
            <Button size="sm" variant="ghost" onClick={copyToClipboard}>
              {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
          <DialogFooter>
            <Button onClick={() => setResetDialogOpen(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Main Profile Header Card */}
      <div className="flex flex-col gap-4 rounded-xl border bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/dashboard/admin/students"
              className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "h-9 w-9")}
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="relative w-16 h-[82px] aspect-[413/531] rounded-lg overflow-hidden border-2 border-primary/20 shadow-sm shrink-0 bg-muted/40 group">
              <img
                src={student.avatarUrl || DUMMY_STUDENT_PHOTO}
                alt={student.name ?? "Student"}
                className="w-full h-full object-cover object-center"
              />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  {student.name || "Unnamed Student"}
                </h1>
                <Badge
                  variant={student.isActive ? "default" : "destructive"}
                  className="text-xs"
                >
                  {student.isActive ? "Active" : "Inactive"}
                </Badge>
                {student.className && (
                  <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20">
                    {student.className} {student.section ? `• Sec ${student.section}` : ""}
                  </Badge>
                )}
                {student.rollNumber && (
                  <Badge variant="outline" className="text-muted-foreground">
                    Roll: {student.rollNumber}
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                {student.email}
                {student.admissionNumber && ` • GR No: ${student.admissionNumber}`}
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href={`/dashboard/admin/students/${student.id}/edit`}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              <Pencil className="mr-1.5 h-3.5 w-3.5" />
              Edit Profile
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetPassword}
              disabled={loading}
            >
              <KeyRound className="mr-1.5 h-3.5 w-3.5" />
              Reset Password
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleToggleStatus}
              className={student.isActive ? "text-amber-500 hover:text-amber-600" : "text-emerald-500 hover:text-emerald-600"}
            >
              <Power className="mr-1.5 h-3.5 w-3.5" />
              {student.isActive ? "Deactivate" : "Activate"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="text-destructive hover:bg-destructive/10"
              onClick={handleDelete}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
