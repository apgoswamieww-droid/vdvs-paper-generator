"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { getStudentResults } from "@/app/(dashboard)/dashboard/student/actions";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DataTable,
  DataTableColumnHeader,
} from "@/components/ui/data-table";
import { Trophy, CheckCircle, ArrowLeft } from "lucide-react";
import Link from "next/link";

interface StudentResultRow {
  id: string;
  assignmentTitle: string;
  score: number | null;
  totalMarks: number;
  mcqScore: number;
  subjectiveScore: number;
  gradedAt: string | null;
  submittedAt: string | null;
}

export function ResultsContent() {
  const searchParams = useSearchParams();
  const instantScore = searchParams.get("score");
  const instantTotal = searchParams.get("total");
  const wasAuto = searchParams.get("auto") === "true";

  const [results, setResults] = useState<StudentResultRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getStudentResults()
      .then((data) => setResults(data as StudentResultRow[]))
      .finally(() => setLoading(false));
  }, []);

  const columns = useMemo<ColumnDef<StudentResultRow>[]>(() => [
    {
      accessorKey: "assignmentTitle",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Exam" />,
      cell: ({ row }) => (
        <span className="font-[Nunito] font-medium text-foreground">
          {row.original.assignmentTitle}
        </span>
      ),
    },
    {
      accessorKey: "score",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Score" />,
      cell: ({ row }) => {
        const r = row.original;
        return (
          <div>
            <span className="font-[Rasa] text-lg font-bold text-secondary">
              {r.score ?? "—"}
            </span>
            <span className="font-[Nunito] text-xs text-muted-foreground">/{r.totalMarks}</span>
          </div>
        );
      },
    },
    {
      accessorKey: "mcqScore",
      header: ({ column }) => (
        <div className="text-center">
          <DataTableColumnHeader column={column} title="MCQ" />
        </div>
      ),
      cell: ({ row }) => (
        <div className="text-center tabular-nums text-muted-foreground font-[Nunito]">
          {row.original.mcqScore}
        </div>
      ),
    },
    {
      accessorKey: "subjectiveScore",
      header: ({ column }) => (
        <div className="text-center">
          <DataTableColumnHeader column={column} title="Subjective" />
        </div>
      ),
      cell: ({ row }) => (
        <div className="text-center tabular-nums text-muted-foreground font-[Nunito]">
          {row.original.subjectiveScore}
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      accessorFn: (row) => (row.gradedAt ? "Graded" : "Pending"),
      cell: ({ row }) => {
        const isGraded = !!row.original.gradedAt;
        return (
          <Badge
            variant="outline"
            className={
              isGraded
                ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/20"
                : "bg-amber-500/15 text-amber-400 border-amber-500/20"
            }
          >
            {isGraded ? "Graded" : "Pending"}
          </Badge>
        );
      },
    },
    {
      accessorKey: "submittedAt",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Date" />,
      cell: ({ row }) => (
        <span className="font-[Nunito] text-xs text-muted-foreground">
          {row.original.submittedAt ? new Date(row.original.submittedAt).toLocaleDateString() : "—"}
        </span>
      ),
    },
  ], []);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/dashboard/student">
          <Button variant="ghost" size="icon-sm"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <div>
          <h1 className="font-[Rasa] text-2xl font-bold tracking-tight">My Results</h1>
          <p className="font-[Nunito] text-sm text-muted-foreground">
            View your exam scores and performance
          </p>
        </div>
      </div>

      {instantScore != null && (
        <Card className="border-secondary/30 bg-secondary/5">
          <CardContent className="p-6 text-center space-y-3">
            <Trophy className="h-12 w-12 text-secondary mx-auto" />
            <h2 className="font-[Rasa] text-2xl font-bold">
              {wasAuto ? "Time Expired — Auto-Submitted" : "Exam Submitted!"}
            </h2>
            <p className="font-[Nunito] text-lg">
              Your Score:{" "}
              <span className="font-bold text-secondary">
                {instantScore} / {instantTotal}
              </span>
            </p>
          </CardContent>
        </Card>
      )}

      {/* shadcn DataTable Component */}
      <DataTable
        columns={columns}
        data={results}
        searchKey="assignmentTitle"
        searchPlaceholder="Search results by exam name…"
        pageSizeOptions={[10, 25, 50]}
        initialPageSize={10}
        loading={loading}
        exportFilename="student_results.csv"
        emptyMessage={
          <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
            <CheckCircle className="h-8 w-8 opacity-40 mb-2" />
            <span className="font-semibold text-foreground">No results yet</span>
            <p className="text-xs text-muted-foreground mt-1">
              Take an exam to see your scores here.
            </p>
          </div>
        }
      />
    </div>
  );
}

