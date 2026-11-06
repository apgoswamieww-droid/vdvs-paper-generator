"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  FileText,
  Search,
  Plus,
  Trash2,
  Loader2,
  KeyRound,
  Lightbulb,
  ScanLine,
  Edit2,
  Check,
  Undo2,
  Filter,
} from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "@/components/shared";
import { toast } from "sonner";
import { listPapers, deletePaper, publishPaper, unpublishPaper, type PaperListDTO } from "./actions";
import { downloadPaperExport } from "@/lib/paper-export-client";
import { type PaperDocumentType } from "@/lib/paper-document";
import type { PaginatedResponse } from "@/types";
import {
  DataTable,
  DataTableColumnHeader,
  DataTableFacetedFilter,
} from "@/components/ui/data-table";

interface PapersClientProps {
  initialData: PaginatedResponse<PaperListDTO>;
}

const STATUS_OPTIONS = [
  { label: "Draft / Unpublished", value: "DRAFT" },
  { label: "Published", value: "PUBLISHED" },
  { label: "Archived", value: "ARCHIVED" },
];

export function PapersClient({ initialData }: PapersClientProps) {
  const [data, setData] = useState(initialData);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [pageSize, setPageSize] = useState<number>(initialData.meta.pageSize || 10);
  const [isPending, startTransition] = useTransition();

  // Delete modal state
  const [deleteTarget, setDeleteTarget] = useState<PaperListDTO | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // PDF Exporting map
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [exportingType, setExportingType] = useState<PaperDocumentType | null>(null);
  const [statusActionId, setStatusActionId] = useState<string | null>(null);

  async function handleToggleStatus(paper: PaperListDTO) {
    const isDraft = paper.status === "DRAFT";
    setStatusActionId(paper.id);
    try {
      if (isDraft) {
        const res = await publishPaper(paper.id);
        if (res.success) {
          toast.success(`"${paper.title}" published successfully!`);
          fetchPapers(data.meta.page, pageSize);
        } else {
          toast.error(res.error || "Failed to publish paper.");
        }
      } else {
        const res = await unpublishPaper(paper.id);
        if (res.success) {
          toast.success(`"${paper.title}" unpublished and unlocked for editing.`);
          fetchPapers(data.meta.page, pageSize);
        } else {
          toast.error(res.error || "Failed to unpublish paper.");
        }
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update paper status.");
    } finally {
      setStatusActionId(null);
    }
  }

  async function fetchPapers(page = 1, size = pageSize, query = search, status = statusFilter) {
    startTransition(async () => {
      try {
        const res = await listPapers({
          search: query.trim() || undefined,
          status: status !== "ALL" ? status : undefined,
          page,
          pageSize: size,
        });
        setData(res);
      } catch {
        toast.error("Failed to load papers.");
      }
    });
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await deletePaper(deleteTarget.id);
      if (res.success) {
        toast.success("Paper deleted successfully.");
        setDeleteTarget(null);
        fetchPapers(data.meta.page, pageSize);
      } else {
        toast.error(res.error || "Could not delete paper.");
      }
    } catch {
      toast.error("Failed to delete paper.");
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleDownloadExport(
    paper: PaperListDTO,
    documentType: PaperDocumentType = "paper"
  ) {
    setExportingId(paper.id);
    setExportingType(documentType);
    const docLabel =
      documentType === "paper"
        ? "Question Paper"
        : documentType === "answer-key"
          ? "Answer Key"
          : documentType === "solution"
            ? "Solution"
            : "OMR Sheet";

    try {
      toast.info(`Preparing ${docLabel} PDF for "${paper.title}"...`);
      await downloadPaperExport({
        paperId: paper.id,
        paperTitle: paper.title,
        documentType,
        format: "pdf",
        includeAnswerKey: false,
        setCount: paper.setCount ?? 1,
      });
      toast.success(`${docLabel} PDF downloaded successfully!`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : `Failed to download ${docLabel} PDF.`);
    } finally {
      setExportingId(null);
      setExportingType(null);
    }
  }

  // Column definitions for shadcn DataTable
  const columns = useMemo<ColumnDef<PaperListDTO>[]>(() => [
    {
      accessorKey: "title",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Paper Title" />,
      cell: ({ row }) => {
        const paper = row.original;
        return (
          <div className="flex items-center gap-2.5 min-w-[220px]">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <span className="text-sm font-bold text-foreground hover:text-primary transition-colors block">
                {paper.title}
              </span>
              <span className="text-[11px] text-muted-foreground font-normal">
                Mode: {paper.generationMode}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "subject",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Subject / Exam" />,
      cell: ({ row }) => (
        <span className="text-xs font-medium text-muted-foreground">
          {row.original.subject?.name ?? "General / Multiple"}
        </span>
      ),
    },
    {
      id: "questions",
      accessorFn: (row) => row._count.totalQuestions,
      header: ({ column }) => (
        <div className="text-center">
          <DataTableColumnHeader column={column} title="Questions" />
        </div>
      ),
      cell: ({ row }) => {
        const paper = row.original;
        return (
          <div className="flex flex-col items-center gap-1">
            <Badge variant="secondary" className="font-mono text-xs font-semibold">
              {paper._count.totalQuestions} Qs
            </Badge>
            {paper.setCount > 1 && (
              <Badge
                variant="outline"
                className="text-[10px] py-0 px-1.5 font-bold bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30"
                title={`${paper.setCount} sets generated with matching answer keys and solutions`}
              >
                {paper.setCount} Sets
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "totalMarks",
      header: ({ column }) => (
        <div className="text-center">
          <DataTableColumnHeader column={column} title="Total Marks" />
        </div>
      ),
      cell: ({ row }) => (
        <div className="text-center font-bold text-sm text-foreground">
          {row.original.totalMarks} M
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
      cell: ({ row }) => {
        const paper = row.original;
        const isDraft = paper.status === "DRAFT";

        return (
          <div className="flex flex-col gap-1.5 items-start">
            {isDraft ? (
              <Badge
                variant="outline"
                className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 text-xs font-bold gap-1.5 py-0.5 px-2.5 rounded-full"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                <span>Unpublished</span>
              </Badge>
            ) : paper.status === "PUBLISHED" ? (
              <Badge
                variant="outline"
                className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-xs font-bold gap-1.5 py-0.5 px-2.5 rounded-full"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span>Published</span>
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/30 text-xs font-medium py-0.5 px-2 rounded-full"
              >
                <span>Archived</span>
              </Badge>
            )}

            {isDraft ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={statusActionId === paper.id}
                onClick={() => handleToggleStatus(paper)}
                className="h-6 text-[11px] px-2 font-semibold border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 cursor-pointer"
                title="Publish paper so it can be conducted / exported officially"
              >
                {statusActionId === paper.id ? (
                  <Loader2 className="h-3 w-3 animate-spin mr-1" />
                ) : (
                  <Check className="h-3 w-3 mr-1" />
                )}
                <span>Publish</span>
              </Button>
            ) : paper.status === "PUBLISHED" ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={statusActionId === paper.id}
                onClick={() => handleToggleStatus(paper)}
                className="h-6 text-[11px] px-2 font-semibold border-amber-500/40 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 cursor-pointer"
                title="Unpublish paper to revert it to Draft status and unlock editing"
              >
                {statusActionId === paper.id ? (
                  <Loader2 className="h-3 w-3 animate-spin mr-1" />
                ) : (
                  <Undo2 className="h-3 w-3 mr-1" />
                )}
                <span>Unpublish</span>
              </Button>
            ) : null}
          </div>
        );
      },
    },
    {
      accessorKey: "createdBy",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Created By" />,
      cell: ({ row }) => {
        const author = row.original.createdBy;
        return author ? (
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-[11px] uppercase border border-primary/20">
              {(author.name || author.email || "U").charAt(0)}
            </div>
            <div className="flex flex-col min-w-0">
              <span
                className="font-semibold text-foreground truncate max-w-[130px]"
                title={author.name || author.email}
              >
                {author.name || "Teacher"}
              </span>
              <span
                className="text-[10px] text-muted-foreground truncate max-w-[130px]"
                title={author.email}
              >
                {author.email}
              </span>
            </div>
          </div>
        ) : (
          <span className="text-muted-foreground text-xs italic">School Admin</span>
        );
      },
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Created Date" />,
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {new Date(row.original.createdAt).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </span>
      ),
    },
    {
      id: "actions",
      header: () => <div className="text-right pr-4">Actions</div>,
      cell: ({ row }) => {
        const paper = row.original;
        const isDraft = paper.status === "DRAFT";

        return (
          <div className="flex items-center justify-end gap-1.5 pr-4">
            {/* 1. Question Paper (PDF) */}
            <Button
              id={`export-pdf-btn-${paper.id}`}
              variant="outline"
              size="sm"
              disabled={exportingId === paper.id}
              onClick={() => handleDownloadExport(paper, "paper")}
              title="Download Question Paper PDF (Student copy, no answers)"
              className="h-8 gap-1.5 text-xs font-semibold cursor-pointer border-blue-500/30 text-blue-600 dark:text-blue-400 hover:bg-blue-500/10"
            >
              {exportingId === paper.id && (exportingType === "paper" || !exportingType) ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">Paper</span>
            </Button>

            {/* 2. Answer Key (PDF) */}
            <Button
              id={`export-answer-key-btn-${paper.id}`}
              variant="outline"
              size="sm"
              disabled={exportingId === paper.id}
              onClick={() => handleDownloadExport(paper, "answer-key")}
              title="Download Answer Key PDF"
              className="h-8 gap-1.5 text-xs font-semibold cursor-pointer border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
            >
              {exportingId === paper.id && exportingType === "answer-key" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <KeyRound className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">Key</span>
            </Button>

            {/* 3. Solution (PDF) */}
            <Button
              id={`export-solution-btn-${paper.id}`}
              variant="outline"
              size="sm"
              disabled={exportingId === paper.id}
              onClick={() => handleDownloadExport(paper, "solution")}
              title="Download Solution PDF (Full answers with explanations)"
              className="h-8 gap-1.5 text-xs font-semibold cursor-pointer border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10"
            >
              {exportingId === paper.id && exportingType === "solution" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Lightbulb className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">Solution</span>
            </Button>

            {/* 4. OMR Sheet */}
            <Link
              id={`export-omr-btn-${paper.id}`}
              href={`/dashboard/papers/${paper.id}/omr`}
              title="Custom OMR Sheet Generator Wizard"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "h-8 gap-1.5 text-xs font-semibold cursor-pointer border-purple-500/30 text-purple-600 dark:text-purple-400 hover:bg-purple-500/10"
              )}
            >
              <ScanLine className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">OMR</span>
            </Link>

            {/* 5. Edit Button */}
            {isDraft ? (
              <Link
                id={`edit-paper-btn-${paper.id}`}
                href={`/dashboard/papers/${paper.id}/edit`}
                title="Edit Draft Paper"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "h-8 w-8 p-0 cursor-pointer border-border hover:bg-accent"
                )}
              >
                <Edit2 className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="sr-only">Edit Paper</span>
              </Link>
            ) : (
              <Button
                id={`edit-paper-btn-${paper.id}`}
                variant="outline"
                size="sm"
                disabled
                title="Published papers cannot be edited until unpublished"
                className="h-8 w-8 p-0 opacity-40 cursor-not-allowed border-border"
              >
                <Edit2 className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="sr-only">Edit Paper</span>
              </Button>
            )}

            {/* 6. Delete Button */}
            <Button
              id={`delete-paper-btn-${paper.id}`}
              variant="outline"
              size="sm"
              onClick={() => setDeleteTarget(paper)}
              title="Delete Paper"
              className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-500/10 border-red-500/30 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="sr-only">Delete Paper</span>
            </Button>
          </div>
        );
      },
    },
  ], [exportingId, exportingType, statusActionId]);

  return (
    <div className="space-y-6">
      {/* Header section with Create Paper button */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground">
            Papers
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your generated exam papers, review drafts, and export PDFs.
          </p>
        </div>

        <Link href="/dashboard/papers/new" id="create-paper-button-link">
          <Button
            id="create-paper-btn"
            size="lg"
            className="gap-2 shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer font-bold"
          >
            <Plus className="h-4 w-4" />
            Create Paper
          </Button>
        </Link>
      </div>

      {/* shadcn DataTable Component */}
      <DataTable
        columns={columns}
        data={data.items}
        searchKey="title"
        searchPlaceholder="Search papers by title..."
        pageSizeOptions={[10, 20, 50, 100]}
        initialPageSize={pageSize}
        exportFilename="papers_library.csv"
        loading={isPending}
        emptyMessage={
          <div className="flex flex-col items-center justify-center space-y-2 py-8">
            <FileText className="h-8 w-8 text-muted-foreground/40" />
            <span className="font-semibold text-foreground">No matching papers found.</span>
            <p className="text-xs text-muted-foreground max-w-xs text-center">
              Try modifying your search or click Create Paper above.
            </p>
          </div>
        }
        toolbarChildren={
          <div className="flex items-center gap-2">
            {/* Quick status filter select */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-muted-foreground hidden sm:inline">Status:</span>
              <select
                aria-label="Filter papers by status"
                value={statusFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setStatusFilter(val);
                  fetchPapers(1, pageSize, search, val);
                }}
                className="h-8 rounded-md border border-input bg-background/80 px-2.5 py-1 text-xs font-semibold focus:outline-hidden focus:ring-1 focus:ring-ring"
              >
                <option value="ALL">All Statuses</option>
                <option value="DRAFT">Unpublished (Draft)</option>
                <option value="PUBLISHED">Published</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </div>
          </div>
        }
      />

      {/* Delete Confirmation Modal */}
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Paper"
        description={`Are you sure you want to delete "${deleteTarget?.title}"? This action cannot be undone.`}
        confirmLabel="Delete"
        loading={isDeleting}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
