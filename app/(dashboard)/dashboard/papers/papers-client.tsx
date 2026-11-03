"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  FileText,
  Search,
  Plus,
  Trash2,
  Loader2,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Lightbulb,
  ScanLine,
  Edit2,
  Check,
  Undo2,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared";
import { toast } from "sonner";
import { listPapers, deletePaper, publishPaper, unpublishPaper, type PaperListDTO } from "./actions";
import { downloadPaperExport } from "@/lib/paper-export-client";
import { type PaperDocumentType } from "@/lib/paper-document";
import type { PaginatedResponse } from "@/types";

interface PapersClientProps {
  initialData: PaginatedResponse<PaperListDTO>;
}

export function PapersClient({ initialData }: PapersClientProps) {
  const [data, setData] = useState(initialData);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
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
          fetchPapers(data.meta.page);
        } else {
          toast.error(res.error || "Failed to publish paper.");
        }
      } else {
        const res = await unpublishPaper(paper.id);
        if (res.success) {
          toast.success(`"${paper.title}" unpublished and unlocked for editing.`);
          fetchPapers(data.meta.page);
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

  async function fetchPapers(page = 1) {
    startTransition(async () => {
      try {
        const res = await listPapers({
          search: search.trim() || undefined,
          status: statusFilter !== "ALL" ? statusFilter : undefined,
          page,
          pageSize: 20,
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
        fetchPapers(data.meta.page);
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
        includeAnswerKey: false, // Student question paper never includes inline answers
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
            <span>Create Paper</span>
          </Button>
        </Link>
      </div>

      {/* Filter and Search Bar */}
      <Card className="border border-border/70 bg-card/60 backdrop-blur-xs shadow-xs">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search papers by title..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && fetchPapers(1)}
                className="pl-9 h-10 text-sm"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Select
                value={statusFilter}
                onValueChange={(val) => {
                  if (val) setStatusFilter(val);
                }}
              >
                <SelectTrigger className="w-full sm:w-44 h-10 text-xs font-medium">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Statuses</SelectItem>
                  <SelectItem value="DRAFT">Unpublished (Draft)</SelectItem>
                  <SelectItem value="PUBLISHED">Published</SelectItem>
                  <SelectItem value="ARCHIVED">Archived</SelectItem>
                </SelectContent>
              </Select>

              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchPapers(1)}
                disabled={isPending}
                className="h-10 px-4 cursor-pointer font-semibold shrink-0"
              >
                {isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <span>Filter</span>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Papers Table */}
      <Card className="border border-border/70 bg-card/80 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow className="hover:bg-transparent">
                <TableHead className="font-bold text-xs uppercase tracking-wider">
                  Paper Title
                </TableHead>
                <TableHead className="font-bold text-xs uppercase tracking-wider">
                  Subject / Exam
                </TableHead>
                <TableHead className="font-bold text-xs uppercase tracking-wider text-center">
                  Questions
                </TableHead>
                <TableHead className="font-bold text-xs uppercase tracking-wider text-center">
                  Total Marks
                </TableHead>
                <TableHead className="font-bold text-xs uppercase tracking-wider">
                  Status
                </TableHead>
                <TableHead className="font-bold text-xs uppercase tracking-wider">
                  Created By
                </TableHead>
                <TableHead className="font-bold text-xs uppercase tracking-wider">
                  Created Date
                </TableHead>
                <TableHead className="font-bold text-xs uppercase tracking-wider text-right pr-6">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isPending ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={8} className="h-14 text-center">
                      <div className="flex items-center justify-center gap-2 text-muted-foreground text-xs">
                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                        <span>Updating list...</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : data.items.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="h-48 text-center text-muted-foreground text-sm"
                  >
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <FileText className="h-8 w-8 text-muted-foreground/40" />
                      <span className="font-medium">No matching papers found.</span>
                      <p className="text-xs text-muted-foreground max-w-xs">
                        Try modifying your search or click Create Paper above.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                data.items.map((paper) => {
                  const isDraft = paper.status === "DRAFT";

                  return (
                    <TableRow
                      key={paper.id}
                      className="hover:bg-muted/30 transition-colors"
                    >
                      {/* Title */}
                      <TableCell className="font-bold text-foreground py-3.5">
                        <div className="flex items-center gap-2.5">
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
                      </TableCell>

                      {/* Subject */}
                      <TableCell className="text-xs font-medium text-muted-foreground">
                        {paper.subject?.name ?? "General / Multiple"}
                      </TableCell>

                      {/* Questions Count */}
                      <TableCell className="text-center">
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
                      </TableCell>

                      {/* Marks */}
                      <TableCell className="text-center font-bold text-sm text-foreground">
                        {paper.totalMarks} M
                      </TableCell>

                      {/* Status with Publish / Unpublish quick action */}
                      <TableCell>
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
                      </TableCell>

                      {/* Created By */}
                      <TableCell className="text-xs">
                        {paper.createdBy ? (
                          <div className="flex items-center gap-2">
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-[11px] uppercase border border-primary/20">
                              {(paper.createdBy.name || paper.createdBy.email || "U").charAt(0)}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span
                                className="font-semibold text-foreground truncate max-w-[130px]"
                                title={paper.createdBy.name || paper.createdBy.email}
                              >
                                {paper.createdBy.name || "Teacher"}
                              </span>
                              <span
                                className="text-[10px] text-muted-foreground truncate max-w-[130px]"
                                title={paper.createdBy.email}
                              >
                                {paper.createdBy.email}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-xs italic">School Admin</span>
                        )}
                      </TableCell>

                      {/* Created Date */}
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(paper.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </TableCell>

                      {/* Actions */}
                      <TableCell className="text-right pr-6">
                        <div className="flex items-center justify-end gap-1.5">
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

                          {/* 4. OMR Sheet (Custom Wizard Page) */}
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

                          {/* Edit Paper Button — Editable while paper is Unpublished (DRAFT) */}
                          {paper.status === "PUBLISHED" ? (
                            <Button
                              id={`edit-paper-btn-${paper.id}`}
                              variant="outline"
                              size="sm"
                              disabled
                              title="Published papers cannot be edited until unpublished"
                              className="h-8 gap-1.5 text-xs font-semibold opacity-50 cursor-not-allowed border-zinc-500/20 text-muted-foreground"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Edit</span>
                            </Button>
                          ) : (
                            <Link
                              id={`edit-paper-btn-${paper.id}`}
                              href={`/dashboard/papers/${paper.id}/edit`}
                              title="Edit Unpublished Paper"
                              className={cn(
                                buttonVariants({ variant: "outline", size: "sm" }),
                                "h-8 gap-1.5 text-xs font-semibold cursor-pointer border-indigo-500/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10"
                              )}
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Edit</span>
                            </Link>
                          )}

                          <Button
                            id={`delete-paper-btn-${paper.id}`}
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteTarget(paper)}
                            title="Delete Paper"
                            className="h-8 w-8 p-0 text-muted-foreground hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination controls */}
        {data.meta.totalPages > 1 && (
          <div className="flex items-center justify-between p-4 border-t border-border/50 text-xs text-muted-foreground">
            <span>
              Page {data.meta.page} of {data.meta.totalPages} ({data.meta.total} total)
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={data.meta.page <= 1 || isPending}
                onClick={() => fetchPapers(data.meta.page - 1)}
                className="h-7 w-7 p-0 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={data.meta.page >= data.meta.totalPages || isPending}
                onClick={() => fetchPapers(data.meta.page + 1)}
                className="h-7 w-7 p-0 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>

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
