"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import type { ColumnDef } from "@tanstack/react-table";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AdvancedCustomEditor } from "@/components/editor/advanced-custom-editor";
import { KaTeXRenderer } from "@/components/shared/katex-text";
import {
  DataTable,
  DataTableColumnHeader,
} from "@/components/ui/data-table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  ThumbsUp,
  ThumbsDown,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  UserCheck,
  Inbox,
  Edit3,
} from "lucide-react";
import { reviewQuestion, bulkReviewQuestions } from "./actions";
import { cn } from "@/lib/utils";
import type { ReviewQuestionRow } from "./page";

type McqOptions = { kind: "mcq"; choices: { label: string; text: string; isCorrect: boolean }[] };

const BLOOMS = ["REMEMBER", "UNDERSTAND", "APPLY", "ANALYZE", "EVALUATE", "CREATE"] as const;
const DIFFICULTIES = ["EASY", "MEDIUM", "HARD"] as const;

type EditingState = {
  questionText: string;
  answerKey: string;
  explanation: string;
  tags: string[];
  difficulty: (typeof DIFFICULTIES)[number];
  bloom: string;
  choices: { label: string; text: string; isCorrect: boolean }[];
};

function initEditing(row: ReviewQuestionRow): EditingState {
  const parsed = (row.options ?? null) as McqOptions | null;
  return {
    questionText: row.questionText,
    answerKey: row.answerKey ?? "",
    explanation: row.explanation ?? "",
    tags: row.tags,
    difficulty: (DIFFICULTIES as readonly string[]).includes(row.difficulty) ? (row.difficulty as EditingState["difficulty"]) : "MEDIUM",
    bloom: BLOOMS.includes(row.bloomLevel as (typeof BLOOMS)[number]) ? (row.bloomLevel as string) : "REMEMBER",
    choices: parsed && parsed.kind === "mcq" ? parsed.choices : [],
  };
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function ReviewQueueClient({
  pending,
  approved,
  teacherName,
  isTeacher,
}: {
  pending: ReviewQuestionRow[];
  approved: ReviewQuestionRow[];
  teacherName: string;
  isTeacher: boolean;
}) {
  const [queue, setQueue] = useState<ReviewQuestionRow[]>(pending);
  const [done, setDone] = useState<ReviewQuestionRow[]>(approved);
  const [working, setWorking] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, EditingState>>({});
  
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkWorking, setBulkWorking] = useState<"approve" | "reject" | null>(null);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => 
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAll = () => {
    if (selectedIds.length === queue.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(queue.map((q) => q.id));
    }
  };

  async function handleBulkAction(action: "approve" | "reject") {
    if (selectedIds.length === 0) return;
    setBulkWorking(action);
    const result = await bulkReviewQuestions({ ids: selectedIds, action });
    setBulkWorking(null);
    if (!result.success) {
      toast.error(result.error ?? "Could not bulk update questions.");
      return;
    }
    
    const processed = queue.filter((q) => selectedIds.includes(q.id));
    setQueue((q) => q.filter((x) => !selectedIds.includes(x.id)));
    
    if (action === "approve") {
      setDone((prev) => [...processed, ...prev]);
      toast.success(`${processed.length} questions approved and added to the bank.`);
    } else {
      toast.success(`${processed.length} questions rejected.`);
    }
    setSelectedIds([]);
  }

  function beginEdit(row: ReviewQuestionRow) {
    setDrafts((d) => ({ ...d, [row.id]: d[row.id] ?? initEditing(row) }));
    setEditingId(row.id);
  }

  function draft(id: string): EditingState | undefined {
    return drafts[id];
  }

  function patchDraft(row: ReviewQuestionRow, patch: Partial<EditingState>) {
    setDrafts((d) => {
      const base = d[row.id] ?? initEditing(row);
      return { ...d, [row.id]: { ...base, ...patch } };
    });
  }

  async function decide(row: ReviewQuestionRow, action: "approve" | "reject") {
    setWorking(row.id);
    const draftState = draft(row.id);
    const isMcq = row.questionType === "MCQ";
    const hasMarkedCorrect = draftState ? draftState.choices.some((c) => c.isCorrect) : undefined;

    if (action === "approve" && isMcq && draftState && !hasMarkedCorrect) {
      toast.error("Mark at least one correct option before approving.");
      setWorking(null);
      return;
    }

    const edits = draftState
      ? {
          questionText: draftState.questionText,
          answerKey: draftState.answerKey || undefined,
          explanation: draftState.explanation || undefined,
          tags: draftState.tags,
          difficulty: draftState.difficulty,
          bloom: draftState.bloom,
          ...(isMcq ? { options: draftState.choices } : {}),
        }
      : undefined;

    const result = await reviewQuestion({ id: row.id, action, edits });
    setWorking(null);
    if (!result.success) {
      toast.error(result.error ?? "Could not update the question.");
      return;
    }
    setQueue((q) => q.filter((x) => x.id !== row.id));
    setDrafts((d) => {
      const next = { ...d };
      delete next[row.id];
      return next;
    });
    setEditingId((e) => (e === row.id ? null : e));
    if (action === "approve") {
      setDone((prev) => [row, ...prev]);
      toast.success("Question approved and added to the bank.");
    } else {
      toast.success("Question marked as rejected.");
    }
  }

  const rowMeta = (row: ReviewQuestionRow) =>
    [row.className, row.subjectName, row.chapterName, row.topicName].filter(Boolean).join(" · ");

  const approvedColumns = useMemo<ColumnDef<ReviewQuestionRow>[]>(() => [
    {
      accessorKey: "code",
      header: ({ column }) => <DataTableColumnHeader column={column} title="ID" />,
      cell: ({ row }) => <span className="font-mono text-xs text-muted-foreground">#{row.original.code}</span>,
    },
    {
      accessorKey: "questionText",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Question" />,
      cell: ({ row }) => (
        <div className="max-w-md line-clamp-2">
          <KaTeXRenderer text={row.original.questionText} />
        </div>
      ),
    },
    {
      id: "scope",
      header: "Class / Subject",
      accessorFn: (row) => rowMeta(row),
      cell: ({ row }) => <span className="text-xs text-muted-foreground">{rowMeta(row.original)}</span>,
    },
    {
      accessorKey: "difficulty",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Difficulty" />,
      cell: ({ row }) => (
        <span className="inline-flex rounded-md px-2 py-0.5 text-xs font-medium bg-muted">
          {row.original.difficulty}
        </span>
      ),
    },
    {
      accessorKey: "bloomLevel",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Bloom" />,
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {row.original.bloomLevel ?? "REMEMBER"}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: () => (
        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-400">
          <CheckCircle2 className="h-3 w-3" />
          APPROVED
        </span>
      ),
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Approved Date" />,
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {formatDate(row.original.createdAt)}
        </span>
      ),
    },
  ], []);

  const PendingCard = ({ row }: { row: ReviewQuestionRow }) => {
    const isOpen = editingId === row.id;
    const d = draft(row.id);
    const isMcq = row.questionType === "MCQ";
    return (
      <Card className={cn("border-border/50", selectedIds.includes(row.id) && "border-primary/50 bg-primary/5")}>
        <CardContent className="space-y-3 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <Checkbox 
                checked={selectedIds.includes(row.id)} 
                onCheckedChange={() => toggleSelect(row.id)} 
              />
              <div className="text-xs text-muted-foreground">
                <span className="font-mono">#{row.code}</span> · {rowMeta(row)}
              </div>
            </div>
            <div className="flex items-center gap-1">
              {row.assignedTeacherName && (
                <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/30 px-2 py-1 text-[11px] text-muted-foreground">
                  <UserCheck className="h-3 w-3" />
                  Assigned to {row.assignedTeacherName}
                </span>
              )}
              <span className={cn("rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-300")}>
                PENDING
              </span>
            </div>
          </div>

          <p className="font-[Nunito] text-sm leading-relaxed">
            {isOpen && d ? d.questionText : row.questionText}
          </p>

          {!isOpen && !isMcq && row.answerKey && (
            <div className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-xs">
              <span className="font-semibold">Model answer: </span>
              {row.answerKey}
            </div>
          )}

          {!isOpen && isMcq && (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {(d ? d.choices : ((row.options ?? null) as McqOptions | null)?.choices ?? []).map((choice) => (
                <div
                  key={choice.label}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs",
                    choice.isCorrect ? "border-emerald-500/40 bg-emerald-500/10" : "border-border bg-muted/20"
                  )}
                >
                  <span className="font-bold">{choice.label}</span>
                  <span className="flex-1">{choice.text}</span>
                  {choice.isCorrect && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                </div>
              ))}
            </div>
          )}

          {!isOpen && row.tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {row.tags.map((t, i) => (
                <span key={i} className="rounded-md bg-muted/50 px-2 py-0.5 text-[11px] text-muted-foreground">
                  {t}
                </span>
              ))}
            </div>
          )}

          {isOpen && d && (
            <div className="space-y-3 rounded-lg border border-border/60 bg-muted/20 p-4">
              <div className="space-y-1.5">
                <Label>Question text</Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  <AdvancedCustomEditor
                    value={d.questionText}
                    onChange={(v) => patchDraft(row, { questionText: v })}
                    placeholder={"Type or build the question…\n• Σ → math with live preview\n• OCR → paste a photo/screenshot of text\n• ગુજરાતી → keyboard & transliteration"}
                  />
                  <div className="min-h-24 rounded-lg border border-border bg-card p-3 text-sm text-foreground">
                    {d.questionText ? (
                      <KaTeXRenderer text={d.questionText} />
                    ) : (
                      <span className="text-muted-foreground">Live preview…</span>
                    )}
                  </div>
                </div>
              </div>

              {isMcq && (
                <div className="space-y-2">
                  <Label>Options — click to mark correct</Label>
                  {d.choices.map((choice, ci) => (
                    <div key={ci} className="flex items-start gap-2">
                      <span className="mt-2.5 w-5 text-center text-xs font-bold text-muted-foreground">{choice.label}</span>
                      <div className="min-w-0 flex-1">
                        <AdvancedCustomEditor
                          compact
                          value={choice.text}
                          onChange={(v) =>
                            patchDraft(row, {
                              choices: d.choices.map((c, i) => (i === ci ? { ...c, text: v } : c)),
                            })
                          }
                          placeholder={`Option ${choice.label} — text, $...$ math, ગુજરાતી`}
                        />
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        className={cn(
                          "mt-1 h-8 w-8 shrink-0",
                          choice.isCorrect ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-400" : "text-muted-foreground"
                        )}
                        onClick={() =>
                          patchDraft(row, {
                            choices: d.choices.map((c, i) => ({ ...c, isCorrect: i === ci })),
                          })
                        }
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Difficulty</Label>
                  <Select value={d.difficulty} onValueChange={(v) => patchDraft(row, { difficulty: v as EditingState["difficulty"] })}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DIFFICULTIES.map((df) => (
                        <SelectItem key={df} value={df}>
                          {df[0] + df.slice(1).toLowerCase()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Bloom level</Label>
                  <Select value={d.bloom} onValueChange={(v) => { if (v) patchDraft(row, { bloom: v }); }}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BLOOMS.map((b) => (
                        <SelectItem key={b} value={b}>
                          {b}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>{isMcq ? "Answer key" : "Model answer"}</Label>
                <AdvancedCustomEditor
                  value={d.answerKey}
                  onChange={(v) => patchDraft(row, { answerKey: v })}
                  placeholder="Answer key — $...$ math, ગુજરાતી, or typed text"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Solution / explanation</Label>
                <AdvancedCustomEditor
                  value={d.explanation}
                  onChange={(v) => patchDraft(row, { explanation: v })}
                  placeholder={"Explain the solution…\n• Σ → math with live preview\n• OCR → paste a photo/screenshot of text\n• ગુજરાતી → keyboard & transliteration"}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Tags (comma separated)</Label>
                <Input
                  value={d.tags.join(", ")}
                  onChange={(e) =>
                    patchDraft(row, {
                      tags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 8),
                    })
                  }
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3">
            <div className="text-[11px] text-muted-foreground">
              Generated {formatDate(row.createdAt)} · {row.difficulty} · Bloom {row.bloomLevel ?? "REMEMBER"}
            </div>
            <div className="flex items-center gap-2">
              {!isOpen && (
                <Button type="button" variant="outline" size="sm" className="gap-1.5 font-[Nunito] text-xs" onClick={() => beginEdit(row)}>
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit before approving
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="gap-1.5 font-[Nunito] text-xs text-red-400"
                onClick={() => void decide(row, "reject")}
                disabled={working === row.id}
              >
                {working === row.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ThumbsDown className="h-3.5 w-3.5" />}
                Reject
              </Button>
              <Button
                type="button"
                size="sm"
                className="gap-1.5 bg-secondary font-[Nunito] text-xs font-semibold text-primary hover:bg-secondary/90"
                onClick={() => void decide(row, "approve")}
                disabled={working === row.id}
              >
                {working === row.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ThumbsUp className="h-3.5 w-3.5" />}
                Approve
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[Rasa] text-3xl font-bold tracking-tight">Review Questions</h1>
        <p className="font-[Nunito] mt-1 text-sm text-muted-foreground">
          {isTeacher
            ? `Hi ${teacherName} — approve or reject AI-generated questions before they enter the bank.`
            : "Review AI-generated questions in your school."}
        </p>
      </div>

      <Tabs defaultValue="pending">
        <TabsList variant="line" className="w-full justify-start">
          <TabsTrigger value="pending">
            Pending
            {queue.length > 0 && <span className="ml-2 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">{queue.length}</span>}
          </TabsTrigger>
          <TabsTrigger value="approved">
            Approved
            {done.length > 0 && <span className="ml-2 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">{done.length}</span>}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="space-y-4">
          {queue.length > 0 && (
            <div className="flex items-center justify-between rounded-lg border border-border bg-card p-3">
              <div className="flex items-center gap-3 ml-2">
                <Checkbox 
                  checked={queue.length > 0 && selectedIds.length === queue.length}
                  onCheckedChange={selectAll}
                />
                <span className="text-sm font-medium text-foreground">
                  {selectedIds.length > 0 ? `${selectedIds.length} selected` : "Select All"}
                </span>
              </div>
              
              {selectedIds.length > 0 && (
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-1.5 text-red-400"
                    onClick={() => handleBulkAction("reject")}
                    disabled={bulkWorking !== null}
                  >
                    {bulkWorking === "reject" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ThumbsDown className="h-3.5 w-3.5" />}
                    Bulk Reject
                  </Button>
                  <Button
                    size="sm"
                    className="gap-1.5 bg-secondary font-semibold text-primary hover:bg-secondary/90"
                    onClick={() => handleBulkAction("approve")}
                    disabled={bulkWorking !== null}
                  >
                    {bulkWorking === "approve" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ThumbsUp className="h-3.5 w-3.5" />}
                    Bulk Approve
                  </Button>
                </div>
              )}
            </div>
          )}

          {queue.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 px-6 py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <Inbox className="h-6 w-6 text-secondary" />
              </div>
              <p className="font-[Rasa] mt-3 text-base font-semibold">Queue is clear</p>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                New AI-generated questions assigned to you (or unassigned in your school) will appear here for approval.
              </p>
            </div>
          ) : (
            queue.map((row) => <PendingCard key={row.id} row={row} />)
          )}
        </TabsContent>

        <TabsContent value="approved" className="space-y-4">
          <DataTable
            columns={approvedColumns}
            data={done}
            searchKey="questionText"
            searchPlaceholder="Search approved questions…"
            pageSizeOptions={[10, 25, 50]}
            initialPageSize={10}
            exportFilename="approved_questions.csv"
            emptyMessage={
              <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
                <ShieldCheck className="h-8 w-8 text-emerald-400 mb-2" />
                <span className="font-semibold text-foreground">Nothing approved yet</span>
                <p className="mt-1 text-xs text-muted-foreground">
                  Questions you approve will be listed here.
                </p>
              </div>
            }
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}