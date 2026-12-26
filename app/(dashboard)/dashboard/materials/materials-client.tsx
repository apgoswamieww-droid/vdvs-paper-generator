"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  BookOpen,
  Upload,
  Sparkles,
  Trash2,
  Eye,
  Search,
  Layers,
  FileText,
  CheckCircle2,
  Loader2,
  Save,
  Check,
  AlertCircle,
} from "lucide-react";
import type { TaxonomyNode } from "../questions/actions";
import { saveMaterialQuestions } from "./actions";
import { KaTeXRenderer } from "@/components/shared/katex-text";
import { ConfirmDialog } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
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

export type StudyMaterialDTO = {
  id: string;
  title: string;
  medium: "ENGLISH" | "GUJARATI" | "HINDI";
  fileName: string;
  mimeType: string;
  fileSize: number;
  status: "PROCESSING" | "READY" | "FAILED";
  errorMessage: string | null;
  chunkCount: number;
  totalPages: number;
  createdAt: string;
  classLevel: { id: string; name: string };
  subject: { id: string; name: string; code: string | null };
  chapter: { id: string; name: string } | null;
  uploadedBy: { id: string; name: string | null } | null;
};

type ChunkItem = {
  id: string;
  chunkIndex: number;
  pageNumber: number | null;
  heading: string | null;
  content: string;
  tokenEstimate: number;
  keywords: string[];
};

type NormalizedChoice = { label: string; text: string; isCorrect: boolean };

type GeneratedQuestion = {
  questionText: string;
  options?: { kind?: string; choices?: NormalizedChoice[] } | NormalizedChoice[] | null;
  answerKey?: string;
  explanation?: string;
  tags: string[];
  difficulty: "EASY" | "MEDIUM" | "HARD";
  bloom: "REMEMBER" | "UNDERSTAND" | "APPLY" | "ANALYZE" | "EVALUATE" | "CREATE";
};

