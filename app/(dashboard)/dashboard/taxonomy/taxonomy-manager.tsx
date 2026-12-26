"use client";

// ============================================================
//  Taxonomy Manager (client) — Drill-Down Listing Tables
//  Standards -> (double-click) -> Subjects -> Chapters -> Topics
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
  ArrowLeft,
  RefreshCw,
  Search,
  Layers,
  FolderOpen,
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
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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

const MEDIUM_OPTIONS = [
  { value: "ENGLISH", label: "English" },
  { value: "GUJARATI", label: "Gujarati" },
  { value: "HINDI", label: "Hindi" },
];

const MEDIUM_LABELS: Record<string, string> = {
  ENGLISH: "English",
  GUJARATI: "Gujarati",
  HINDI: "Hindi",
};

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
  class: "Standard",
  subject: "Subject",
  chapter: "Chapter",
  topic: "Topic",
};

const LEVEL_META: Record<
  Entity,
  {
    title: string;
    childLabel: string;
    icon: LucideIcon;
    accentColor: string;
    accentBg: string;
    emptyHint: string;
  }
> = {
  class: {
    title: "Standards (Classes)",
    childLabel: "Subjects",
    icon: GraduationCap,
    accentColor: "#4f46e5",
    accentBg: "rgba(79, 70, 229, 0.12)",
    emptyHint: "No standards added yet. Click “Add Standard” to begin.",
  },
  subject: {
    title: "Subjects",
    childLabel: "Chapters",
    icon: BookOpen,
    accentColor: "#10b981",
    accentBg: "rgba(16, 185, 129, 0.12)",
    emptyHint: "No subjects in this standard yet.",
  },
  chapter: {
    title: "Chapters",
    childLabel: "Topics",
    icon: BookMarked,
    accentColor: "#d97706",
    accentBg: "rgba(245, 158, 11, 0.14)",
    emptyHint: "No chapters in this subject yet.",
  },
  topic: {
    title: "Topics",
    childLabel: "",
    icon: Tag,
    accentColor: "#0284c7",
    accentBg: "rgba(14, 165, 233, 0.12)",
    emptyHint: "No topics in this chapter yet.",
  },
};

