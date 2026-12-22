"use client";

// ============================================================
//  Taxonomy Manager (client) — Class → Subject → Chapter → Topic
// ============================================================

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import {
  GraduationCap,
  BookOpen,
  BookMarked,
  Tag,
  Plus,
  Pencil,
  Trash2,
  ChevronRight,
  RefreshCw,
  Search,
  Layers,
  type LucideIcon,
} from "lucide-react";
import {
  createClassLevel,
  updateClassLevel,
  deleteClassLevel,
  createSubject,
  updateSubject,
  deleteSubject,
  createChapter,
  updateChapter,
  deleteChapter,
  createTopic,
  updateTopic,
  deleteTopic,
} from "./actions";
import { getTaxonomyTree, type TaxonomyNode } from "../questions/actions";
import type { ActionState } from "@/lib/validations";
import {
  LoadingButton,
  ConfirmDialog,
  showResultToast,
  showErrorToast,
} from "@/components/shared";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "cn";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const MEDIUM_OPTIONS = [
  { value: "ENGLISH", label: "English" },
  { value: "GUJARATI", label: "Gujarati" },
  { value: "HINDI", label: "Hindi" },
];

type Entity = "class" | "subject" | "chapter" | "topic";

type DialogState =
  | { mode: "create"; entity: Entity; parentId?: string }
  | {
      mode: "edit";
      entity: Entity;
      id: string;
      name: string;
      code?: string | null;
      medium?: string;
      order?: number;
    }
  | null;

const PARENT_FIELD: Record<Entity, string | null> = {
  class: null,
  subject: "classLevelId",
  chapter: "subjectId",
  topic: "chapterId",
};

const ENTITY_LABELS: Record<Entity, string> = {
  class: "Class",
  subject: "Subject",
  chapter: "Chapter",
  topic: "Topic",
};

