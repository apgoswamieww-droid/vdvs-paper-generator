"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { formatDateTimeUTC } from "@/lib/utils";
import { listStudentAssignments, startExam, type StudentAssignmentDTO } from "../actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DataTable,
  DataTableColumnHeader,
} from "@/components/ui/data-table";
import { Play, CheckCircle, ClipboardList } from "lucide-react";

const STATUS_BADGE: Record<string, string> = {
  NOT_STARTED: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30",
  IN_PROGRESS: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
  SUBMITTED: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
  AUTO_SUBMITTED: "bg-zinc-500/15 text-zinc-700 dark:text-zinc-400 border-zinc-500/30",
};

export default function ExamsPage() {
  const router = useRouter();
  const [assignments, setAssignments] = useState<StudentAssignmentDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState<string | null>(null);

  useEffect(() => {
    listStudentAssignments()
      .then(setAssignments)
      .finally(() => setLoading(false));
  }, []);

  async function handleStart(assignmentId: string) {
    setStarting(assignmentId);
    try {
      const submissionId = await startExam(assignmentId);
      router.push(`/dashboard/student/exams/${submissionId}`);
    } catch {
      setStarting(null);
    }
  }

  const now = new Date();

  const columns = useMemo<ColumnDef<StudentAssignmentDTO>[]>(() => [
    {
      accessorKey: "title",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Exam" />,
      cell: ({ row }) => (
        <span className="font-[Nunito] font-medium text-foreground">{row.original.title}</span>
      ),
    },
    {
      accessorKey: "type",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Type" />,
      cell: ({ row }) => (
        <Badge variant="outline" className="text-xs">
          {row.original.type}
        </Badge>
      ),
    },
    {
      accessorKey: "submissionStatus",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
      cell: ({ row }) => (
        <Badge variant="outline" className={STATUS_BADGE[row.original.submissionStatus] || ""}>
          {row.original.submissionStatus.replace("_", " ")}
        </Badge>
      ),
    },
    {
      accessorKey: "totalMarks",
      header: ({ column }) => (
        <div className="text-center">
          <DataTableColumnHeader column={column} title="Total Marks" />
        </div>
      ),
      cell: ({ row }) => (
        <div className="text-center tabular-nums text-muted-foreground font-[Nunito]">
          {row.original.totalMarks}
        </div>
      ),
    },
    {
      accessorKey: "endTime",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Deadline" />,
      cell: ({ row }) => (
        <span className="font-[Nunito] text-muted-foreground text-xs">
          {formatDateTimeUTC(row.original.endTime)}
        </span>
      ),
    },
    {
      id: "action",
      header: () => <div className="text-right">Action</div>,
      cell: ({ row }) => {
        const a = row.original;
        const isActive = a.assignmentStatus === "ACTIVE" && new Date(a.endTime) > now;
        const canStart = a.submissionStatus === "NOT_STARTED" && isActive;
        const canResume = a.submissionStatus === "IN_PROGRESS" && isActive;

        return (
          <div className="flex justify-end">
            {(canStart || canResume) && (
              <Button
                size="sm"
                className="gap-1 bg-secondary text-primary hover:bg-secondary/90 font-semibold"
                onClick={() => handleStart(a.assignmentId)}
                disabled={starting === a.assignmentId}
              >
                <Play className="h-3 w-3" />
                {starting === a.assignmentId ? "Starting..." : canResume ? "Resume" : "Start"}
              </Button>
            )}
            {a.submissionStatus === "SUBMITTED" || a.submissionStatus === "AUTO_SUBMITTED" ? (
              <span className="font-[Nunito] text-xs text-emerald-400 flex items-center gap-1">
                <CheckCircle className="h-3 w-3" /> Completed
              </span>
            ) : null}
          </div>
        );
      },
    },
  ], [now, starting]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[Rasa] text-2xl font-bold tracking-tight">My Exams</h1>
        <p className="font-[Nunito] text-sm text-muted-foreground">
          View and take your assigned exams and homework
        </p>
      </div>

      {/* shadcn DataTable Component */}
      <DataTable
        columns={columns}
        data={assignments}
        searchKey="title"
        searchPlaceholder="Search exams by title…"
        pageSizeOptions={[10, 25, 50]}
        initialPageSize={10}
        loading={loading}
        exportFilename="my_exams.csv"
        emptyMessage={
          <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
            <ClipboardList className="h-8 w-8 opacity-40 mb-2" />
            <span className="font-semibold text-foreground">No exams assigned yet</span>
            <p className="text-xs text-muted-foreground mt-1">
              Check back later for upcoming exams.
            </p>
          </div>
        }
      />
    </div>
  );
}