export function TaxonomyManager({ initialTree }: { initialTree: TaxonomyNode[] }) {
  const [tree, setTree] = useState<TaxonomyNode[]>(initialTree);
  const [selected, setSelected] = useState({ classId: "", subjectId: "", chapterId: "" });
  const [search, setSearch] = useState("");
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

  // Active level & items
  const activeEntity: Entity = selectedChapter
    ? "topic"
    : selectedSubject
      ? "chapter"
      : selectedClass
        ? "subject"
        : "class";

  const currentItems: TaxonomyNode[] = useMemo(() => {
    if (activeEntity === "topic") return topics;
    if (activeEntity === "chapter") return chapters;
    if (activeEntity === "subject") return subjects;
    return classes;
  }, [activeEntity, classes, subjects, chapters, topics]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return currentItems;
    return currentItems.filter(
      (n) =>
        n.name.toLowerCase().includes(q) ||
        (n.code && n.code.toLowerCase().includes(q))
    );
  }, [currentItems, search]);

  const meta = LEVEL_META[activeEntity];
  const LevelIcon = meta.icon;

  function goBack() {
    setSearch("");
    if (activeEntity === "topic") {
      setSelected((s) => ({ ...s, chapterId: "" }));
    } else if (activeEntity === "chapter") {
      setSelected((s) => ({ ...s, subjectId: "", chapterId: "" }));
    } else if (activeEntity === "subject") {
      setSelected({ classId: "", subjectId: "", chapterId: "" });
    }
  }

  function openNode(node: TaxonomyNode) {
    if (activeEntity === "topic") return;
    setSearch("");
    if (activeEntity === "class") {
      setSelected({ classId: node.id, subjectId: "", chapterId: "" });
    } else if (activeEntity === "subject") {
      setSelected((s) => ({ ...s, subjectId: node.id, chapterId: "" }));
    } else if (activeEntity === "chapter") {
      setSelected((s) => ({ ...s, chapterId: node.id }));
    }
  }

  function openCreateDialog() {
    if (activeEntity === "class") {
      setDialog({ mode: "create", entity: "class" });
    } else if (activeEntity === "subject" && selectedClass) {
      setDialog({ mode: "create", entity: "subject", parentId: selectedClass.id });
    } else if (activeEntity === "chapter" && selectedSubject) {
      setDialog({ mode: "create", entity: "chapter", parentId: selectedSubject.id });
    } else if (activeEntity === "topic" && selectedChapter) {
      setDialog({ mode: "create", entity: "topic", parentId: selectedChapter.id });
    }
  }

  function openEditDialog(n: TaxonomyNode) {
    if (activeEntity === "class") {
      setDialog({ mode: "edit", entity: "class", id: n.id, name: n.name });
    } else if (activeEntity === "subject") {
      setDialog({
        mode: "edit",
        entity: "subject",
        id: n.id,
        name: n.name,
        code: n.code,
        medium: n.medium as string,
      });
    } else {
      setDialog({
        mode: "edit",
        entity: activeEntity,
        id: n.id,
        name: n.name,
        order: n.order,
      });
    }
  }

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
      {/* Breadcrumb Navigation Bar */}
      <Card>
        <CardContent className="py-2 px-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="d-flex flex-wrap align-items-center gap-2 small">
            <span className="d-inline-flex align-items-center gap-1 fw-semibold text-body-secondary">
              <Layers size={15} className="text-primary" />
              Hierarchy:
            </span>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setSelected({ classId: "", subjectId: "", chapterId: "" });
              }}
              className={`btn btn-link btn-sm p-0 text-decoration-none ${
                activeEntity === "class" ? "fw-bold text-primary" : "fw-semibold text-body-secondary"
              }`}
            >
              All Standards ({classes.length})
            </button>
            {selectedClass && (
              <>
                <ChevronRight size={14} className="text-body-secondary" />
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setSelected((s) => ({ ...s, subjectId: "", chapterId: "" }));
                  }}
                  className={`btn btn-link btn-sm p-0 text-decoration-none ${
                    activeEntity === "subject" ? "fw-bold text-primary" : "fw-semibold text-body-secondary"
                  }`}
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
                  onClick={() => {
                    setSearch("");
                    setSelected((s) => ({ ...s, chapterId: "" }));
                  }}
                  className={`btn btn-link btn-sm p-0 text-decoration-none ${
                    activeEntity === "chapter" ? "fw-bold text-primary" : "fw-semibold text-body-secondary"
                  }`}
                >
                  {selectedSubject.name}
                </button>
              </>
            )}
            {selectedChapter && (
              <>
                <ChevronRight size={14} className="text-body-secondary" />
                <span className="fw-bold text-primary">{selectedChapter.name}</span>
              </>
            )}
          </div>

          <div className="d-flex align-items-center gap-2">
            {activeEntity !== "topic" && (
              <span className="d-none d-md-inline text-body-secondary" style={{ fontSize: 12 }}>
                Double-click any row to open {meta.childLabel.toLowerCase()}
              </span>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refresh()}
              disabled={refreshing}
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
              Refresh
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Listing Table Card */}
      <Card>
        <CardHeader className="px-4 py-3 border-bottom d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-3">
            {activeEntity !== "class" && (
              <Button variant="outline" size="sm" onClick={goBack}>
                <ArrowLeft size={15} />
                Back
              </Button>
            )}
            <div
              className="d-inline-flex align-items-center justify-content-center rounded-2 flex-shrink-0"
              style={{ width: 36, height: 36, backgroundColor: meta.accentBg, color: meta.accentColor }}
            >
              <LevelIcon size={18} />
            </div>
            <div>
              <div className="d-flex align-items-center gap-2">
                <h2 className="h6 fw-bold mb-0 text-body">{meta.title}</h2>
                <Badge variant="secondary">{filteredItems.length}</Badge>
              </div>
              <p className="small text-body-secondary mb-0">
                {activeEntity === "class"
                  ? "Select or double-click a standard to view its subjects"
                  : activeEntity === "subject"
                    ? `Subjects under ${selectedClass?.name}`
                    : activeEntity === "chapter"
                      ? `Chapters under ${selectedSubject?.name}`
                      : `Topics under ${selectedChapter?.name}`}
              </p>
            </div>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2">
            <div className="input-group input-group-sm" style={{ width: 240 }}>
              <span className="input-group-text bg-body border-end-0 text-body-secondary">
                <Search size={14} />
              </span>
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${meta.title.toLowerCase()}…`}
                className="form-control-sm border-start-0 ps-1"
              />
            </div>

            <Button size="sm" onClick={openCreateDialog}>
              <Plus size={15} />
              Add {ENTITY_LABELS[activeEntity]}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {refreshing && currentItems.length === 0 ? (
            <div className="py-5 text-center small text-body-secondary">Loading…</div>
          ) : filteredItems.length === 0 ? (
            <div className="py-5 px-3 text-center d-flex flex-column align-items-center gap-2 text-body-secondary">
              <div
                className="d-inline-flex align-items-center justify-content-center rounded-circle"
                style={{ width: 44, height: 44, backgroundColor: meta.accentBg, color: meta.accentColor }}
              >
                <LevelIcon size={20} />
              </div>
              <p className="small mb-1">
                {search ? "No matching records found." : meta.emptyHint}
              </p>
              {!search && (
                <Button size="sm" variant="outline" onClick={openCreateDialog}>
                  <Plus size={14} />
                  Add {ENTITY_LABELS[activeEntity]}
                </Button>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead style={{ width: 60 }}>#</TableHead>
                  <TableHead>{ENTITY_LABELS[activeEntity]} Name</TableHead>
                  {activeEntity === "subject" && <TableHead>Code</TableHead>}
                  {activeEntity === "subject" && <TableHead>Medium</TableHead>}
                  {(activeEntity === "chapter" || activeEntity === "topic") && (
                    <TableHead style={{ width: 100 }}>Order</TableHead>
                  )}
                  {activeEntity !== "topic" && (
                    <TableHead style={{ width: 140 }}>{meta.childLabel}</TableHead>
                  )}
                  <TableHead style={{ width: 120 }}>Questions</TableHead>
                  <TableHead className="text-end" style={{ width: 180 }}>
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredItems.map((node, index) => (
                  <TableRow
                    key={node.id}
                    onDoubleClick={() => openNode(node)}
                    className={activeEntity !== "topic" ? "cursor-pointer" : undefined}
                    title={
                      activeEntity !== "topic"
                        ? `Double-click to open ${meta.childLabel.toLowerCase()}`
                        : undefined
                    }
                  >
                    <TableCell className="text-body-secondary fw-semibold">
                      {index + 1}
                    </TableCell>
                    <TableCell>
                      <div className="d-flex align-items-center gap-2">
                        <LevelIcon size={16} style={{ color: meta.accentColor }} className="flex-shrink-0" />
                        <span className="fw-semibold text-body">{node.name}</span>
                      </div>
                    </TableCell>
                    {activeEntity === "subject" && (
                      <TableCell>
                        {node.code ? (
                          <Badge variant="secondary">{node.code}</Badge>
                        ) : (
                          <span className="text-body-secondary">—</span>
                        )}
                      </TableCell>
                    )}
                    {activeEntity === "subject" && (
                      <TableCell>
                        <Badge
                          variant="outline"
                          className="bg-primary-subtle text-primary-emphasis border-primary-subtle"
                        >
                          {MEDIUM_LABELS[String(node.medium ?? "ENGLISH")] ?? String(node.medium ?? "English")}
                        </Badge>
                      </TableCell>
                    )}
                    {(activeEntity === "chapter" || activeEntity === "topic") && (
                      <TableCell className="text-body-secondary">
                        {node.order ?? 0}
                      </TableCell>
                    )}
                    {activeEntity !== "topic" && (
                      <TableCell>
                        <Badge
                          variant="outline"
                          className="bg-info-subtle text-info-emphasis border-info-subtle"
                        >
                          {node.children?.length ?? 0} {meta.childLabel}
                        </Badge>
                      </TableCell>
                    )}
                    <TableCell>
                      <Badge variant="secondary">{node.questionCount ?? 0} Qs</Badge>
                    </TableCell>
                    <TableCell className="text-end" onClick={(e) => e.stopPropagation()}>
                      <div className="d-inline-flex align-items-center gap-1">
                        {activeEntity !== "topic" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openNode(node)}
                            title={`Open ${meta.childLabel}`}
                          >
                            <FolderOpen size={14} />
                            Open
                          </Button>
                        )}
                        <Button
                          size="icon-sm"
                          variant="outline"
                          style={{ width: 30, height: 30 }}
                          onClick={() => openEditDialog(node)}
                          aria-label={`Edit ${node.name}`}
                          title={`Edit ${node.name}`}
                          className="p-0"
                        >
                          <Pencil size={14} />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="outline"
                          style={{ width: 30, height: 30 }}
                          onClick={() =>
                            setDeleteTarget({
                              entity: activeEntity,
                              id: node.id,
                              name: node.name,
                            })
                          }
                          aria-label={`Delete ${node.name}`}
                          title={`Delete ${node.name}`}
                          className="text-danger border-danger-subtle p-0"
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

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
              ? "Standards group subjects (e.g. Std 6 … Std 12)."
              : `A ${ENTITY_LABELS[dialog.entity].toLowerCase()} belongs to the selected ${
                  dialog.entity === "subject"
                    ? "standard"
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