export function TaxonomyManager({ initialTree }: { initialTree: TaxonomyNode[] }) {
  const [tree, setTree] = useState<TaxonomyNode[]>(initialTree);
  const [selected, setSelected] = useState({ classId: "", subjectId: "", chapterId: "" });
  const [dialog, setDialog] = useState<DialogState>(null);

  const [deleteTarget, setDeleteTarget] = useState<{
    entity: Entity;
    id: string;
    name: string;
  } | null>(null);
  const [deletePending, startDeleteTransition] = useTransition();
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    try {
      setTree(await getTaxonomyTree());
    } finally {
      setRefreshing(false);
    }
  };

  const classes = tree;
  const selectedClass = useMemo(
    () => classes.find((c) => c.id === selected.classId),
    [classes, selected.classId]
  );
  const subjects = useMemo(() => selectedClass?.children ?? [], [selectedClass]);
  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === selected.subjectId),
    [subjects, selected.subjectId]
  );
  const chapters = useMemo(() => selectedSubject?.children ?? [], [selectedSubject]);
  const selectedChapter = useMemo(
    () => chapters.find((c) => c.id === selected.chapterId),
    [chapters, selected.chapterId]
  );
  const topics = useMemo(() => selectedChapter?.children ?? [], [selectedChapter]);

  async function handleDelete() {
    if (!deleteTarget) return;
    const { entity, id, name } = deleteTarget;
    const actions = {
      class: deleteClassLevel,
      subject: deleteSubject,
      chapter: deleteChapter,
      topic: deleteTopic,
    } as const;

    startDeleteTransition(async () => {
      try {
        const res = await actions[entity](id);
        showResultToast(res, { errorMessage: `Could not delete ${name}.` });
        if (res.success) {
          setSelected((s) => {
            const next = { ...s };
            if (entity === "class") next.classId = "";
            if (entity === "class" || entity === "subject") next.subjectId = "";
            if (entity !== "topic") next.chapterId = "";
            return next;
          });
          setDeleteTarget(null);
          await refresh();
        }
      } catch {
        showErrorToast();
        setDeleteTarget(null);
      }
    });
  }

  return (
    <div className="d-flex flex-column gap-3">
      {/* Hierarchy Breadcrumb & Refresh Toolbar */}
      <Card>
        <CardContent className="py-2 px-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="d-flex flex-wrap align-items-center gap-2 small">
            <span className="d-inline-flex align-items-center gap-1 fw-semibold text-body-secondary">
              <Layers size={15} className="text-primary" />
              Path:
            </span>
            <button
              type="button"
              onClick={() => setSelected({ classId: "", subjectId: "", chapterId: "" })}
              className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold"
            >
              All Classes ({classes.length})
            </button>
            {selectedClass && (
              <>
                <ChevronRight size={14} className="text-body-secondary" />
                <button
                  type="button"
                  onClick={() => setSelected((s) => ({ ...s, subjectId: "", chapterId: "" }))}
                  className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold"
                >
                  {selectedClass.name}
                </button>
              </>
            )}
            {selectedSubject && (
              <>
                <ChevronRight size={14} className="text-body-secondary" />
                <button
                  type="button"
                  onClick={() => setSelected((s) => ({ ...s, chapterId: "" }))}
                  className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold"
                >
                  {selectedSubject.name}
                </button>
              </>
            )}
            {selectedChapter && (
              <>
                <ChevronRight size={14} className="text-body-secondary" />
                <span className="fw-semibold text-body">{selectedChapter.name}</span>
              </>
            )}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => void refresh()}
            disabled={refreshing}
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
            Refresh
          </Button>
        </CardContent>
      </Card>

      {/* 4-Column Taxonomy Grid */}
      <div className="row g-3 g-lg-4">
        <div className="col-12 col-md-6 col-xl-3">
          <Column
            title="Classes"
            icon={GraduationCap}
            accentColor="#4f46e5"
            accentBg="rgba(79, 70, 229, 0.12)"
            items={classes}
            refreshing={refreshing}
            selectedId={selected.classId}
            onSelect={(id) => setSelected({ classId: id, subjectId: "", chapterId: "" })}
            onAdd={() => setDialog({ mode: "create", entity: "class" })}
            onEdit={(n) => setDialog({ mode: "edit", entity: "class", id: n.id, name: n.name })}
            onDelete={(n) => setDeleteTarget({ entity: "class", id: n.id, name: n.name })}
            emptyHint="Add Std 6 … Std 12 to start"
          />
        </div>

        <div className="col-12 col-md-6 col-xl-3">
          <Column
            title="Subjects"
            icon={BookOpen}
            accentColor="#10b981"
            accentBg="rgba(16, 185, 129, 0.12)"
            items={subjects}
            refreshing={refreshing}
            selectedId={selected.subjectId}
            onSelect={(id) => setSelected((s) => ({ ...s, subjectId: id, chapterId: "" }))}
            onAdd={() => setDialog({ mode: "create", entity: "subject", parentId: selected.classId })}
            addDisabled={!selected.classId}
            onEdit={(n) =>
              setDialog({
                mode: "edit",
                entity: "subject",
                id: n.id,
                name: n.name,
                code: n.code,
                medium: n.medium as string,
              })
            }
            onDelete={(n) => setDeleteTarget({ entity: "subject", id: n.id, name: n.name })}
            emptyHint={selected.classId ? "No subjects in this class" : "Select a class first"}
          />
        </div>

        <div className="col-12 col-md-6 col-xl-3">
          <Column
            title="Chapters"
            icon={BookMarked}
            accentColor="#d97706"
            accentBg="rgba(245, 158, 11, 0.14)"
            items={chapters}
            refreshing={refreshing}
            selectedId={selected.chapterId}
            onSelect={(id) => setSelected((s) => ({ ...s, chapterId: id }))}
            onAdd={() => setDialog({ mode: "create", entity: "chapter", parentId: selected.subjectId })}
            addDisabled={!selected.subjectId}
            onEdit={(n) =>
              setDialog({ mode: "edit", entity: "chapter", id: n.id, name: n.name, order: n.order })
            }
            onDelete={(n) => setDeleteTarget({ entity: "chapter", id: n.id, name: n.name })}
            emptyHint={selected.subjectId ? "No chapters in this subject" : "Select a subject first"}
          />
        </div>

        <div className="col-12 col-md-6 col-xl-3">
          <Column
            title="Topics"
            icon={Tag}
            accentColor="#0284c7"
            accentBg="rgba(14, 165, 233, 0.12)"
            items={topics}
            refreshing={refreshing}
            selectedId=""
            isLeaf
            onSelect={() => {}}
            onAdd={() => setDialog({ mode: "create", entity: "topic", parentId: selected.chapterId })}
            addDisabled={!selected.chapterId}
            onEdit={(n) =>
              setDialog({ mode: "edit", entity: "topic", id: n.id, name: n.name, order: n.order })
            }
            onDelete={(n) => setDeleteTarget({ entity: "topic", id: n.id, name: n.name })}
            emptyHint={selected.chapterId ? "No topics in this chapter" : "Select a chapter first"}
          />
        </div>
      </div>

      <TaxonomyDialog dialog={dialog} onClose={() => setDialog(null)} onDone={refresh} />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Delete ${ENTITY_LABELS[deleteTarget?.entity ?? "class"]}?`}
        description={
          deleteTarget
            ? `"${deleteTarget.name}" and all of its children will be permanently deleted. This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete"
        loading={deletePending}
        onConfirm={handleDelete}
      />
    </div>
  );
}

