"use client";

// ============================================================
//  Question Bank client — advanced data table (Dark-Only Refactor)
// ============================================================

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { formatDateISO } from "@/lib/utils";
import { nodeLabel, taxLabel } from "@/lib/taxonomy-label";
import {
  DataTable,
  DataTableColumnHeader,
} from "@/components/ui/data-table";
import {
  listQuestions,
  deleteQuestion,
  assignQuestionTeacher,
  bulkAssignQuestionTeacher,
  type QuestionListDTO,
  type TaxonomyNode,
} from "./actions";
import {
  QUESTIONS_LIST_PATH,
  serializeListState,
  type QuestionsListState,
} from "./list-state";
import type { PaginatedResponse } from "@/types";
import type { QuestionFilterInput } from "@/lib/validations";
import { MEDIUMS } from "@/lib/validations";
import { KaTeXRenderer } from "@/components/shared/katex-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog, showResultToast, showErrorToast } from "@/components/shared";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Plus, Upload, Search, X, Pencil, Trash2, Eye, UserCheck, ChevronLeft, ChevronRight, List, Languages } from "lucide-react";
import { ImportDialog } from "./import/import-dialog";
import { QuestionDetailDialog } from "./question-detail-dialog";

type Filters = Partial<QuestionFilterInput>;

/** Shown before any search/filter/"All" — no questions are loaded on entry. */
const IDLE_DATA: PaginatedResponse<QuestionListDTO> = {
  items: [],
  meta: { page: 1, pageSize: 20, total: 0, totalPages: 1 },
};
const DEFAULT_FILTERS: Filters = { page: 1, pageSize: 20 };

const DIFFICULTY_STYLES: Record<string, string> = {
  EASY: "bg-emerald-500/15 text-emerald-400",
  MEDIUM: "bg-amber-500/15 text-amber-400",
  HARD: "bg-red-500/15 text-red-400",
};

const TYPE_LABELS: Record<string, string> = {
  MCQ: "MCQ",
  SHORT_ANSWER: "Short",
  LONG_ANSWER: "Long",
  TRUE_FALSE: "T/F",
  FILL_IN_THE_BLANK: "Fill blank",
  MATCH_THE_FOLLOWING: "Match",
  CASE_STUDY: "Case study",
  NUMERIC: "Numeric",
};

const BLOOM_LEVELS = [
  "REMEMBER",
  "UNDERSTAND",
  "APPLY",
  "ANALYZE",
  "EVALUATE",
  "CREATE",
];
const QUESTION_TYPES = Object.keys(TYPE_LABELS);
const DIFFICULTIES = ["EASY", "MEDIUM", "HARD"];
const MEDIUM_LABELS: Record<string, string> = {
  ENGLISH: "English",
  GUJARATI: "Gujarati",
  HINDI: "Hindi",
};

