"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { formatDateISO } from "@/lib/utils";
import { listAssignments, type AssignmentDTO } from "../actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DataTable,
  DataTableColumnHeader,
} from "@/components/ui/data-table";
import { Plus, ClipboardList } from "lucide-react";

const STATUS_BADGE: Record<string, string> = {
  SCHEDULED: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30",
  ACTIVE: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
  CLOSED: "bg-zinc-500/15 text-zinc-700 dark:text-zinc-400 border-zinc-500/30",
};

const TYPE_BADGE: Record<string, string> = {
  EXAM: "bg-secondary/15 text-secondary-foreground dark:text-secondary border-secondary/30",
  HOMEWORK: "bg-violet-500/15 text-violet-700 dark:text-violet-400 border-violet-500/30",
};

export default function AssignmentsPage() {
  const [assignments, setAssignments] = useState<AssignmentDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listAssignments()
      .then(setAssignments)
      .finally(() => setLoading(false));
  }, []);

  const columns = useMemo<ColumnDef<AssignmentDTO>[]>(() => [
    {
      accessorKey: "title",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Title" />,
      cell: ({ row }) => (
        <Link
          href={`/dashboard/teacher/submissions?assignmentId=${row.original.id}`}
          className="text-foreground hover:text-secondary hover:underline font-medium font-[Nunito]"
        >
          {row.original.title}
        </Link>
      ),
    },
    {
      accessorKey: "className",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Class" />,
      cell: ({ row }) => (
        <span className="font-[Nunito] text-muted-foreground">{row.original.className}</span>
      ),
    },
    {
      accessorKey: "type",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Type" />,
      cell: ({ row }) => (
        <Badge variant="outline" className={TYPE_BADGE[row.original.type] || ""}>
          {row.original.type}
        </Badge>
      ),
    },
    {
      accessorKey: "status",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
      cell: ({ row }) => (
        <Badge variant="outline" className={STATUS_BADGE[row.original.status] || ""}>
          {row.original.status}
        </Badge>
      ),
    },
    {
      id: "submissions",
      header: ({ column }) => (
        <div className="text-center">
          <DataTableColumnHeader column={column} title="Submissions" />
        </div>
      ),
      accessorFn: (row) => `${row.submittedCount}/${row.totalSubmissions}`,
      cell: ({ row }) => (
        <div className="text-center tabular-nums text-muted-foreground font-[Nunito]">
          {row.original.submittedCount} / {row.original.totalSubmissions}
        </div>
      ),
    },
    {
      accessorKey: "endTime",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Deadline" />,
      cell: ({ row }) => (
        <span className="font-[Nunito] text-muted-foreground text-sm">
          {formatDateISO(row.original.endTime)}
        </span>
      ),
    },
  ], []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-[Rasa] text-2xl font-bold tracking-tight">Assignments</h1>
          <p className="font-[Nunito] text-sm text-muted-foreground">
            Manage paper assignments for your classes
          </p>
        </div>
        <Link href="/dashboard/teacher/assignments/new">
          <Button className="gap-2 bg-secondary text-primary hover:bg-secondary/90 font-semibold">
            <Plus className="h-4 w-4" />
            New Assignment
          </Button>
        </Link>
      </div>

      {/* shadcn DataTable Component */}
      <DataTable
        columns={columns}
        data={assignments}
        searchKey="title"
        searchPlaceholder="Search assignments by title…"
        pageSizeOptions={[10, 25, 50]}
        initialPageSize={10}
        loading={loading}
        exportFilename="teacher_assignments.csv"
        emptyMessage={
          <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
            <ClipboardList className="h-8 w-8 opacity-40 mb-2" />
            <span className="font-semibold text-foreground">No assignments found</span>
            <p className="text-xs text-muted-foreground mt-1">
              {assignments.length === 0
                ? "No assignments yet. Create your first one above."
                : "No assignments match your search."}
            </p>
          </div>
        }
      />
    </div>
  );
}