// ------------------------------------------------------------
//  Column (one taxonomy level)
// ------------------------------------------------------------

function Column({
  title,
  icon: Icon,
  accentColor,
  accentBg,
  items,
  selectedId,
  isLeaf,
  onSelect,
  onAdd,
  addDisabled,
  onEdit,
  onDelete,
  emptyHint,
  refreshing,
}: {
  title: string;
  icon: LucideIcon;
  accentColor: string;
  accentBg: string;
  items: TaxonomyNode[];
  selectedId: string;
  isLeaf?: boolean;
  onSelect: (id: string) => void;
  onAdd: () => void;
  addDisabled?: boolean;
  onEdit: (node: TaxonomyNode) => void;
  onDelete: (node: TaxonomyNode) => void;
  emptyHint: string;
  refreshing?: boolean;
}) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (n) =>
        n.name.toLowerCase().includes(q) ||
        (n.code && n.code.toLowerCase().includes(q))
    );
  }, [items, query]);

  return (
    <Card className="h-100 d-flex flex-column">
      <CardHeader className="d-flex flex-row align-items-center justify-content-between px-3 py-3 border-bottom">
        <div className="d-flex align-items-center gap-2">
          <div
            className="d-inline-flex align-items-center justify-content-center rounded-2 flex-shrink-0"
            style={{ width: 32, height: 32, backgroundColor: accentBg, color: accentColor }}
          >
            <Icon size={17} />
          </div>
          <div>
            <div className="d-flex align-items-center gap-2">
              <h3 className="h6 fw-bold mb-0 text-body">{title}</h3>
              <span className="badge rounded-pill bg-body-tertiary text-body-secondary fw-semibold">
                {items.length}
              </span>
            </div>
          </div>
        </div>

        <Button size="sm" variant="outline" onClick={onAdd} disabled={addDisabled}>
          <Plus size={14} />
          Add
        </Button>
      </CardHeader>

      {items.length > 4 && (
        <div className="px-3 pt-2 pb-1">
          <div className="input-group input-group-sm">
            <span className="input-group-text bg-body border-end-0 text-body-secondary">
              <Search size={14} />
            </span>
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Filter ${title.toLowerCase()}…`}
              className="form-control-sm border-start-0 ps-1"
            />
          </div>
        </div>
      )}

      <CardContent className="p-2 flex-grow-1 overflow-y-auto" style={{ minHeight: 280, maxHeight: 480 }}>
        {refreshing && items.length === 0 && (
          <div className="py-5 text-center small text-body-secondary">Loading…</div>
        )}

        {!refreshing && filtered.length === 0 && (
          <div className="py-5 px-3 text-center d-flex flex-column align-items-center gap-2 text-body-secondary">
            <div
              className="d-inline-flex align-items-center justify-content-center rounded-circle"
              style={{ width: 40, height: 40, backgroundColor: accentBg, color: accentColor }}
            >
              <Icon size={18} />
            </div>
            <p className="small mb-0">{query ? "No matching items" : emptyHint}</p>
          </div>
        )}

        <div className="d-flex flex-column gap-1">
          {filtered.map((n) => {
            const active = selectedId === n.id;
            return (
              <div
                key={n.id}
                className={cn(
                  "d-flex align-items-center gap-1 rounded-2 px-2 py-1 transition-all",
                  active
                    ? "bg-primary bg-opacity-10 border border-primary border-opacity-25"
                    : "border border-transparent hover-bg-tertiary"
                )}
              >
                <button
                  type="button"
                  onClick={() => onSelect(n.id)}
                  className={cn(
                    "btn btn-link btn-sm flex-grow-1 text-start text-decoration-none d-flex align-items-center justify-content-between gap-2 px-1 py-1 min-w-0",
                    active ? "text-primary fw-bold" : "text-body fw-medium"
                  )}
                >
                  <span className="text-truncate">{n.name}</span>
                  <span className="d-inline-flex align-items-center gap-1 flex-shrink-0">
                    {n.code && (
                      <span className="badge bg-body-tertiary text-body-secondary fw-normal">
                        {n.code}
                      </span>
                    )}
                    {n.medium && (
                      <span className="badge bg-body-tertiary text-body-secondary fw-semibold">
                        {n.medium === "GUJARATI" ? "GJ" : n.medium === "HINDI" ? "HI" : "EN"}
                      </span>
                    )}
                    {!isLeaf && active && <ChevronRight size={14} className="text-primary" />}
                  </span>
                </button>

                <div className="d-flex align-items-center gap-1 flex-shrink-0">
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    onClick={() => onEdit(n)}
                    aria-label={`Edit ${n.name}`}
                    title={`Edit ${n.name}`}
                    className="text-body-secondary"
                  >
                    <Pencil size={13} />
                  </Button>
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    onClick={() => onDelete(n)}
                    aria-label={`Delete ${n.name}`}
                    title={`Delete ${n.name}`}
                    className="text-danger"
                  >
                    <Trash2 size={13} />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

// ------------------------------------------------------------
//  Create/Edit dialog
// ------------------------------------------------------------

function TaxonomyDialog({
  dialog,
  onClose,
  onDone,
}: {
  dialog: DialogState;
  onClose: () => void;
  onDone: () => Promise<void>;
}) {
  const [state, formAction, pending] = useActionState<ActionState | null, FormData>(
    async (_prev, fd) => {
      if (!dialog) return { success: false, error: "No dialog" };

      if (dialog.mode === "create" && dialog.parentId) {
        const field = PARENT_FIELD[dialog.entity];
        if (field) fd.append(field, dialog.parentId);
      }

      if (dialog.mode === "create") {
        switch (dialog.entity) {
          case "class":
            return createClassLevel(null, fd);
          case "subject":
            return createSubject(null, fd);
          case "chapter":
            return createChapter(null, fd);
          case "topic":
            return createTopic(null, fd);
        }
      }

      const id = dialog.id;
      switch (dialog.entity) {
        case "class":
          return updateClassLevel(id, null, fd);
        case "subject":
          return updateSubject(id, null, fd);
        case "chapter":
          return updateChapter(id, null, fd);
        case "topic":
          return updateTopic(id, null, fd);
      }
    },
    null
  );

  useEffect(() => {
    if (!state) return;
    if (state.success) {
      void onDone();
      onClose();
    } else {
      showResultToast(state, { successMessage: "Saved." });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  if (!dialog) return null;

  const title = `${dialog.mode === "create" ? "Add" : "Edit"} ${ENTITY_LABELS[dialog.entity]}`;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {dialog.entity === "class"
              ? "Classes group subjects (Std 6 … Std 12)."
              : `A ${ENTITY_LABELS[dialog.entity].toLowerCase()} lives under the selected ${
                  dialog.entity === "subject"
                    ? "class"
                    : dialog.entity === "chapter"
                      ? "subject"
                      : "chapter"
                }.`}
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="d-flex flex-column gap-3">
          {dialog.mode === "edit" && dialog.entity === "subject" && (
            <div>
              <Label htmlFor="code">Code (optional)</Label>
              <Input id="code" name="code" defaultValue={dialog.code ?? ""} placeholder="e.g. MATH" />
            </div>
          )}

          <div>
            <Label htmlFor="tax-name">Name</Label>
            <Input
              id="tax-name"
              name="name"
              defaultValue={dialog.mode === "edit" ? dialog.name : ""}
              required
              autoFocus
              placeholder="e.g. Quadratic Equations"
            />
          </div>

          {dialog.entity === "subject" && (
            <div>
              <Label>Medium</Label>
              <Select
                name="medium"
                items={MEDIUM_OPTIONS}
                defaultValue={
                  dialog.mode === "edit" ? dialog.medium ?? "ENGLISH" : "ENGLISH"
                }
              >
                <SelectTrigger className="w-100">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MEDIUM_OPTIONS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {dialog.entity !== "class" && (
            <div>
              <Label htmlFor="order">Sort order</Label>
              <Input
                id="order"
                name="order"
                type="number"
                defaultValue={
                  dialog.mode === "edit" && dialog.order !== undefined ? dialog.order : 0
                }
              />
            </div>
          )}

          {state && !state.success && state.error && (
            <div className="alert alert-danger py-2 small mb-0">{state.error}</div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
              Cancel
            </Button>
            <LoadingButton type="submit" loading={pending} loadingText="Saving…">
              Save
            </LoadingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