export function QuestionsClient({
  tree,
  isAdmin,
  teachers,
  initialState,
}: {
  tree: TaxonomyNode[];
  isAdmin: boolean;
  teachers: { id: string; name: string }[];
  /** Table state carried in the URL when returning from the edit page. */
  initialState?: QuestionsListState | null;
}) {
  const router = useRouter();
  const [data, setData] = useState(IDLE_DATA);
  // "idle" = nothing queried yet (prompt + Show all); "list" = fetching/rendering.
  const [mode, setMode] = useState<"idle" | "list">(initialState ? "list" : "idle");
  const [filters, setFilters] = useState<Filters>(() => ({
    ...DEFAULT_FILTERS,
    ...(initialState?.filters ?? {}),
  }));
  const [searchInput, setSearchInput] = useState(initialState?.searchInput ?? "");
  const [classId, setClassId] = useState(initialState?.classId ?? "");
  const [isPending, startTransition] = useTransition();

  // Dialog state
  const [importOpen, setImportOpen] = useState(false);

  // Question details modal state
  const [viewId, setViewId] = useState<string | null>(null);
  const [viewOpen, setViewOpen] = useState(false);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<QuestionListDTO | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  // Assign-to-teacher dialog state (admins only)
  const [assignTarget, setAssignTarget] = useState<QuestionListDTO | null>(null);
  const [assignTeacherId, setAssignTeacherId] = useState("");
  const [assignPending, setAssignPending] = useState(false);

  // Bulk Assign dialog state (admins only)
  const [bulkAssignOpen, setBulkAssignOpen] = useState(false);
  const [bulkAssignTeacherId, setBulkAssignTeacherId] = useState("");
  const [bulkAssignPending, setBulkAssignPending] = useState(false);

  const fetchPage = useCallback((f: Filters) => {
    startTransition(async () => {
      const res = await listQuestions(f);
      setData(res);
    });
  }, []);

  // Load only once the user engages (search, filter, page, or Show all).
  useEffect(() => {
    if (mode === "idle") return;
    fetchPage(filters);
  }, [mode, filters, fetchPage]);

  // Debounced search — also flips the page out of idle on first keystroke.
  useEffect(() => {
    if (!searchInput && mode === "idle") return;
    const t = setTimeout(() => {
      setFilters((f) =>
        searchInput === (f.search ?? "")
          ? f
          : { ...f, search: searchInput, page: 1 }
      );
      if (searchInput) setMode("list");
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput, mode]);

  // Taxonomy cascade
  const subjects = useMemo(
    () => tree.find((c) => c.id === classId)?.children ?? [],
    [tree, classId]
  );
  const chapters = useMemo(
    () => subjects.find((s) => s.id === filters.subjectId)?.children ?? [],
    [subjects, filters.subjectId]
  );
  const topics = useMemo(
    () => chapters.find((c) => c.id === filters.chapterId)?.children ?? [],
    [chapters, filters.chapterId]
  );

  /** Any filter change engages the listing (fetch happens via the effect). */
  const applyFilters = (update: (f: Filters) => Filters) => {
    setMode("list");
    setFilters(update);
  };

  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    applyFilters((f) => ({ ...f, [key]: value, page: 1 }));

  /** Clear search + filters and list the whole bank. */
  const showAll = () => {
    setSearchInput("");
    setClassId("");
    setMode("list");
    setFilters({ ...DEFAULT_FILTERS });
  };

  /** Back to the empty prompt without querying anything. */
  const resetIdle = () => {
    setSearchInput("");
    setClassId("");
    setMode("idle");
    setFilters({ ...DEFAULT_FILTERS });
    setData(IDLE_DATA);
  };

  const refetch = () => fetchPage(filters);

  /** Edit URL carrying the current table state, so the listing can resume. */
  const editHref = (id: string) => {
    const base = `${QUESTIONS_LIST_PATH}/${id}`;
    if (mode !== "list") return base;
    const query = serializeListState({ filters, searchInput, classId });
    return query ? `${base}?${query}` : base;
  };

  const onDelete = async (q: QuestionListDTO) => {
    setDeletePending(true);
    try {
      const res = await deleteQuestion(q.id);
      showResultToast(res, { successMessage: "Question deleted.", errorMessage: "Could not delete the question." });
      if (res.success) {
        setDeleteTarget(null);
        refetch();
      }
    } catch {
      showErrorToast();
    } finally {
      setDeletePending(false);
    }
  };

  const canAssign = (q: QuestionListDTO) =>
    isAdmin && q.createdByAi && q.status === "PENDING" && !q.assignedTeacherId;

  const onAssign = async () => {
    if (!assignTarget || !assignTeacherId) return;
    setAssignPending(true);
    try {
      const res = await assignQuestionTeacher(assignTarget.id, assignTeacherId);
      showResultToast(res, {
        successMessage: "Question assigned to teacher.",
        errorMessage: "Could not assign the question.",
      });
      if (res.success) {
        setAssignTarget(null);
        setAssignTeacherId("");
        refetch();
      }
    } catch {
      showErrorToast();
    } finally {
      setAssignPending(false);
    }
  };

  const { items, meta } = data;
  // First page of a freshly engaged listing (e.g. restored from the URL) —
  // the data object is still the untouched idle placeholder, so show the
  // skeleton instead of a premature "no results" row.
  const awaitingFirstPage = mode === "list" && data === IDLE_DATA;
  const loadingRows = isPending || awaitingFirstPage;

  const columns = useMemo<ColumnDef<QuestionListDTO>[]>(() => [
    {
      accessorKey: "code",
      header: ({ column }) => <DataTableColumnHeader column={column} title="ID" />,
      cell: ({ row }) => (
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
          #{row.original.code}
        </span>
      ),
    },
    {
      accessorKey: "questionText",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Question" />,
      cell: ({ row }) => {
        const q = row.original;
        return (
          <div className="max-w-md">
            <div className="line-clamp-2">
              <KaTeXRenderer text={q.questionText} />
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {q.previousYearTag && (
                <Badge variant="outline" className="text-[10px] border-primary/30 text-primary">
                  {q.previousYearTag}
                </Badge>
              )}
              {q.createdByAi && (
                <Badge variant="outline" className="text-[10px] border-fuchsia-500/40 text-fuchsia-400">
                  AI
                </Badge>
              )}
              {q.createdByAi && q.status === "PENDING" && (
                <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-400">
                  Pending
                </Badge>
              )}
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "medium",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Medium" />,
      cell: ({ row }) => {
        const q = row.original;
        return (
          <div>
            <Badge variant="secondary" className="text-[11px]">
              {MEDIUM_LABELS[q.medium] ?? q.medium}
            </Badge>
            {q.linked && (
              <Badge
                variant="outline"
                className="mt-1 block w-fit border-emerald-500/40 text-[10px] text-emerald-400"
              >
                EN/GUJ Linked
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "questionType",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Type" />,
      cell: ({ row }) => (
        <Badge variant="secondary" className="text-[11px]">
          {TYPE_LABELS[row.original.questionType] ?? row.original.questionType}
        </Badge>
      ),
    },
    {
      accessorKey: "difficulty",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Difficulty" />,
      cell: ({ row }) => {
        const q = row.original;
        return (
          <span
            className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${DIFFICULTY_STYLES[q.difficulty]}`}
          >
            {q.difficulty[0] + q.difficulty.slice(1).toLowerCase()}
          </span>
        );
      },
    },
    {
      accessorKey: "marks",
      header: ({ column }) => (
        <div className="text-center">
          <DataTableColumnHeader column={column} title="Marks" />
        </div>
      ),
      cell: ({ row }) => <div className="text-center tabular-nums">{row.original.marks}</div>,
    },
    {
      accessorKey: "bloomLevel",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Bloom" />,
      cell: ({ row }) => {
        const bl = row.original.bloomLevel;
        return (
          <span className="text-xs text-muted-foreground">
            {bl ? bl[0] + bl.slice(1).toLowerCase() : "—"}
          </span>
        );
      },
    },
    {
      id: "scope",
      header: "Scope",
      cell: ({ row }) => {
        const q = row.original;
        return (
          <div className="text-xs text-muted-foreground">
            <div>{q.subject?.name ?? "—"}</div>
            {q.chapter && <span className="block text-muted-foreground/60">{q.chapter.name}</span>}
          </div>
        );
      },
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Added" />,
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {formatDateISO(row.original.createdAt)}
        </span>
      ),
    },
    {
      id: "actions",
      header: () => <div className="w-20 text-right">Actions</div>,
      cell: ({ row }) => {
        const q = row.original;
        return (
          <div className="flex justify-end gap-0.5" onClick={(e) => e.stopPropagation()}>
            {canAssign(q) && (
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label="Assign to a teacher"
                title="Assign to a teacher for review"
                onClick={() => {
                  setAssignTeacherId("");
                  setAssignTarget(q);
                }}
                className="text-muted-foreground hover:text-primary"
              >
                <UserCheck className="h-3 w-3" />
              </Button>
            )}
            {!q.linked && (
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label="Add bilingual translation"
                title="Add bilingual translation (other medium)"
                onClick={() => {
                  router.push(`/dashboard/questions/new?link=${q.id}`);
                }}
                className="text-muted-foreground hover:text-primary"
              >
                <Languages className="h-3 w-3" />
              </Button>
            )}
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label="View question details"
              onClick={() => {
                setViewId(q.id);
                setViewOpen(true);
              }}
            >
              <Eye className="h-3 w-3" />
            </Button>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label="Edit question"
              onClick={() => {
                router.push(editHref(q.id));
              }}
            >
              <Pencil className="h-3 w-3" />
            </Button>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label="Delete question"
              onClick={() => {
                setDeleteTarget(q);
              }}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        );
      },
    },
  ], [router, isAdmin]);

  return (
    <div className="space-y-4">
      {/* ------- Toolbar ------- */}
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => router.push("/dashboard/questions/new")} className="gap-1.5">
          <Plus className="h-4 w-4" />
          Add Question
        </Button>
        <Button variant="outline" onClick={() => setImportOpen(true)} className="gap-1.5">
          <Upload className="h-4 w-4" />
          Import .docx
        </Button>
        <div className="ml-auto">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search text, tags, years, #ID..."
              className="pl-9 w-64"
            />
          </div>
        </div>
      </div>

      {/* ------- Filters ------- */}
      <Card>
        <CardContent className="p-3">
          <div className="flex flex-wrap items-center gap-2">
            <SelectFilter
              placeholder="Medium"
              value={(filters.medium as string) || null}
              onChange={(v) =>
                setFilter(
                  "medium",
                  (v ?? undefined) as Filters["medium"]
                )
              }
              items={MEDIUMS.map((m) => ({
                value: m,
                label: MEDIUM_LABELS[m],
              }))}
            />
            <SelectFilter
              placeholder="Class"
              value={classId || null}
              onChange={(v) => {
                setClassId(v ?? "");
                applyFilters((f) => ({
                  ...f,
                  subjectId: "",
                  chapterId: "",
                  topicId: "",
                  page: 1,
                }));
              }}
              items={tree.map((c) => ({ value: c.id, label: nodeLabel(c) }))}
            />
            <SelectFilter
              placeholder="Subject"
              value={filters.subjectId || null}
              onChange={(v) =>
                applyFilters((f) => ({
                  ...f,
                  subjectId: v ?? "",
                  chapterId: "",
                  topicId: "",
                  page: 1,
                }))
              }
              items={subjects.map((s) => ({ value: s.id, label: taxLabel(s.name, s.questionCount) }))}
              disabled={!classId}
            />
            <SelectFilter
              placeholder="Chapter"
              value={filters.chapterId || null}
              onChange={(v) =>
                applyFilters((f) => ({
                  ...f,
                  chapterId: v ?? "",
                  topicId: "",
                  page: 1,
                }))
              }
              items={chapters.map((c) => ({ value: c.id, label: taxLabel(c.name, c.questionCount) }))}
              disabled={!filters.subjectId}
            />
            <SelectFilter
              placeholder="Topic"
              value={filters.topicId || null}
              onChange={(v) => setFilter("topicId", v ?? "")}
              items={topics.map((t) => ({ value: t.id, label: taxLabel(t.name, t.questionCount) }))}
              disabled={!filters.chapterId}
            />
            <div className="h-5 w-px bg-border mx-1" />
            <SelectFilter
              placeholder="Type"
              value={(filters.questionType as string) || null}
              onChange={(v) =>
                setFilter(
                  "questionType",
                  (v ?? undefined) as Filters["questionType"]
                )
              }
              items={QUESTION_TYPES.map((t) => ({
                value: t,
                label: TYPE_LABELS[t],
              }))}
            />
            <SelectFilter
              placeholder="Difficulty"
              value={(filters.difficulty as string) || null}
              onChange={(v) =>
                setFilter(
                  "difficulty",
                  (v ?? undefined) as Filters["difficulty"]
                )
              }
              items={DIFFICULTIES.map((d) => ({
                value: d,
                label: d[0] + d.slice(1).toLowerCase(),
              }))}
            />
            <SelectFilter
              placeholder="Bloom"
              value={(filters.bloomLevel as string) || null}
              onChange={(v) =>
                setFilter(
                  "bloomLevel",
                  (v ?? undefined) as Filters["bloomLevel"]
                )
              }
              items={BLOOM_LEVELS.map((b) => ({
                value: b,
                label: b[0] + b.slice(1).toLowerCase(),
              }))}
            />
            <Button
              size="sm"
              variant="ghost"
              onClick={showAll}
              className="gap-1 text-muted-foreground"
            >
              <List className="h-3.5 w-3.5" />
              All
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={resetIdle}
              className="gap-1 text-muted-foreground"
            >
              <X className="h-3.5 w-3.5" />
              Reset
            </Button>
            {isAdmin && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setBulkAssignOpen(true)}
                className="gap-1 text-primary border-primary/20 hover:bg-primary/10 ml-auto"
              >
                <UserCheck className="h-3.5 w-3.5" />
                Bulk Assign
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ------- Table ------- */}
      {mode === "idle" ? (
        <Card>
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
            <Search className="h-8 w-8 text-muted-foreground/40" />
            <div className="space-y-1">
              <p className="text-sm font-medium">No questions loaded yet</p>
              <p className="text-sm text-muted-foreground">
                Search by text, tag, year or question ID like{" "}
                <span className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">
                  #506892
                </span>
                , pick a filter, or list the whole bank.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={showAll} className="gap-1.5">
              <List className="h-3.5 w-3.5" />
              Show all questions
            </Button>
          </div>
        </Card>
      ) : (
        <DataTable
          columns={columns}
          data={items}
          manualPagination={true}
          pageCount={meta.totalPages}
          pagination={{
            pageIndex: meta.page - 1,
            pageSize: meta.pageSize,
          }}
          onPaginationChange={(updater) => {
            const next =
              typeof updater === "function"
                ? updater({
                    pageIndex: meta.page - 1,
                    pageSize: meta.pageSize,
                  })
                : updater;
            setFilters((f) => ({
              ...f,
              page: next.pageIndex + 1,
              pageSize: next.pageSize,
            }));
          }}
          pageSizeOptions={[10, 20, 50, 100]}
          initialPageSize={meta.pageSize}
          loading={loadingRows}
          onRowClick={(q) => {
            setViewId(q.id);
            setViewOpen(true);
          }}
          exportFilename="question_bank_export.csv"
          emptyMessage={
            <div className="flex flex-col items-center justify-center space-y-2 py-8 text-center text-muted-foreground">
              <Search className="h-8 w-8 opacity-40" />
              <span className="font-semibold text-foreground">
                No questions match these filters.
              </span>
              <p className="text-xs text-muted-foreground">
                Try modifying your filters or search keywords above.
              </p>
            </div>
          }
        />
      )}

      {/* ------- Dialogs ------- */}
      <QuestionDetailDialog
        key={viewOpen ? (viewId ?? "closed") : "closed"}
        open={viewOpen}
        onOpenChange={setViewOpen}
        questionId={viewOpen ? viewId : null}
      />

      <ImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        tree={tree}
        onImported={refetch}
      />

      <Dialog
        open={!!assignTarget}
        onOpenChange={(o) => !o && setAssignTarget(null)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Assign to a teacher</DialogTitle>
            <DialogDescription>
              The assigned teacher will find this AI question in their review queue.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <SelectFilter
              placeholder="Select a teacher…"
              value={assignTeacherId || null}
              onChange={(v) => setAssignTeacherId(v ?? "")}
              items={teachers.map((t) => ({ value: t.id, label: t.name }))}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={assignPending} onClick={() => setAssignTarget(null)}>
              Cancel
            </Button>
            <Button disabled={assignPending || !assignTeacherId} onClick={onAssign} className="gap-1.5">
              <UserCheck className="h-4 w-4" />
              {assignPending ? "Assigning…" : "Assign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={bulkAssignOpen}
        onOpenChange={(o) => !o && setBulkAssignOpen(false)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Bulk Assign Unassigned</DialogTitle>
            <DialogDescription>
              Assign all unassigned AI questions that match your current filters to a specific teacher for verification.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <SelectFilter
              placeholder="Select a teacher…"
              value={bulkAssignTeacherId || null}
              onChange={(v) => setBulkAssignTeacherId(v ?? "")}
              items={teachers.map((t) => ({ value: t.id, label: t.name }))}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={bulkAssignPending} onClick={() => setBulkAssignOpen(false)}>
              Cancel
            </Button>
            <Button disabled={bulkAssignPending || !bulkAssignTeacherId} onClick={async () => {
              setBulkAssignPending(true);
              try {
                const res = await bulkAssignQuestionTeacher(filters, bulkAssignTeacherId);
                showResultToast(res, { successMessage: "Questions bulk assigned.", errorMessage: "Could not bulk assign." });
                if (res.success) {
                  setBulkAssignOpen(false);
                  setBulkAssignTeacherId("");
                  refetch();
                }
              } catch {
                showErrorToast();
              } finally {
                setBulkAssignPending(false);
              }
            }} className="gap-1.5">
              <UserCheck className="h-4 w-4" />
              {bulkAssignPending ? "Assigning…" : "Assign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete this question?"
        description={
          deleteTarget
            ? `"${deleteTarget.questionText.slice(0, 80)}${deleteTarget.questionText.length > 80 ? "…”" : ""}" will be permanently deleted.`
            : ""
        }
        confirmLabel="Delete"
        loading={deletePending}
        onConfirm={() => deleteTarget && onDelete(deleteTarget)}
      />
    </div>
  );
}

// ------------------------------------------------------------
//  Small select wrapper for filters
// ------------------------------------------------------------

function SelectFilter({
  placeholder,
  value,
  onChange,
  items,
  disabled,
}: {
  placeholder: string;
  value: string | null;
  onChange: (v: string | null) => void;
  items: { value: string; label: string }[];
  disabled?: boolean;
}) {
  return (
    <Select
      items={items}
      value={value}
      onValueChange={(v) => onChange(typeof v === "string" ? v : null)}
      disabled={disabled}
    >
      <SelectTrigger className="min-w-32" size="sm">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {items.map((it) => (
          <SelectItem key={it.value} value={it.value}>
            {it.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