function getChoices(q: GeneratedQuestion): NormalizedChoice[] {
  if (!q.options) return [];
  return Array.isArray(q.options) ? q.options : q.options.choices ?? [];
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function MaterialsClient({
  initialMaterials,
  tree,
  isAdmin,
}: {
  initialMaterials: StudyMaterialDTO[];
  tree: TaxonomyNode[];
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [materials, setMaterials] = useState<StudyMaterialDTO[]>(initialMaterials);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterClassId, setFilterClassId] = useState("ALL");
  const [filterSubjectId, setFilterSubjectId] = useState("ALL");

  // Upload dialog state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadClassId, setUploadClassId] = useState("");
  const [uploadSubjectId, setUploadSubjectId] = useState("");
  const [uploadChapterId, setUploadChapterId] = useState("");
  const [uploadMedium, setUploadMedium] = useState<"ENGLISH" | "GUJARATI" | "HINDI">("ENGLISH");
  const [uploadPageFrom, setUploadPageFrom] = useState("");
  const [uploadPageTo, setUploadPageTo] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Chunks inspector dialog
  const [chunksOpen, setChunksOpen] = useState(false);
  const [chunksLoading, setChunksLoading] = useState(false);
  const [inspectedTitle, setInspectedTitle] = useState("");
  const [inspectedChunks, setInspectedChunks] = useState<ChunkItem[]>([]);

  // RAG Generate dialog
  const [ragTarget, setRagTarget] = useState<StudyMaterialDTO | null>(null);
  const [topicQuery, setTopicQuery] = useState("");
  const [pageFrom, setPageFrom] = useState("");
  const [pageTo, setPageTo] = useState("");
  const [questionType, setQuestionType] = useState<"MCQ" | "SHORT_ANSWER" | "LONG_ANSWER" | "TRUE_FALSE">("MCQ");
  const [difficulty, setDifficulty] = useState<"MIXED" | "EASY" | "MEDIUM" | "HARD">("MIXED");
  const [ragMedium, setRagMedium] = useState<"ENGLISH" | "GUJARATI">("ENGLISH");
  const [quantity, setQuantity] = useState("5");
  const [generating, setGenerating] = useState(false);
  const [generatedQuestions, setGeneratedQuestions] = useState<GeneratedQuestion[]>([]);
  const [retrievedChunks, setRetrievedChunks] = useState<
    { id: string; chunkIndex: number; pageNumber: number | null; heading: string | null; preview: string }[]
  >([]);
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());
  const [savingQuestions, setSavingQuestions] = useState(false);
  const [autoApprove, setAutoApprove] = useState(isAdmin);

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = useState<StudyMaterialDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filterSubjects = useMemo(() => {
    if (filterClassId === "ALL") return [];
    return tree.find((c) => c.id === filterClassId)?.children ?? [];
  }, [tree, filterClassId]);

  const uploadSubjects = useMemo(
    () => tree.find((c) => c.id === uploadClassId)?.children ?? [],
    [tree, uploadClassId]
  );

  const uploadChapters = useMemo(
    () => uploadSubjects.find((s) => s.id === uploadSubjectId)?.children ?? [],
    [uploadSubjects, uploadSubjectId]
  );

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return materials.filter((m) => {
      if (filterClassId !== "ALL" && m.classLevel.id !== filterClassId) return false;
      if (filterSubjectId !== "ALL" && m.subject.id !== filterSubjectId) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.fileName.toLowerCase().includes(q) ||
        m.subject.name.toLowerCase().includes(q) ||
        m.classLevel.name.toLowerCase().includes(q)
      );
    });
  }, [materials, filterClassId, filterSubjectId, searchQuery]);

  const totalChunks = useMemo(
    () => materials.reduce((acc, m) => acc + m.chunkCount, 0),
    [materials]
  );
  const readyCount = useMemo(
    () => materials.filter((m) => m.status === "READY").length,
    [materials]
  );

  async function refreshList() {
    const res = await fetch("/api/materials", { cache: "no-store" });
    const data = await res.json();
    if (data.ok && Array.isArray(data.materials)) {
      setMaterials(data.materials);
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadFile || !uploadClassId || !uploadSubjectId || !uploadTitle.trim()) {
      toast.error("Please fill all required fields and attach a file.");
      return;
    }
    if (uploadFile.size > 300 * 1024 * 1024) {
      toast.error("File size exceeds 300 MB limit. Please upload a smaller file.");
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("title", uploadTitle.trim());
      fd.append("classLevelId", uploadClassId);
      fd.append("subjectId", uploadSubjectId);
      if (uploadChapterId) fd.append("chapterId", uploadChapterId);
      if (uploadPageFrom) fd.append("pageFrom", uploadPageFrom);
      if (uploadPageTo) fd.append("pageTo", uploadPageTo);
      fd.append("medium", uploadMedium);
      fd.append("file", uploadFile);

      const res = await fetch("/api/materials/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "Failed to upload and chunk material.");
        await refreshList();
        return;
      }

      toast.success(
        `Uploaded & chunked into ${data.material?.chunkCount ?? 0} RAG chunks!`
      );
      setUploadOpen(false);
      setUploadTitle("");
      setUploadFile(null);
      setUploadChapterId("");
      setUploadPageFrom("");
      setUploadPageTo("");
      await refreshList();
      router.refresh();
    } catch {
      toast.error("Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  async function openChunksInspector(m: StudyMaterialDTO) {
    setInspectedTitle(m.title);
    setInspectedChunks([]);
    setChunksOpen(true);
    setChunksLoading(true);
    try {
      const res = await fetch(`/api/materials/${m.id}`, { cache: "no-store" });
      const data = await res.json();
      if (data.ok && data.material?.chunks) {
        setInspectedChunks(data.material.chunks);
      } else {
        toast.error(data.error ?? "Could not load chunks.");
      }
    } catch {
      toast.error("Could not load chunks.");
    } finally {
      setChunksLoading(false);
    }
  }

  function openRagModal(m: StudyMaterialDTO) {
    setRagTarget(m);
    setTopicQuery(m.chapter?.name ?? "");
    setPageFrom("");
    setPageTo("");
    setRagMedium(m.medium === "GUJARATI" ? "GUJARATI" : "ENGLISH");
    setGeneratedQuestions([]);
    setRetrievedChunks([]);
    setSelectedIndices(new Set());
  }

  async function handleGenerateRag(e: React.FormEvent) {
    e.preventDefault();
    if (!ragTarget) return;

    setGenerating(true);
    setGeneratedQuestions([]);
    setRetrievedChunks([]);
    try {
      const res = await fetch("/api/ai/generate-from-material", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          materialId: ragTarget.id,
          topicQuery,
          pageFrom: pageFrom ? Number(pageFrom) : null,
          pageTo: pageTo ? Number(pageTo) : null,
          questionType,
          difficulty,
          medium: ragMedium,
          quantity: Number(quantity) || 5,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "RAG generation failed.");
        return;
      }
      const list = (data.questions ?? []) as GeneratedQuestion[];
      setGeneratedQuestions(list);
      setRetrievedChunks(data.retrievedChunks ?? []);
      setSelectedIndices(new Set(list.map((_, i) => i)));
      toast.success(`Generated ${list.length} questions from textbook chunks!`);
    } catch {
      toast.error("Could not generate questions.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveGenerated() {
    if (!ragTarget || selectedIndices.size === 0) return;
    const chosen = generatedQuestions
      .filter((_, i) => selectedIndices.has(i))
      .map((q) => ({
        ...q,
        options: getChoices(q),
      }));
    setSavingQuestions(true);
    try {
      const res = await saveMaterialQuestions({
        subjectId: ragTarget.subject.id,
        chapterId: ragTarget.chapter?.id ?? null,
        medium: ragMedium,
        questionType,
        autoApprove: isAdmin && autoApprove,
        questions: chosen,
      });
      if (!res.success) {
        toast.error(res.error ?? "Could not save questions.");
        return;
      }
      toast.success(`Saved ${res.created ?? chosen.length} questions to Question Bank!`);
      setRagTarget(null);
      router.refresh();
    } catch {
      toast.error("Failed to save questions.");
    } finally {
      setSavingQuestions(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/materials/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "Could not delete material.");
        return;
      }
      toast.success("Material deleted.");
      setMaterials((prev) => prev.filter((m) => m.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch {
      toast.error("Could not delete material.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="d-flex flex-column gap-4">
      {/* Header Card */}
      <div className="card p-4">
        <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-3">
            <div
              className="saas-icon-box"
              style={{ backgroundColor: "rgba(79, 70, 229, 0.12)", color: "#4f46e5" }}
            >
              <BookOpen size={22} />
            </div>
            <div>
              <h1 className="h4 fw-bold mb-1 text-body">
                Textbooks &amp; Study Materials (RAG)
              </h1>
              <p className="small text-body-secondary mb-0">
                Upload standard-wise textbooks (PDF, DOCX, TXT), auto-chunk them, and generate grounded exam questions.
              </p>
            </div>
          </div>
          <Button onClick={() => setUploadOpen(true)}>
            <Upload size={16} />
            Upload Textbook
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="row g-3 g-lg-4">
        <div className="col-12 col-md-4">
          <Card className="saas-stat-card h-100">
            <CardContent className="p-4">
              <div className="d-flex align-items-start justify-content-between gap-3">
                <div>
                  <p className="small fw-semibold text-body-secondary mb-1">
                    Uploaded Textbooks
                  </p>
                  <h2 className="display-6 fw-bold mb-1 text-body">{materials.length}</h2>
                  <span className="small text-body-secondary">Across school standards</span>
                </div>
                <div
                  className="saas-icon-box"
                  style={{ backgroundColor: "rgba(79, 70, 229, 0.12)", color: "#4f46e5" }}
                >
                  <FileText size={22} />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="col-12 col-md-4">
          <Card className="saas-stat-card h-100">
            <CardContent className="p-4">
              <div className="d-flex align-items-start justify-content-between gap-3">
                <div>
                  <p className="small fw-semibold text-body-secondary mb-1">
                    Ready for RAG
                  </p>
                  <h2 className="display-6 fw-bold mb-1 text-success">{readyCount}</h2>
                  <span className="small text-body-secondary">Indexed &amp; searchable</span>
                </div>
                <div
                  className="saas-icon-box"
                  style={{ backgroundColor: "rgba(16, 185, 129, 0.12)", color: "#10b981" }}
                >
                  <CheckCircle2 size={22} />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="col-12 col-md-4">
          <Card className="saas-stat-card h-100">
            <CardContent className="p-4">
              <div className="d-flex align-items-start justify-content-between gap-3">
                <div>
                  <p className="small fw-semibold text-body-secondary mb-1">
                    Total Knowledge Chunks
                  </p>
                  <h2 className="display-6 fw-bold mb-1 text-body">{totalChunks}</h2>
                  <span className="small text-body-secondary">Semantic excerpts stored</span>
                </div>
                <div
                  className="saas-icon-box"
                  style={{ backgroundColor: "rgba(14, 165, 233, 0.12)", color: "#0284c7" }}
                >
                  <Layers size={22} />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Filters Toolbar */}
      <Card>
        <CardContent className="p-3">
          <div className="row g-2 align-items-center">
            <div className="col-12 col-md-4">
              <div className="input-group input-group-sm">
                <span className="input-group-text bg-body border-end-0 text-body-secondary">
                  <Search size={14} />
                </span>
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search textbook, subject, file…"
                  className="form-control-sm border-start-0 ps-1"
                />
              </div>
            </div>
            <div className="col-6 col-md-4">
              <Select
                value={filterClassId}
                onValueChange={(v) => {
                  setFilterClassId(v || "ALL");
                  setFilterSubjectId("ALL");
                }}
              >
                <SelectTrigger size="sm">
                  <SelectValue placeholder="All Standards" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Standards</SelectItem>
                  {tree.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="col-6 col-md-4">
              <Select
                value={filterSubjectId}
                onValueChange={(v) => setFilterSubjectId(v || "ALL")}
                disabled={filterClassId === "ALL"}
              >
                <SelectTrigger size="sm">
                  <SelectValue placeholder="All Subjects" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Subjects</SelectItem>
                  {filterSubjects.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Materials Grid */}
      {filteredMaterials.length === 0 ? (
        <Card>
          <CardContent className="p-5 text-center d-flex flex-column align-items-center gap-2 text-body-secondary">
            <BookOpen size={36} className="opacity-50" />
            <h3 className="h6 fw-bold text-body mb-0">No textbooks uploaded yet</h3>
            <p className="small mb-2">
              Upload a Standard-wise PDF, DOCX, or TXT material to chunk it and generate RAG questions.
            </p>
            <Button size="sm" onClick={() => setUploadOpen(true)}>
              <Upload size={14} />
              Upload First Textbook
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="row g-3 g-lg-4">
          {filteredMaterials.map((m) => (
            <div key={m.id} className="col-12 col-md-6 col-xl-4">
              <Card className="h-100 d-flex flex-column">
                <CardContent className="p-4 d-flex flex-column gap-3 h-100">
                  <div className="d-flex align-items-start justify-content-between gap-2">
                    <div className="min-w-0">
                      <div className="d-flex flex-wrap align-items-center gap-1 mb-1">
                        <Badge variant="outline">{m.classLevel.name}</Badge>
                        <Badge variant="secondary">{m.subject.name}</Badge>
                        <Badge variant="ghost">{m.medium}</Badge>
                      </div>
                      <h3 className="h6 fw-bold text-body mb-1 text-truncate" title={m.title}>
                        {m.title}
                      </h3>
                      <p className="small text-body-secondary mb-0 text-truncate">
                        {m.chapter ? `${m.chapter.name} · ` : ""}
                        {m.fileName} ({formatBytes(m.fileSize)})
                      </p>
                    </div>
                    <Badge
                      variant={
                        m.status === "READY"
                          ? "default"
                          : m.status === "FAILED"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      {m.status}
                    </Badge>
                  </div>

                  {m.status === "FAILED" && m.errorMessage && (
                    <div className="alert alert-danger py-2 px-3 small mb-0 d-flex align-items-start gap-2">
                      <AlertCircle size={14} className="mt-1 flex-shrink-0" />
                      <span>{m.errorMessage}</span>
                    </div>
                  )}

                  <div className="d-flex align-items-center gap-3 small text-body-secondary bg-body-tertiary rounded-2 px-3 py-2">
                    <span>
                      <strong className="text-body">{m.totalPages}</strong> pages
                    </span>
                    <span>&middot;</span>
                    <span>
                      <strong className="text-body">{m.chunkCount}</strong> chunks
                    </span>
                  </div>

                  <div className="mt-auto d-flex flex-wrap align-items-center gap-2 pt-2 border-top">
                    <Button
                      size="sm"
                      disabled={m.status !== "READY"}
                      onClick={() => openRagModal(m)}
                      className="flex-grow-1"
                    >
                      <Sparkles size={14} />
                      Generate Questions
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={m.chunkCount === 0}
                      onClick={() => void openChunksInspector(m)}
                      title="Inspect chunks"
                    >
                      <Eye size={14} />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-danger"
                      onClick={() => setDeleteTarget(m)}
                      title="Delete material"
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          ))}
        </div>
      )}

      {/* Upload Dialog */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload Textbook / Study Material</DialogTitle>
            <DialogDescription>
              Supported formats: PDF (text-based), DOCX, TXT, MD up to 300 MB. Text will be automatically extracted and chunked for RAG.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleUpload} className="d-flex flex-column gap-3">
            <div>
              <Label htmlFor="mat-title">Material Title *</Label>
              <Input
                id="mat-title"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="e.g. Std 10 Science — Chapter 10 Light"
                required
              />
            </div>

            <div className="row g-2">
              <div className="col-6">
                <Label>Standard (Class) *</Label>
                <Select
                  value={uploadClassId || null}
                  onValueChange={(v) => {
                    setUploadClassId(v || "");
                    setUploadSubjectId("");
                    setUploadChapterId("");
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select standard" />
                  </SelectTrigger>
                  <SelectContent>
                    {tree.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-6">
                <Label>Subject *</Label>
                <Select
                  value={uploadSubjectId || null}
                  onValueChange={(v) => {
                    setUploadSubjectId(v || "");
                    setUploadChapterId("");
                  }}
                  disabled={!uploadClassId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select subject" />
                  </SelectTrigger>
                  <SelectContent>
                    {uploadSubjects.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="row g-2">
              <div className="col-6">
                <Label>Chapter (optional)</Label>
                <Select
                  value={uploadChapterId || null}
                  onValueChange={(v) => setUploadChapterId(v || "")}
                  disabled={!uploadSubjectId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Whole textbook" />
                  </SelectTrigger>
                  <SelectContent>
                    {uploadChapters.map((ch) => (
                      <SelectItem key={ch.id} value={ch.id}>
                        {ch.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-6">
                <Label>Medium *</Label>
                <Select
                  value={uploadMedium}
                  onValueChange={(v) =>
                    setUploadMedium((v as "ENGLISH" | "GUJARATI" | "HINDI") || "ENGLISH")
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ENGLISH">English</SelectItem>
                    <SelectItem value="GUJARATI">Gujarati</SelectItem>
                    <SelectItem value="HINDI">Hindi</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="mat-file">Textbook File (PDF / DOCX / TXT) *</Label>
              <Input
                id="mat-file"
                type="file"
                accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                required
              />
            </div>

            <div className="row g-2">
              <div className="col-6">
                <Label htmlFor="mat-pfrom">Page From (optional)</Label>
                <Input
                  id="mat-pfrom"
                  type="number"
                  min={1}
                  value={uploadPageFrom}
                  onChange={(e) => setUploadPageFrom(e.target.value)}
                  placeholder="1"
                />
              </div>
              <div className="col-6">
                <Label htmlFor="mat-pto">Page To (optional)</Label>
                <Input
                  id="mat-pto"
                  type="number"
                  min={1}
                  value={uploadPageTo}
                  onChange={(e) => setUploadPageTo(e.target.value)}
                  placeholder="All pages"
                />
              </div>
              <p className="text-body-secondary mb-0" style={{ fontSize: 11 }}>
                For large scanned textbooks (e.g. 200+ pages), specify a chapter page range (up to ~50 scanned pages per upload) for best OCR accuracy.
              </p>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setUploadOpen(false)}
                disabled={uploading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={uploading}>
                {uploading ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    Extracting &amp; Chunking…
                  </>
                ) : (
                  <>
                    <Upload size={15} />
                    Upload &amp; Process
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Chunks Inspector Dialog */}
      <Dialog open={chunksOpen} onOpenChange={setChunksOpen}>
        <DialogContent className="modal-lg">
          <DialogHeader>
            <DialogTitle>Indexed Chunks — {inspectedTitle}</DialogTitle>
            <DialogDescription>
              Preview the extracted textbook segments used for RAG retrieval.
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-y-auto d-flex flex-column gap-2" style={{ maxHeight: 420 }}>
            {chunksLoading ? (
              <div className="py-5 text-center small text-body-secondary">
                <Loader2 size={20} className="animate-spin mb-2" />
                <div>Loading chunks…</div>
              </div>
            ) : (
              inspectedChunks.map((c) => (
                <div key={c.id} className="border rounded-3 p-3 bg-body-tertiary">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
                    <span className="badge bg-primary-subtle text-primary-emphasis">
                      Chunk #{c.chunkIndex + 1}
                      {c.pageNumber ? ` · Page ${c.pageNumber}` : ""}
                    </span>
                    {c.heading && (
                      <span className="small fw-semibold text-body">{c.heading}</span>
                    )}
                  </div>
                  <p className="small text-body mb-0" style={{ whiteSpace: "pre-wrap" }}>
                    {c.content}
                  </p>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* RAG Question Generator Modal */}
      <Dialog open={!!ragTarget} onOpenChange={(o) => !o && setRagTarget(null)}>
        <DialogContent className="modal-xl">
          <DialogHeader>
            <DialogTitle className="d-flex align-items-center gap-2">
              <Sparkles size={18} className="text-primary" />
              Generate Questions from Textbook (RAG)
            </DialogTitle>
            <DialogDescription>
              {ragTarget
                ? `${ragTarget.title} · ${ragTarget.classLevel.name} · ${ragTarget.subject.name}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleGenerateRag} className="row g-2 align-items-end border-bottom pb-3">
            <div className="col-12 col-md-4">
              <Label htmlFor="rag-topic">Topic Keyword (optional)</Label>
              <Input
                id="rag-topic"
                value={topicQuery}
                onChange={(e) => setTopicQuery(e.target.value)}
                placeholder="e.g. KompoZer, HTML, CSS, પ્રકરણ ૧"
              />
            </div>
            <div className="col-6 col-md-2">
              <Label htmlFor="rag-pfrom">Page From</Label>
              <Input
                id="rag-pfrom"
                type="number"
                min={1}
                value={pageFrom}
                onChange={(e) => setPageFrom(e.target.value)}
                placeholder="1"
              />
            </div>
            <div className="col-6 col-md-2">
              <Label htmlFor="rag-pto">Page To</Label>
              <Input
                id="rag-pto"
                type="number"
                min={1}
                value={pageTo}
                onChange={(e) => setPageTo(e.target.value)}
                placeholder="All"
              />
            </div>
            <div className="col-4 col-md-2">
              <Label>Type</Label>
              <Select
                value={questionType}
                onValueChange={(v) =>
                  setQuestionType((v as typeof questionType) || "MCQ")
                }
              >
                <SelectTrigger size="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MCQ">MCQ</SelectItem>
                  <SelectItem value="SHORT_ANSWER">Short Answer</SelectItem>
                  <SelectItem value="LONG_ANSWER">Long Answer</SelectItem>
                  <SelectItem value="TRUE_FALSE">True / False</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="col-4 col-md-1">
              <Label>Level</Label>
              <Select
                value={difficulty}
                onValueChange={(v) =>
                  setDifficulty((v as typeof difficulty) || "MIXED")
                }
              >
                <SelectTrigger size="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MIXED">Mixed</SelectItem>
                  <SelectItem value="EASY">Easy</SelectItem>
                  <SelectItem value="MEDIUM">Medium</SelectItem>
                  <SelectItem value="HARD">Hard</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="col-4 col-md-1">
              <Label htmlFor="rag-qty">Qty</Label>
              <Input
                id="rag-qty"
                type="number"
                min={1}
                max={15}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
            <div className="col-12 d-flex flex-wrap align-items-center justify-content-between gap-2 pt-2">
              <span className="text-body-secondary" style={{ fontSize: 11 }}>
                Tip: Use short topic keywords (or Page From/To) instead of full sentences.
              </span>
              <Button type="submit" disabled={generating}>
                {generating ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    Retrieving Chunks &amp; Generating…
                  </>
                ) : (
                  <>
                    <Sparkles size={15} />
                    Generate from Material
                  </>
                )}
              </Button>
            </div>
          </form>

          {/* Results */}
          {generatedQuestions.length > 0 && (
            <div className="d-flex flex-column gap-3 overflow-y-auto pt-2" style={{ maxHeight: 420 }}>
              {retrievedChunks.length > 0 && (
                <div className="bg-body-tertiary rounded-3 p-3 border">
                  <div className="small fw-bold text-body mb-2">
                    Retrieved Textbook Excerpts ({retrievedChunks.length})
                  </div>
                  <div className="d-flex flex-wrap gap-2">
                    {retrievedChunks.map((rc) => (
                      <span
                        key={rc.id}
                        className="badge bg-body text-body border fw-normal text-start"
                        title={rc.preview}
                      >
                        Chunk #{rc.chunkIndex + 1}
                        {rc.pageNumber ? ` (Page ${rc.pageNumber})` : ""}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {generatedQuestions.map((q, idx) => {
                const checked = selectedIndices.has(idx);
                const choices = getChoices(q);
                return (
                  <div
                    key={idx}
                    className={`card p-3 transition-all ${
                      checked ? "border-primary shadow-sm" : "opacity-75"
                    }`}
                    style={
                      checked
                        ? { borderLeft: "4px solid #4f46e5" }
                        : undefined
                    }
                  >
                    <div className="d-flex align-items-start gap-3">
                      <input
                        type="checkbox"
                        className="form-check-input mt-1 flex-shrink-0"
                        checked={checked}
                        onChange={() => {
                          setSelectedIndices((prev) => {
                            const next = new Set(prev);
                            if (next.has(idx)) next.delete(idx);
                            else next.add(idx);
                            return next;
                          });
                        }}
                      />
                      <div className="flex-grow-1 min-w-0">
                        <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                          <span className="badge rounded-pill bg-primary-subtle text-primary-emphasis fw-bold">
                            Q{idx + 1}
                          </span>
                          <span className="badge rounded-pill bg-body-tertiary text-body-secondary border">
                            {q.difficulty}
                          </span>
                        </div>
                        <div className="fw-semibold small text-body mb-2">
                          <KaTeXRenderer text={q.questionText} />
                        </div>
                        {choices.length > 0 && (
                          <div className="row g-2 mb-2">
                            {choices.map((opt) => (
                              <div key={opt.label} className="col-12 col-sm-6 small">
                                <span
                                  className={`d-block rounded-2 px-3 py-2 border ${
                                    opt.isCorrect
                                      ? "border-success bg-success-subtle text-success-emphasis fw-semibold"
                                      : "bg-body-tertiary text-body"
                                  }`}
                                >
                                  <strong className="me-1">{opt.label}.</strong>
                                  <KaTeXRenderer text={opt.text} />
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                        {q.answerKey && choices.length === 0 && (
                          <p className="small text-success mb-1">
                            <strong>Answer:</strong> <KaTeXRenderer text={q.answerKey} />
                          </p>
                        )}
                        {q.explanation && (
                          <p className="small text-body-secondary mb-0 pt-1 border-top">
                            <strong>Explanation:</strong> <KaTeXRenderer text={q.explanation} />
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {generatedQuestions.length > 0 && (
            <DialogFooter className="align-items-center justify-content-between">
              {isAdmin ? (
                <label className="form-check d-inline-flex align-items-center gap-2 small mb-0">
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={autoApprove}
                    onChange={(e) => setAutoApprove(e.target.checked)}
                  />
                  <span>Auto-approve into Question Bank</span>
                </label>
              ) : (
                <span className="small text-body-secondary">
                  Questions will be submitted for review.
                </span>
              )}
              <div className="d-flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setRagTarget(null)}
                >
                  Close
                </Button>
                <Button
                  type="button"
                  disabled={savingQuestions || selectedIndices.size === 0}
                  onClick={() => void handleSaveGenerated()}
                >
                  {savingQuestions ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Saving…
                    </>
                  ) : (
                    <>
                      <Save size={14} />
                      Save Selected ({selectedIndices.size})
                    </>
                  )}
                </Button>
              </div>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete textbook?"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" and all ${deleteTarget.chunkCount} indexed chunks will be permanently deleted.`
            : ""
        }
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
