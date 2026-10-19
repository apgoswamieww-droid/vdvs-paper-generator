"use client";

// ============================================================
//  Paper Builder — Client Component
//  Supports Manual mode (question picker) and Blueprint mode (auto-gen)
// ============================================================

import { useState, useTransition, useCallback, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { nodeLabel, taxLabel } from "@/lib/taxonomy-label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { KaTeXRenderer } from "@/components/shared/katex-text";
import { HeaderRenderer } from "@/components/paper/header-renderer";
import {
  Repeat2,
  Settings,
  Trash2,
  Languages,
  Save,
  ArrowRight,
  Download,
  GraduationCap,
  Presentation,
  Loader2,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { downloadPaperExport } from "@/lib/paper-export-client";
import { downloadPaperPptx } from "@/lib/paper-pptx-export";
import { PageSettingsEditor } from "@/components/paper/page-settings-editor";
import { PaperPreview } from "@/components/paper/paper-preview";
import { PresetManualUI } from "@/components/paper/preset-manual-ui";
import { ReplaceQuestionDialog } from "@/components/paper/replace-question-dialog";
import {
  getQuestionsByIds,
  getTranslationMap,
  listQuestions,
  getAvailableQuestionCount,
  type TaxonomyNode,
  type QuestionListDTO,
} from "../../questions/actions";
import {
  createManualPaper,
  createBlueprintPaper,
  saveHeaderTemplate,
  publishPaper,
  type HeaderTemplateDTO,
} from "../actions";
import { EXAM_PRESETS, type ExamPreset } from "@/lib/exam-presets";
import { MAX_SETS, SET_LABELS, normalizeSetCount } from "@/lib/paper-sets";
import type { ActionState } from "@/lib/validations";
import { MEDIUMS, filterSelectValue } from "@/lib/validations";
import { buildHeaderContext, type HeaderConfig, type SchoolHeaderProfile } from "@/lib/paper-header";
import { DEFAULT_PAGE_CONFIG, type PageConfig } from "@/lib/paper-page";

// ============================================================
//  Types
// ============================================================

type PaperDefaults = SchoolHeaderProfile & {
  defaultInstructions: string;
  watermarkText: string;
  defaultHeader: HeaderConfig;
};

interface PaperBuilderProps {
  taxonomy: TaxonomyNode[];
  paperDefaults: PaperDefaults;
  /** Reusable heading templates saved in Settings (plus any exam presets). */
  templates: HeaderTemplateDTO[];
}

interface SectionDraft {
  id: string;
  title: string;
  instructions: string;
  /** Marks deducted per wrong answer ("" = no negative marking). */
  negativeMarks: string;
  questionIds: string[];
  questionType?: string;
}

interface BlueprintRuleDraft {
  id: string;
  chapterId: string;
  chapterName: string;
  questionType: string;
  count: number;
  marksEach: number;
  negativeMarks: number;
  difficultyDistribution: { easy: number; medium: number; hard: number };
}

// ============================================================
//  Helpers
// ============================================================

let sectionCounter = 0;
function newSectionId(): string {
  return `section-${Date.now()}-${++sectionCounter}`;
}

let ruleCounter = 0;
function newRuleId(): string {
  return `rule-${Date.now()}-${++ruleCounter}`;
}

function formatQuestionType(type: string): string {
  const map: Record<string, string> = {
    MCQ: "MCQ",
    SHORT_ANSWER: "Short Answer",
    LONG_ANSWER: "Long Answer",
    TRUE_FALSE: "True/False",
    FILL_IN_THE_BLANK: "Fill in the Blanks",
    MATCH_THE_FOLLOWING: "Match the Following",
    CASE_STUDY: "Case Study",
  };
  return map[type] || type;
}

const MEDIUM_LABELS: Record<string, string> = {
  ENGLISH: "English",
  GUJARATI: "Gujarati",
};

// ============================================================
//  Main Component
// ============================================================

export function PaperBuilderClient({ taxonomy, paperDefaults, templates: initialTemplates }: PaperBuilderProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"manual" | "blueprint">("manual");
  const [isPending, startTransition] = useTransition();
  const [actionState, setActionState] = useState<ActionState | null>(null);

  // Shared paper metadata
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [duration, setDuration] = useState("");
  const [totalMarks, setTotalMarks] = useState("");
  const [passingMarks, setPassingMarks] = useState("");
  const [instructions, setInstructions] = useState(paperDefaults.defaultInstructions);
  const [watermarkText, setWatermarkText] = useState(paperDefaults.watermarkText);
  const [pageConfig, setPageConfig] = useState<PageConfig>(DEFAULT_PAGE_CONFIG);

  // ── Heading templates (school default + saved/exam designs) ──
  const [templates, setTemplates] = useState<HeaderTemplateDTO[]>(initialTemplates);
  const [headerTemplateId, setHeaderTemplateId] = useState("");
  // The selected template wins; otherwise the school's default header.
  const headerConfig = useMemo(
    () => templates.find((t) => t.id === headerTemplateId)?.config ?? paperDefaults.defaultHeader,
    [templates, headerTemplateId, paperDefaults.defaultHeader]
  );

  // ── Multiple sets (Set A / Set B …) ──
  const [setCount, setSetCount] = useState(1);

  // ── Exam pattern template (JEE / NEET / GUJCET / CMAT …) ──
  const [presetId, setPresetId] = useState("");
  const [presetPending, startPresetTransition] = useTransition();

  // ---- Wizard State ----
  const [wizardStep, setWizardStep] = useState<"examSelection" | "examConfig" | "builder">("examSelection");
  const [wizardPresetId, setWizardPresetId] = useState<string>("");
  const [wizardLanguages, setWizardLanguages] = useState<string[]>(["ENGLISH"]);
  const [availableDbCount, setAvailableDbCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    getAvailableQuestionCount(wizardLanguages).then(count => {
      if (active) setAvailableDbCount(count);
    });
    return () => { active = false; };
  }, [wizardLanguages]);

  function handleStartCustom() {
    setPresetId("");
    setTitle("");
    setDuration("");
    setTotalMarks("");
    setPassingMarks("");
    setDescription("");
    setInstructions(paperDefaults.defaultInstructions);
    setHeaderTemplateId("");
    setWizardLanguages([]);
    setWizardPresetId("");
    setMode("manual");
    setQMedium("");
    setBpMedium("");
    
    const newSecId = newSectionId();
    setSections([{ id: newSecId, title: "Section A", instructions: "", negativeMarks: "", questionIds: [] }]);
    setActiveSectionId(newSecId);
    
    setRules([{
      id: newRuleId(),
      chapterId: "",
      chapterName: "",
      questionType: "MCQ",
      count: 2,
      marksEach: 1,
      negativeMarks: 0,
      difficultyDistribution: { easy: 0, medium: 100, hard: 0 },
    }]);

    setWizardStep("builder");
  }

  // ---- Manual Mode State ----
  const [sections, setSections] = useState<SectionDraft[]>([
    { id: newSectionId(), title: "Section A", instructions: "", negativeMarks: "", questionIds: [] },
  ]);
  const [activeSectionId, setActiveSectionId] = useState<string>(sections[0].id);

  // Question search/filter state
  const [qSearch, setQSearch] = useState("");
  const [qMedium, setQMedium] = useState("");
  const [qSubjectId, setQSubjectId] = useState("");
  const [qChapterId, setQChapterId] = useState("");
  const [qType, setQType] = useState("");
  const [qDifficulty, setQDifficulty] = useState("");
  const [questionResults, setQuestionResults] = useState<QuestionListDTO[]>([]);
  const [questionTotal, setQuestionTotal] = useState(0);
  const [questionPage, setQuestionPage] = useState(1);
  const [isSearching, startSearchTransition] = useTransition();
  const [isSwapPending, startSwapTransition] = useTransition();

  // Full details for every question already picked, so the selected list and the
  // preview can render them without re-searching.
  const [questionDetails, setQuestionDetails] = useState<Record<string, QuestionListDTO>>({});
  const [replaceTarget, setReplaceTarget] = useState<{ sectionId: string; questionId: string } | null>(null);

  // ---- Next Steps & Saving State ----
  const [createdPaperId, setCreatedPaperId] = useState<string | null>(null);
  const [isSavingAction, setIsSavingAction] = useState(false);
  const [nextStepsOpen, setNextStepsOpen] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [generatingPpt, setGeneratingPpt] = useState(false);
  const [creatingMockTest, setCreatingMockTest] = useState(false);

  // ---- Blueprint Mode State ----
  const [bpClassLevelId, setBpClassLevelId] = useState("");
  const [bpSubjectId, setBpSubjectId] = useState("");
  const [bpMedium, setBpMedium] = useState("");
  const [rules, setRules] = useState<BlueprintRuleDraft[]>([
    {
      id: newRuleId(),
      chapterId: "",
      chapterName: "",
      questionType: "MCQ",
      count: 2,
      marksEach: 1,
      negativeMarks: 0,
      difficultyDistribution: { easy: 0, medium: 100, hard: 0 },
    },
  ]);

  // ---- Derived Data ----
  const allSelectedIds = new Set(sections.flatMap((s) => s.questionIds));
  const activeSection = sections.find((s) => s.id === activeSectionId) ?? sections[0];
  const activeSectionQuestions = (activeSection?.questionIds ?? [])
    .map((id) => questionDetails[id])
    .filter((q): q is QuestionListDTO => Boolean(q));

  // Medium of the current selection (first loaded detail) — decides which
  // language the bilingual swap button offers to generate.
  const selectedMedium: (typeof MEDIUMS)[number] | null = (() => {
    for (const id of sections.flatMap((s) => s.questionIds)) {
      const q = questionDetails[id];
      if (q) return q.medium;
    }
    return null;
  })();
  const swapTarget: (typeof MEDIUMS)[number] =
    selectedMedium === "GUJARATI" ? "ENGLISH" : "GUJARATI";
  const hasSelectedQuestions = sections.some((s) => s.questionIds.length > 0);

  // Header token context (live for the preview)
  const headerContext = useMemo(() => {
    const classNode = taxonomy.find((cl) => cl.id === bpClassLevelId);
    const subjectNode = classNode?.children.find((s) => s.id === bpSubjectId);
    return buildHeaderContext({
      paperTitle: title,
      date: new Date(),
      className: classNode?.name ?? "",
      subjectName: subjectNode?.name ?? "",
      totalMarks: Number(totalMarks) || 0,
      duration: duration ? Number(duration) : null,
      school: {
        name: paperDefaults.name ?? "",
        logoUrl: paperDefaults.logoUrl,
        address: paperDefaults.address,
        phone: paperDefaults.phone,
        board: paperDefaults.board,
        academicYear: paperDefaults.academicYear,
      },
    });
  }, [title, taxonomy, bpClassLevelId, bpSubjectId, totalMarks, duration, paperDefaults]);

  // Taxonomy helpers
  const selectedClass = taxonomy.find((cl) =>
    cl.children.some((s) => s.id === (qSubjectId || subjectId))
  );

  // ---- Question Search ----
  const searchQuestions = useCallback(
    (page = 1, overrides?: { subjectId?: string; chapterId?: string }) => {
      startSearchTransition(async () => {
        const filters: Record<string, unknown> = {
          page,
          pageSize: 15,
          status: ["APPROVED"],
        };
        if (wizardLanguages.length > 1) filters.bilingualOnly = true;
        
        if (qSearch) filters.search = qSearch;
        if (qMedium) filters.medium = qMedium;
        
        const effectiveSubjectId = overrides?.subjectId !== undefined ? overrides.subjectId : qSubjectId;
        if (effectiveSubjectId) filters.subjectId = effectiveSubjectId;
        
        const effectiveChapterId = overrides?.chapterId !== undefined ? overrides.chapterId : qChapterId;
        if (effectiveChapterId) filters.chapterId = effectiveChapterId;
        
        if (qType) filters.questionType = qType;
        if (qDifficulty) filters.difficulty = qDifficulty;

        const result = await listQuestions(filters);
        setQuestionResults(result.items);
        setQuestionTotal(result.meta.total);
        setQuestionPage(page);
        mergeQuestionDetails(result.items);
      });
    },
    [qSearch, qMedium, qSubjectId, qChapterId, qType, qDifficulty]
  );

  // ---- Section Management ----
  function addSection() {
    const letter = String.fromCharCode(65 + sections.length);
    const newSection: SectionDraft = {
      id: newSectionId(),
      title: `Section ${letter}`,
      instructions: "",
      negativeMarks: "",
      questionIds: [],
    };
    setSections((prev) => [...prev, newSection]);
    setActiveSectionId(newSection.id);
  }

  function removeSection(sectionId: string) {
    if (sections.length <= 1) return;
    setSections((prev) => prev.filter((s) => s.id !== sectionId));
    if (activeSectionId === sectionId) {
      setActiveSectionId(sections[0].id);
    }
  }

  function updateSection(sectionId: string, updates: Partial<SectionDraft>) {
    setSections((prev) =>
      prev.map((s) => (s.id === sectionId ? { ...s, ...updates } : s))
    );
  }

  function mergeQuestionDetails(rows: QuestionListDTO[]) {
    if (rows.length === 0) return;
    setQuestionDetails((prev) => {
      const next = { ...prev };
      for (const r of rows) next[r.id] = r;
      return next;
    });
  }

  /** Loads details for ids we don't have yet (used when picking + replacing). */
  function ensureQuestionDetails(ids: string[]): void {
    const missing = [...new Set(ids)].filter((id) => id && !questionDetails[id]);
    if (missing.length === 0) return;
    void getQuestionsByIds(missing)
      .then(mergeQuestionDetails)
      .catch(() => {
        // Details are cosmetic — the paper still saves with plain ids.
      });
  }

  function toggleQuestionInActiveSection(questionId: string) {
    setSections((prev) =>
      prev.map((s) => {
        if (s.id !== activeSectionId) return s;
        const has = s.questionIds.includes(questionId);
        return {
          ...s,
          questionIds: has
            ? s.questionIds.filter((id) => id !== questionId)
            : [...s.questionIds, questionId],
        };
      })
    );
    ensureQuestionDetails([questionId]);
  }

  function removeQuestionFromSection(sectionId: string, questionId: string) {
    setSections((prev) =>
      prev.map((s) =>
        s.id === sectionId
          ? { ...s, questionIds: s.questionIds.filter((id) => id !== questionId) }
          : s
      )
    );
  }

  function togglePresetQuestion(question: QuestionListDTO) {
    const isSelected = sections.some((s) => s.questionIds.includes(question.id));
    if (isSelected) {
      setSections((prev) =>
        prev.map((s) => ({
          ...s,
          questionIds: s.questionIds.filter((id) => id !== question.id),
        }))
      );
    } else {
      let targetSection = sections.find(
        (s) => s.title.startsWith(question.subject?.name || "") && s.questionType === question.questionType
      );
      if (!targetSection) {
        targetSection = sections.find((s) => s.title.startsWith(question.subject?.name || ""));
      }
      if (!targetSection) {
        toast.error(`No matching section found for ${question.subject?.name || "the subject"}`);
        return;
      }
      setSections((prev) =>
        prev.map((s) =>
          s.id === targetSection!.id
            ? { ...s, questionIds: [...s.questionIds, question.id] }
            : s
        )
      );
      ensureQuestionDetails([question.id]);
    }
  }

  function applyReplacement(replacement: QuestionListDTO) {
    if (!replaceTarget) return;
    mergeQuestionDetails([replacement]);
    setSections((prev) =>
      prev.map((s) =>
        s.id === replaceTarget.sectionId
          ? {
              ...s,
              questionIds: s.questionIds.map((id) =>
                id === replaceTarget.questionId ? replacement.id : id
              ),
            }
          : s
      )
    );
  }

  // ---- Bilingual swap ----
  /**
   * Replaces every selected question with its paired translation in the
   * target medium. Only the ids change — section order, count and marks
   * structure are preserved. Questions without a pair stay as they are.
   */
  function swapSelectedToTarget() {
    const target = swapTarget;
    const ids = sections.flatMap((s) => s.questionIds);
    if (ids.length === 0) return;

    startSwapTransition(async () => {
      try {
        const map = await getTranslationMap(ids);
        let swapped = 0;
        let missing = 0;

        const nextSections = sections.map((s) => ({
          ...s,
          questionIds: s.questionIds.map((id) => {
            const current = questionDetails[id];
            if (current?.medium === target) return id; // already in target language
            const partner = map[id];
            if (partner && partner.medium === target) {
              swapped++;
              return partner.id;
            }
            missing++;
            return id;
          }),
        }));
        setSections(nextSections);
        mergeQuestionDetails(Object.values(map));

        if (swapped > 0) {
          toast.success(
            `Swapped ${swapped} question${swapped === 1 ? "" : "s"} to ${MEDIUM_LABELS[target]}.`
          );
        }
        if (missing > 0) {
          toast.info(
            `${missing} question${missing === 1 ? "" : "s"} kept as-is — no linked ${MEDIUM_LABELS[target]} translation yet.`
          );
        }
        if (swapped === 0 && missing === 0) {
          toast(`All selected questions are already in ${MEDIUM_LABELS[target]}.`);
        }
      } catch {
        toast.error("Could not swap questions.");
      }
    });
  }

  // ---- Blueprint Rule Management ----
  function addRule() {
    setRules((prev) => [
      ...prev,
      {
        id: newRuleId(),
        chapterId: "",
        chapterName: "",
        questionType: "MCQ",
        count: 2,
        marksEach: 1,
        negativeMarks: 0,
        difficultyDistribution: { easy: 0, medium: 100, hard: 0 },
      },
    ]);
  }

  function removeRule(ruleId: string) {
    if (rules.length <= 1) return;
    setRules((prev) => prev.filter((r) => r.id !== ruleId));
  }

  function updateRule(ruleId: string, updates: Partial<BlueprintRuleDraft>) {
    setRules((prev) =>
      prev.map((r) => (r.id === ruleId ? { ...r, ...updates } : r))
    );
  }

  // ---- Exam pattern template ----
  // Prefills duration / marks / instructions, the exam's branded heading and
  // the section (or blueprint-rule) structure. Picked questions are never
  // discarded — the structure is only replaced while the builder is empty.
  function applyExamPreset(preset: ExamPreset, targetMode?: "manual" | "blueprint") {
    startPresetTransition(async () => {
      try {
        setDuration(String(preset.duration));
        setTotalMarks(String(preset.totalMarks));
        setInstructions(preset.instructions);

        // The branded heading is saved as a reusable template and selected,
        // so this paper (and every export of it) prints with the exam design.
        const saved = await saveHeaderTemplate({
          name: preset.name,
          kind: "EXAM",
          config: preset.header,
        });
        if ("error" in saved) {
          toast.error(saved.error);
        } else {
          setTemplates((prev) => [
            ...prev.filter((t) => t.id !== saved.id && t.name !== saved.name),
            saved,
          ]);
          setHeaderTemplateId(saved.id);
        }

        const effectiveMode = targetMode ?? mode;
        if (effectiveMode === "manual") {
          if (sections.every((s) => s.questionIds.length === 0)) {
            const next = preset.sections.map((s) => ({
              id: newSectionId(),
              title: s.title,
              instructions: s.instructions ?? "",
              negativeMarks: s.negativeMarks ? String(s.negativeMarks) : "",
              questionIds: [],
              questionType: s.questionType,
            }));
            setSections(next);
            setActiveSectionId(next[0]?.id ?? "");
          } else {
            toast.info(
              "Kept your picked questions — duration, marks, instructions and heading were updated."
            );
          }
        } else if (rules.every((r) => !r.chapterId)) {
          setRules(
            preset.blueprintRules.map((r) => ({
              id: newRuleId(),
              chapterId: "",
              chapterName: "",
              questionType: r.questionType,
              count: r.count,
              marksEach: r.marksEach,
              negativeMarks: r.negativeMarks,
              difficultyDistribution: r.difficultyDistribution,
            }))
          );
        } else {
          toast.info(
            "Kept your blueprint rules (chapters already assigned) — the other settings were updated."
          );
        }

        setPresetId(preset.id);
        toast.success(`${preset.name} pattern applied.`);
      } catch {
        toast.error("Could not apply the exam template. Please try again.");
      }
    });
  }

  // ---- Persist Paper (Create or retrieve existing) ----
  async function persistPaper(): Promise<string | null> {
    if (createdPaperId) {
      return createdPaperId;
    }

    if (!title.trim()) {
      toast.error("Please enter a paper title before continuing.");
      return null;
    }

    const totalQuestions = sections.reduce((sum, s) => sum + s.questionIds.length, 0);
    if (mode === "manual" && totalQuestions === 0) {
      toast.error("Please select questions before proceeding.");
      return null;
    }

    setActionState(null);

    const baseMeta = {
      title,
      description,
      duration: duration ? Number(duration) : undefined,
      totalMarks: totalMarks ? Number(totalMarks) : 0,
      passingMarks: passingMarks || undefined,
      instructions,
      pageConfig,
      watermarkText,
      // Sets + heading template — both are validated server-side.
      setCount,
      headerTemplateId: headerTemplateId || undefined,
    };

    let result: ActionState;

    if (mode === "manual") {
      // Filter out empty sections (e.g. preset sections with 0 questions like Numerical when only MCQs are picked)
      const nonEmpties = sections.filter((s) => s.questionIds.length > 0);
      if (nonEmpties.length === 0) {
        toast.error("Please select at least one question before proceeding.");
        return null;
      }

      // Format section titles nicely (if a subject only has 1 section with questions, simplify e.g. "Physics — MCQ" to "Physics")
      const activeSections = nonEmpties.map((s) => {
        const subjectPrefix = s.title.split(" — ")[0];
        const otherSectionsForSubject = nonEmpties.filter(
          (other) => other.id !== s.id && other.title.startsWith(subjectPrefix)
        );
        const cleanTitle = otherSectionsForSubject.length === 0 ? subjectPrefix : s.title;

        return {
          title: cleanTitle,
          instructions: s.instructions || undefined,
          negativeMarks: s.negativeMarks ? Number(s.negativeMarks) : undefined,
          questionIds: s.questionIds,
        };
      });

      const payload = {
        ...baseMeta,
        generationMode: "MANUAL" as const,
        subjectId: subjectId || undefined,
        sections: activeSections,
      };
      const fd = new FormData();
      fd.append("payload", JSON.stringify(payload));
      result = await createManualPaper(null, fd);

      if (result.success && wizardLanguages.length > 1) {
        try {
          const ids = activeSections.flatMap((s) => s.questionIds);
          const map = await getTranslationMap(ids);
          const targetMediumName = swapTarget === "GUJARATI" ? "Gujarati" : "English";

          const secondaryPayload = {
            ...baseMeta,
            title: `${title} (${targetMediumName})`,
            generationMode: "MANUAL" as const,
            subjectId: subjectId || undefined,
            sections: activeSections.map((s) => ({
              title: s.title,
              instructions: s.instructions || undefined,
              negativeMarks: s.negativeMarks ? Number(s.negativeMarks) : undefined,
              questionIds: s.questionIds.map((id) => {
                const current = questionDetails[id];
                if (current?.medium === swapTarget) return id;
                const partner = map[id];
                if (partner && partner.medium === swapTarget) return partner.id;
                return id;
              }),
            })),
          };
          const secondaryFd = new FormData();
          secondaryFd.append("payload", JSON.stringify(secondaryPayload));

          await createManualPaper(null, secondaryFd);
          toast.success(`Generated a separate ${targetMediumName} version.`);
        } catch (e) {
          console.error("Failed to generate secondary paper", e);
          toast.error("Failed to generate the translated copy.");
        }
      }
    } else {
      const payload = {
        ...baseMeta,
        generationMode: "BLUEPRINT" as const,
        subjectId: bpSubjectId,
        classLevelId: bpClassLevelId,
        totalMarks: totalMarks ? Number(totalMarks) : rules.reduce((s, r) => s + r.count * r.marksEach, 0),
        rules: rules.map((r) => ({
          chapterId: r.chapterId,
          chapterName: r.chapterName,
          questionType: r.questionType,
          count: r.count,
          marksEach: r.marksEach,
          negativeMarks: r.negativeMarks || undefined,
          difficultyDistribution: r.difficultyDistribution,
        })),
      };
      const fd = new FormData();
      fd.append("payload", JSON.stringify(payload));
      result = await createBlueprintPaper(null, fd);
    }

    setActionState(result);
    if (result.success && result.id) {
      setCreatedPaperId(result.id);
      return result.id;
    } else {
      const errMsg = !result.success ? result.error : "Failed to create paper.";
      toast.error(errMsg);
      return null;
    }
  }

  // ---- Two Main Actions: Save Paper or Next Step ----
  async function handleSaveAndNext(action: "save" | "next") {
    setIsSavingAction(true);
    try {
      const id = await persistPaper();
      if (!id) return;

      if (action === "save") {
        toast.success("Paper saved successfully!");
        router.push(`/dashboard/papers/${id}`);
      } else {
        // Open modal offering 3 next steps
        setNextStepsOpen(true);
      }
    } catch (err: any) {
      console.error("Save error:", err);
      toast.error(err?.message || "An error occurred while saving the paper.");
    } finally {
      setIsSavingAction(false);
    }
  }

  async function handleSubmit() {
    await handleSaveAndNext("save");
  }

  // ---- Next Step Option 1: Complete Paper PDF ----
  async function handleDownloadPdf() {
    const id = createdPaperId || (await persistPaper());
    if (!id) return;
    setDownloadingPdf(true);
    try {
      toast.info("Generating complete paper PDF...");
      await downloadPaperExport({
        paperId: id,
        paperTitle: title || "Exam_Paper",
        documentType: "paper",
        format: "pdf",
        includeAnswerKey: true,
        pageOverrides: pageConfig,
        setCount,
      });
      toast.success("Complete paper PDF downloaded successfully!");
    } catch (err: any) {
      console.error("PDF export error:", err);
      toast.error(err?.message || "Failed to generate paper PDF.");
    } finally {
      setDownloadingPdf(false);
    }
  }

  // ---- Next Step Option 2: Online Mock Tests for Students ----
  async function handleCreateOnlineMockTest() {
    const id = createdPaperId || (await persistPaper());
    if (!id) return;
    setCreatingMockTest(true);
    try {
      toast.info("Publishing paper for online mock test...");
      const res = await publishPaper(id);
      if (!res.success) {
        toast.error(res.error || "Failed to publish paper for mock test.");
        return;
      }
      toast.success("Paper published! Redirecting to assignment creator...");
      router.push(`/dashboard/teacher/assignments/new?paperId=${id}`);
    } catch (err: any) {
      console.error("Mock test setup error:", err);
      toast.error(err?.message || "Failed to initiate online mock test.");
    } finally {
      setCreatingMockTest(false);
    }
  }

  // ---- Next Step Option 3: Create PPT of Selected Questions ----
  async function handleGeneratePpt() {
    setGeneratingPpt(true);
    try {
      toast.info("Preparing questions for PowerPoint presentation...");

      const allIds = sections.flatMap((s) => s.questionIds);
      if (allIds.length === 0) {
        toast.error("No questions selected to generate PowerPoint.");
        return;
      }

      const missingIds = allIds.filter((id) => !questionDetails[id]);
      let details = { ...questionDetails };
      if (missingIds.length > 0) {
        const fetched = await getQuestionsByIds(missingIds);
        for (const q of fetched) {
          details[q.id] = q;
        }
        setQuestionDetails(details);
      }

      const nonEmpties = sections.filter((sec) => sec.questionIds.length > 0);
      const pptSections = nonEmpties.map((sec) => {
        const subjectPrefix = sec.title.split(" — ")[0];
        const otherSectionsForSubject = nonEmpties.filter(
          (other) => other.id !== sec.id && other.title.startsWith(subjectPrefix)
        );
        const cleanTitle = otherSectionsForSubject.length === 0 ? subjectPrefix : sec.title;
        return {
          title: cleanTitle,
          questions: sec.questionIds
            .map((id) => details[id])
            .filter(Boolean)
            .map((q) => ({
              id: q.id,
              code: q.code,
              questionText: q.questionText,
              questionType: q.questionType,
              marks: q.marks,
              options: q.options as any,
              answerKey: q.answerKey,
              explanation: q.explanation,
            })),
        };
      });

      const preset = EXAM_PRESETS.find((p) => p.id === presetId);

      await downloadPaperPptx({
        title: title || "Exam Question Presentation",
        examName: preset?.name || "JEE Mains",
        totalMarks: totalMarks ? Number(totalMarks) : undefined,
        duration: duration ? Number(duration) : undefined,
        sections: pptSections,
        includeSolutionSlides: true,
      });

      toast.success("PowerPoint presentation generated and downloaded!");
    } catch (err: any) {
      console.error("PPT generation error:", err);
      toast.error(err?.message || "Failed to generate PPT presentation.");
    } finally {
      setGeneratingPpt(false);
    }
  }

  // ---- Blueprint computed totals ----
  const bpComputedTotal = rules.reduce((sum, r) => sum + r.count * r.marksEach, 0);

  // ---- Render ----
  if (wizardStep === "examSelection") {
    return (
      <div className="space-y-6 max-w-4xl mx-auto py-8">
        <Button 
          variant="ghost" 
          className="-ml-4 text-muted-foreground hover:text-foreground block" 
          onClick={() => router.push("/dashboard/papers")}
        >
          ← Back to Papers
        </Button>
        <div>
          <h2 className="text-2xl font-bold text-foreground">Select Exam Type</h2>
          <p className="text-muted-foreground mt-1">Choose an exam pattern to start with, or start from scratch.</p>
        </div>
        {taxonomy.length === 0 && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
            <div>
              <p className="font-semibold text-amber-700 dark:text-amber-400">
                No assigned subjects found
              </p>
              <p className="text-sm text-muted-foreground">
                You do not have any subjects assigned to your account. Please ask your school administrator to assign subjects to you before creating papers.
              </p>
            </div>
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {EXAM_PRESETS.map((preset) => (
            <Card 
              key={preset.id} 
              className="cursor-pointer hover:border-primary transition-colors"
              onClick={() => {
                setWizardPresetId(preset.id);
                if (wizardLanguages.length === 0) {
                  setWizardLanguages(["ENGLISH"]);
                }
                setWizardStep("examConfig");
              }}
            >
              <CardHeader>
                <CardTitle>{preset.name}</CardTitle>
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{preset.fullName}</p>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{preset.note}</p>
              </CardContent>
            </Card>
          ))}
          <Card 
            className="cursor-pointer hover:border-primary transition-colors border-dashed bg-muted/20"
            onClick={handleStartCustom}
          >
            <CardHeader>
              <CardTitle>Custom</CardTitle>
              <p className="text-xs text-muted-foreground mt-1">Start from scratch</p>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">Build your own paper structure manually or with your own blueprint rules.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (wizardStep === "examConfig") {
    const selectedPreset = EXAM_PRESETS.find(p => p.id === wizardPresetId);
    const totalQ = selectedPreset?.sections.reduce((n, s) => n + s.count, 0) || 0;
    const hasLanguageSelected = wizardLanguages.length > 0;
    
    return (
      <div className="space-y-8 max-w-2xl mx-auto py-8">
        <div>
          <h2 className="text-2xl font-bold text-foreground">{selectedPreset?.name} Configuration</h2>
          <p className="text-muted-foreground mt-1">Configure language and generation mode.</p>
          {selectedPreset && (
              <div className="mt-4 flex flex-wrap gap-3">
                <div className="inline-flex px-3 py-1.5 bg-primary/10 border border-primary/20 rounded-md text-sm font-medium text-primary">
                  Required by Preset: {totalQ}
                </div>
                {availableDbCount !== null && (
                  <div className={`inline-flex px-3 py-1.5 rounded-md text-sm font-medium border ${
                    !hasLanguageSelected 
                      ? "bg-muted border-border text-muted-foreground" 
                      : "bg-indigo-500/10 border-indigo-500/20 text-indigo-600 dark:text-indigo-400"
                  }`}>
                    Total Available in DB: {hasLanguageSelected ? availableDbCount : "Select language"}
                  </div>
                )}
              </div>
            )}
        </div>
        
        <Card className={!hasLanguageSelected ? "border-amber-500/50" : ""}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Step 1: Select Language(s)</CardTitle>
              {!hasLanguageSelected && (
                <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                  * Required: select at least one language
                </span>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-6">
              {["ENGLISH", "GUJARATI"].map((lang) => (
                <label key={lang} className="flex items-center gap-2 cursor-pointer select-none">
                  <Checkbox 
                    checked={wizardLanguages.includes(lang)}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        setWizardLanguages(prev => [...prev, lang]);
                      } else {
                        setWizardLanguages(prev => prev.filter(l => l !== lang));
                      }
                    }}
                  />
                  <span className="font-medium">{lang === "ENGLISH" ? "English" : "Gujarati"}</span>
                </label>
              ))}
            </div>
            {!hasLanguageSelected && (
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-md text-xs text-amber-700 dark:text-amber-300">
                Please select at least one language (English or Gujarati) to continue with paper generation.
              </div>
            )}
            {wizardLanguages.includes("ENGLISH") && wizardLanguages.includes("GUJARATI") && (
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-md text-sm text-amber-700 dark:text-amber-300">
                <p>You are selecting multi language feature, it means the only question will be visible to you that is available in selected language.</p>
                <p className="mt-1 text-xs opacity-80">તમે બહુવિધ ભાષા સુવિધા પસંદ કરી રહ્યા છો, તેનો અર્થ એ છે કે તમને ફક્ત તે જ પ્રશ્નો દેખાશે જે પસંદ કરેલ બંને ભાષામાં ઉપલબ્ધ છે.</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className={!hasLanguageSelected ? "opacity-60" : ""}>
          <CardHeader>
            <CardTitle className="text-base">Step 2: Select Generation Mode</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {!hasLanguageSelected && (
              <div className="p-3 bg-muted/60 border border-border rounded-md text-xs text-muted-foreground">
                Step 2 is locked. Please select at least one language in Step 1 to choose a generation mode.
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Button 
                variant="outline" 
                disabled={!hasLanguageSelected}
                className="h-auto flex-col items-start p-4 gap-2 text-left disabled:cursor-not-allowed"
                onClick={() => {
                  if (!hasLanguageSelected) {
                    toast.error("Please select at least one language before proceeding.");
                    return;
                  }
                  if (selectedPreset) applyExamPreset(selectedPreset, "manual");
                  if (wizardLanguages.includes("ENGLISH")) setQMedium("ENGLISH");
                  else if (wizardLanguages.length > 0) setQMedium(wizardLanguages[0]);
                  setMode("manual");
                  setWizardStep("builder");
                }}
              >
                <div className="font-semibold text-base">Manual</div>
                <div className="text-xs text-muted-foreground whitespace-normal">
                  Select questions according to your choice from the question bank.
                </div>
              </Button>

              <Button 
                variant="outline" 
                disabled={!hasLanguageSelected}
                className="h-auto flex-col items-start p-4 gap-2 text-left disabled:cursor-not-allowed"
                onClick={() => {
                  if (!hasLanguageSelected) {
                    toast.error("Please select at least one language before proceeding.");
                    return;
                  }
                  if (selectedPreset) applyExamPreset(selectedPreset, "blueprint");
                  if (wizardLanguages.includes("ENGLISH")) setBpMedium("ENGLISH");
                  else if (wizardLanguages.length > 0) setBpMedium(wizardLanguages[0]);
                  setMode("blueprint");
                  setWizardStep("builder");
                }}
              >
                <div className="font-semibold text-base">Random</div>
                <div className="text-xs text-muted-foreground whitespace-normal">
                  Just select the number of questions & automatically create the paper.
                </div>
              </Button>
            </div>
          </CardContent>
        </Card>
        
        <Button variant="ghost" onClick={() => setWizardStep("examSelection")}>
          ← Back
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Button 
        variant="ghost" 
        className="-ml-4 text-muted-foreground hover:text-foreground" 
        onClick={() => setWizardStep("examSelection")}
      >
        ← Back to Exam Selection
      </Button>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_360px]">
        {/* Left: Main content */}
        <div className="space-y-6">
        {/* Error display */}
        {actionState && !actionState.success && (
          <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            {actionState.error}
          </div>
        )}

        {taxonomy.length === 0 && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
            <div>
              <p className="font-semibold text-amber-700 dark:text-amber-400">
                No assigned subjects found
              </p>
              <p className="text-sm text-muted-foreground">
                You do not have any subjects assigned to your account. Please ask your school administrator to assign subjects to you before creating papers.
              </p>
            </div>
          </div>
        )}

        {/* Paper Metadata */}
        <Card>
          <CardHeader>
            <CardTitle>Paper Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Exam pattern template — prefills structure, marks and heading */}
            <div className="space-y-2 rounded-lg border border-violet-500/20 bg-violet-500/5 p-3">
              <Label>Exam Pattern Template</Label>
              <Select
                items={EXAM_PRESETS.map((p) => ({ value: p.id, label: p.name }))}
                value={presetId || null}
                onValueChange={(v) => {
                  const preset = EXAM_PRESETS.find((p) => p.id === v);
                  if (preset) applyExamPreset(preset);
                }}
              >
                <SelectTrigger className="w-full" disabled={presetPending}>
                  <SelectValue placeholder="Start from a standard pattern (JEE, NEET, GUJCET, CMAT …)" />
                </SelectTrigger>
                <SelectContent>
                  {EXAM_PRESETS.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                {(() => {
                  const preset = EXAM_PRESETS.find((p) => p.id === presetId);
                  if (!preset) {
                    return "Applies sections, marks, negative marking, duration, instructions and the exam's branded heading. Everything stays editable.";
                  }
                  const totalQ = preset.sections.reduce((n, s) => n + s.count, 0);
                  return `${preset.fullName} — ${totalQ} questions · ${preset.totalMarks} marks · ${preset.duration} min.${preset.note ? ` ${preset.note}` : ""}`;
                })()}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Title *</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Unit Test - 1 Mathematics"
                />
              </div>
              <div className="space-y-2">
                <Label>Duration (minutes)</Label>
                <Input
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="e.g., 90"
                />
              </div>
              <div className="space-y-2">
                <Label>Total Marks *</Label>
                <Input
                  type="number"
                  value={totalMarks}
                  onChange={(e) => setTotalMarks(e.target.value)}
                  placeholder="e.g., 50"
                />
              </div>
              <div className="space-y-2">
                <Label>Passing Marks</Label>
                <Input
                  type="number"
                  value={passingMarks}
                  onChange={(e) => setPassingMarks(e.target.value)}
                  placeholder="e.g., 20"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description for this paper"
              />
            </div>
            <div className="space-y-2">
              <Label>Instructions</Label>
              <Textarea
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="e.g., All questions are compulsory. Draw diagrams wherever necessary."
                rows={3}
              />
            </div>
          </CardContent>
        </Card>

        {/* Mode Tabs */}
        <Tabs value={mode} onValueChange={(v) => setMode(v as "manual" | "blueprint")}>
          <TabsList>
            <TabsTrigger value="manual">
              Manual Mode
            </TabsTrigger>
            <TabsTrigger value="blueprint">
              Blueprint Mode
            </TabsTrigger>
            <TabsTrigger value="preview">Preview</TabsTrigger>
          </TabsList>

          {/* ============ MANUAL MODE ============ */}
          <TabsContent value="manual" className="space-y-4 mt-4">
            {presetId ? (
              <PresetManualUI
                preset={EXAM_PRESETS.find(p => p.id === presetId)!}
                sections={sections}
                toggleQuestion={togglePresetQuestion}
                taxonomy={taxonomy}
                questionDetails={questionDetails}
                qMedium={qMedium}
                setQMedium={setQMedium}
                qSubjectId={qSubjectId}
                setQSubjectId={setQSubjectId}
                qChapterId={qChapterId}
                setQChapterId={setQChapterId}
                qType={qType}
                setQType={setQType}
                qDifficulty={qDifficulty}
                setQDifficulty={setQDifficulty}
                searchQuestions={searchQuestions}
                questionResults={questionResults}
                questionTotal={questionTotal}
                questionPage={questionPage}
                isSearching={isSearching}
                onSavePaper={() => void handleSaveAndNext("save")}
                onNextStep={() => void handleSaveAndNext("next")}
                isSaving={isSavingAction}
              />
            ) : (
              <>
            {/* Section Tabs */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">Sections</CardTitle>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {hasSelectedQuestions && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={swapSelectedToTarget}
                        disabled={isSwapPending}
                        title="Swap every selected question with its paired translation (order and marks preserved)"
                      >
                        <Languages className="mr-1 h-4 w-4" />
                        {isSwapPending
                          ? "Swapping…"
                          : swapTarget === "GUJARATI"
                            ? "Generate Gujarati Equivalent"
                            : "Generate English Equivalent"}
                      </Button>
                    )}
                    <Button variant="outline" size="sm" onClick={addSection}>
                      + Add Section
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Section tabs */}
                <div className="flex flex-wrap gap-2">
                  {sections.map((section) => (
                    <button
                      key={section.id}
                      onClick={() => setActiveSectionId(section.id)}
                      className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                        activeSectionId === section.id
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground hover:bg-muted/80"
                      }`}
                    >
                      {section.title}
                      <span className="text-xs opacity-60">
                        ({section.questionIds.length})
                      </span>
                      {sections.length > 1 && (
                        <span
                          onClick={(e) => { e.stopPropagation(); removeSection(section.id); }}
                          className="ml-1 cursor-pointer text-red-400 hover:text-red-300"
                        >
                          ×
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                {/* Active section config */}
                {sections.find((s) => s.id === activeSectionId) && (
                  <div className="space-y-3 rounded-lg border bg-muted/50 p-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Section Title</Label>
                        <Input
                          value={sections.find((s) => s.id === activeSectionId)?.title || ""}
                          onChange={(e) => updateSection(activeSectionId, { title: e.target.value })}
                          className="h-8 text-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Instructions (optional)</Label>
                        <Input
                          value={sections.find((s) => s.id === activeSectionId)?.instructions || ""}
                          onChange={(e) => updateSection(activeSectionId, { instructions: e.target.value })}
                          placeholder="e.g., Answer all questions"
                          className="h-8 text-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Negative marks (per wrong)</Label>
                        <Input
                          type="number"
                          min={0}
                          step={0.25}
                          value={sections.find((s) => s.id === activeSectionId)?.negativeMarks || ""}
                          onChange={(e) => updateSection(activeSectionId, { negativeMarks: e.target.value })}
                          placeholder="0"
                          className="h-8 text-sm"
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Shown on the printed paper as “−n per wrong”. Leave empty when the section has no
                      negative marking.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Selected questions in the active section — with Replace / Remove */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">In {activeSection?.title ?? "this section"}</CardTitle>
                  <span className="text-xs text-muted-foreground">
                    {activeSectionQuestions.length} question
                    {activeSectionQuestions.length === 1 ? "" : "s"}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {activeSectionQuestions.length === 0 && (
                  <p className="py-4 text-center text-sm text-muted-foreground">
                    Nothing selected yet. Search below and tick the questions you want.
                  </p>
                )}
                {activeSectionQuestions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="flex items-start gap-3 rounded-lg border bg-card p-3"
                  >
                    <span className="shrink-0 text-sm font-semibold text-muted-foreground">
                      {idx + 1}.
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm line-clamp-2">
                        <KaTeXRenderer text={q.questionText} />
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        <Badge variant="secondary" className="text-[10px]">
                          {formatQuestionType(q.questionType)}
                        </Badge>
                        <Badge variant="outline" className="text-[10px]">
                          {q.marks} marks
                        </Badge>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        className="gap-1"
                        title="Swap this question for another from the bank"
                        onClick={() =>
                          setReplaceTarget({ sectionId: activeSectionId, questionId: q.id })
                        }
                      >
                        <Repeat2 className="h-3 w-3" />
                        Replace
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        className="text-destructive hover:text-destructive"
                        title="Remove from this section"
                        onClick={() => removeQuestionFromSection(activeSectionId, q.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Question Selector */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Select Questions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Filters */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <Input
                    placeholder="Search questions..."
                    value={qSearch}
                    onChange={(e) => setQSearch(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && searchQuestions()}
                    className="text-sm"
                  />
                  <Select value={qMedium} onValueChange={(v) => { setQMedium(filterSelectValue(v)); setQSubjectId(""); setQChapterId(""); }}>
                    <SelectTrigger className="text-sm">
                      <SelectValue placeholder="All Mediums" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Mediums</SelectItem>
                      {MEDIUMS.map((m) => (
                        <SelectItem key={m} value={m}>{MEDIUM_LABELS[m]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={qSubjectId} onValueChange={(v) => { setQSubjectId(filterSelectValue(v)); setQChapterId(""); }}>
                    <SelectTrigger className="text-sm">
                      <SelectValue placeholder="All Subjects" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Subjects</SelectItem>
                      {taxonomy.flatMap((cl) =>
                        cl.children
                          .filter((s) => !qMedium || s.medium === qMedium)
                          .map((s) => (
                            <SelectItem key={s.id} value={s.id}>
                              {cl.name} — {taxLabel(s.name, s.questionCount)}
                              {/* Without a medium filter both mediums' subjects are
                                  listed — label them so two "Physics" never look
                                  like the same option. */}
                              {!qMedium &&
                                ` · ${MEDIUM_LABELS[s.medium ?? ""] ?? s.medium ?? ""}`}
                            </SelectItem>
                          ))
                      )}
                    </SelectContent>
                  </Select>
                  <Select value={qType} onValueChange={(v) => setQType(filterSelectValue(v))}>
                    <SelectTrigger className="text-sm">
                      <SelectValue placeholder="All Types" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Types</SelectItem>
                      {["MCQ", "SHORT_ANSWER", "LONG_ANSWER", "TRUE_FALSE", "FILL_IN_THE_BLANK", "MATCH_THE_FOLLOWING", "CASE_STUDY"].map((t) => (
                        <SelectItem key={t} value={t}>{formatQuestionType(t)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={qDifficulty} onValueChange={(v) => setQDifficulty(filterSelectValue(v))}>
                    <SelectTrigger className="text-sm">
                      <SelectValue placeholder="All Difficulties" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Difficulties</SelectItem>
                      <SelectItem value="EASY">Easy</SelectItem>
                      <SelectItem value="MEDIUM">Medium</SelectItem>
                      <SelectItem value="HARD">Hard</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button variant="outline" size="sm" onClick={() => searchQuestions()} disabled={isSearching}>
                  {isSearching ? "Searching..." : "Search"}
                </Button>

                {/* Chapter filter (only when subject is selected) */}
                {qSubjectId && (() => {
                  const allChapters = taxonomy
                    .flatMap((cl) => cl.children)
                    .find((s) => s.id === qSubjectId)
                    ?.children || [];
                  return allChapters.length > 0 ? (
                    <Select value={qChapterId} onValueChange={(v) => setQChapterId(filterSelectValue(v))}>
                      <SelectTrigger className="w-60 text-sm">
                        <SelectValue placeholder="All Chapters" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Chapters</SelectItem>
                        {allChapters.map((ch) => (
                          <SelectItem key={ch.id} value={ch.id}>{taxLabel(ch.name, ch.questionCount)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : null;
                })()}

                {/* Results */}
                {questionResults.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">{questionTotal} questions found</p>
                    <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                      {questionResults.map((q) => {
                        const isSelected = sections
                          .find((s) => s.id === activeSectionId)
                          ?.questionIds.includes(q.id);
                        return (
                          <div
                            key={q.id}
                            onClick={() => toggleQuestionInActiveSection(q.id)}
                            className={`flex items-start gap-3 rounded-lg border p-3 transition cursor-pointer ${
                              isSelected
                                ? "border-primary/40 bg-primary/10"
                                : "bg-card hover:border-border/80"
                            }`}
                          >
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={() => toggleQuestionInActiveSection(q.id)}
                              onClick={(e) => e.stopPropagation()}
                              className="mt-0.5"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm text-foreground line-clamp-2">
                                <KaTeXRenderer text={q.questionText} />
                              </p>
                              <div className="mt-1 flex flex-wrap gap-1.5">
                                <Badge variant="secondary" className="text-[10px]">
                                  {formatQuestionType(q.questionType)}
                                </Badge>
                                <Badge variant="outline" className={`text-[10px] ${
                                  q.difficulty === "EASY" ? "border-emerald-500/30 text-emerald-400" :
                                  q.difficulty === "HARD" ? "border-red-500/30 text-red-400" :
                                  "border-amber-500/30 text-amber-400"
                                }`}>
                                  {q.difficulty}
                                </Badge>
                                <Badge variant="outline" className="text-[10px]">
                                  {q.marks} marks
                                </Badge>
                                {q.chapter && (
                                  <Badge variant="outline" className="text-[10px]">
                                    {q.chapter.name}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {/* Pagination */}
                    <div className="flex justify-center gap-2 pt-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={questionPage <= 1}
                        onClick={() => searchQuestions(questionPage - 1)}
                      >
                        Prev
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={questionResults.length < 15}
                        onClick={() => searchQuestions(questionPage + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}

                {questionResults.length === 0 && !isSearching && (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Use the filters above and click Search to find questions.
                  </p>
                )}
              </CardContent>
            </Card>
            </>
            )}
          </TabsContent>

          {/* ============ BLUEPRINT MODE ============ */}
          <TabsContent value="blueprint" className="space-y-4 mt-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Blueprint Rules</CardTitle>
                  <Button variant="outline" size="sm" onClick={addRule}>
                    + Add Rule
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Define how questions should be picked automatically per chapter.
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Class & Subject selection */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="space-y-2">
                    <Label>Medium *</Label>
                    <Select value={bpMedium} onValueChange={(v) => { setBpMedium(v ?? ""); setBpClassLevelId(""); setBpSubjectId(""); }}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select medium" />
                      </SelectTrigger>
                      <SelectContent>
                        {MEDIUMS.map((m) => (
                          <SelectItem key={m} value={m}>{MEDIUM_LABELS[m]}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Class *</Label>
                    <Select value={bpClassLevelId} onValueChange={(v) => { setBpClassLevelId(v ?? ""); setBpSubjectId(""); }} disabled={!bpMedium}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select class" />
                      </SelectTrigger>
                      <SelectContent>
                        {taxonomy
                          .filter((cl) => cl.children.some((s) => s.medium === bpMedium))
                          .map((cl) => (
                            <SelectItem key={cl.id} value={cl.id}>{nodeLabel(cl)}</SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Subject *</Label>
                    <Select value={bpSubjectId} onValueChange={(v) => setBpSubjectId(v ?? "")} disabled={!bpClassLevelId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select subject" />
                      </SelectTrigger>
                      <SelectContent>
                        {taxonomy
                          .find((cl) => cl.id === bpClassLevelId)
                          ?.children
                          .filter((s) => s.medium === bpMedium)
                          .map((s) => (
                            <SelectItem key={s.id} value={s.id}>{taxLabel(s.name, s.questionCount)}</SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Separator />

                {/* Rules */}
                {rules.map((rule, idx) => {
                  const chapters = taxonomy
                    .flatMap((cl) => cl.children)
                    .find((s) => s.id === bpSubjectId)
                    ?.children || [];

                  return (
                    <div key={rule.id} className="rounded-lg border bg-muted/50 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-muted-foreground">Rule {idx + 1}</span>
                        {rules.length > 1 && (
                          <Button
                            variant="ghost"
                            size="xs"
                            className="text-red-400 hover:text-red-300"
                            onClick={() => removeRule(rule.id)}
                          >
                            Remove
                          </Button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Chapter *</Label>
                          <Select
                            value={rule.chapterId}
                            onValueChange={(v) => {
                              const ch = chapters.find((c) => c.id === v);
                              updateRule(rule.id, { chapterId: v ?? "", chapterName: ch?.name || "" });
                            }}
                          >
                            <SelectTrigger className="h-8 text-sm">
                              <SelectValue placeholder="Chapter" />
                            </SelectTrigger>
                            <SelectContent>
                              {chapters.map((ch) => (
                                <SelectItem key={ch.id} value={ch.id}>{taxLabel(ch.name, ch.questionCount)}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Type *</Label>
                          <Select
                            value={rule.questionType}
                            onValueChange={(v) => updateRule(rule.id, { questionType: v ?? "MCQ" })}
                          >
                            <SelectTrigger className="h-8 text-sm">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {["MCQ", "SHORT_ANSWER", "LONG_ANSWER", "TRUE_FALSE", "FILL_IN_THE_BLANK", "MATCH_THE_FOLLOWING", "CASE_STUDY"].map((t) => (
                                <SelectItem key={t} value={t}>{formatQuestionType(t)}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Count *</Label>
                          <Input
                            type="number"
                            min={1}
                            value={rule.count}
                            onChange={(e) => updateRule(rule.id, { count: Number(e.target.value) })}
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Marks Each *</Label>
                          <Input
                            type="number"
                            min={0.5}
                            step={0.5}
                            value={rule.marksEach}
                            onChange={(e) => updateRule(rule.id, { marksEach: Number(e.target.value) })}
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Negative Marks</Label>
                          <Input
                            type="number"
                            min={0}
                            step={0.25}
                            value={rule.negativeMarks}
                            onChange={(e) => updateRule(rule.id, { negativeMarks: Number(e.target.value) })}
                            className="h-8 text-sm"
                          />
                        </div>
                      </div>

                      {/* Difficulty distribution */}
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">
                          Difficulty Distribution (must sum to 100%)
                        </Label>
                        <div className="grid grid-cols-3 gap-2">
                          {(["easy", "medium", "hard"] as const).map((d) => (
                            <div key={d} className="flex items-center gap-2">
                              <span className={`text-xs capitalize ${
                                d === "easy" ? "text-emerald-400" : d === "hard" ? "text-red-400" : "text-amber-400"
                              }`}>
                                {d}
                              </span>
                              <Input
                                type="number"
                                min={0}
                                max={100}
                                value={rule.difficultyDistribution[d]}
                                onChange={(e) =>
                                  updateRule(rule.id, {
                                    difficultyDistribution: {
                                      ...rule.difficultyDistribution,
                                      [d]: Number(e.target.value),
                                    },
                                  })
                                }
                                className="h-8 w-20 text-sm"
                              />
                              <span className="text-xs text-muted-foreground">%</span>
                            </div>
                          ))}
                        </div>
                        {rule.difficultyDistribution.easy + rule.difficultyDistribution.medium + rule.difficultyDistribution.hard !== 100 && (
                          <p className="text-xs text-red-400">Must sum to 100%</p>
                        )}
                      </div>

                      {/* Rule subtotal */}
                <p className="text-xs text-muted-foreground">
                        Subtotal: {rule.count} × {rule.marksEach} = <span className="text-foreground font-medium">{rule.count * rule.marksEach} marks</span>
                      </p>
                    </div>
                  );
                })}

                {/* Blueprint summary */}
                <div className="rounded-lg border border-violet-500/20 bg-violet-500/10 p-4">
                  <p className="text-sm text-violet-300">
                    Auto-generated total: <span className="font-bold text-violet-200">{bpComputedTotal} marks</span>
                    {" "}from {rules.length} rule(s)
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ============ PREVIEW ============ */}
          <TabsContent value="preview" className="space-y-4 mt-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Paper Preview</CardTitle>
                <p className="text-xs text-muted-foreground">
                  Exactly how this will print. Don&apos;t like a question? Hit Replace.
                </p>
              </CardHeader>
              <CardContent>
                <PaperPreview
                  instructions={instructions}
                  headerConfig={headerConfig}
                  headerContext={headerContext}
                  logoUrl={paperDefaults.logoUrl}
                  pageConfig={pageConfig}
                  columns={pageConfig.columns}
                  sections={sections.map((s) => ({
                    id: s.id,
                    title: s.title,
                    instructions: s.instructions,
                    questions: s.questionIds
                      .map((id) => ({ key: id, question: questionDetails[id] }))
                      .filter((p): p is { key: string; question: QuestionListDTO } =>
                        Boolean(p.question)
                      ),
                  }))}
                  renderQuestionActions={(sectionId, pq) => (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      title="Replace this question"
                      onClick={() =>
                        setReplaceTarget({ sectionId, questionId: pq.question.id })
                      }
                    >
                      <Repeat2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Right: Customization sidebar + Submit */}
      <div className="space-y-6">
        <Card className="sticky top-6">
          <CardHeader>
            <CardTitle className="text-base">Paper Customization</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Heading Template</Label>
              <Select
                items={[
                  { value: "default", label: "School default header" },
                  ...templates.map((t) => ({ value: t.id, label: t.name })),
                ]}
                value={headerTemplateId || "default"}
                onValueChange={(v) => setHeaderTemplateId(v === "default" ? "" : typeof v === "string" ? v : "")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="School default header" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">School default header</SelectItem>
                  {templates.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="rounded-lg border bg-muted/30 p-3">
                <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
                  <Settings className="h-3.5 w-3.5" />
                  Pick any saved design — the same one prints on every export.
                </div>
                <HeaderRenderer
                  config={headerConfig}
                  context={headerContext}
                  logoUrl={paperDefaults.logoUrl}
                />
                <a
                  href="/dashboard/admin/settings"
                  className="mt-2 inline-block text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
                >
                  Save / edit templates in Settings →
                </a>
              </div>
            </div>
            <Separator />
            <div className="space-y-2">
              <Label>Exam Sets</Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={1}
                  max={MAX_SETS}
                  value={setCount}
                  onChange={(e) => setSetCount(normalizeSetCount(e.target.value))}
                  className="h-8 w-20 text-sm"
                />
                <span className="text-xs text-muted-foreground">
                  Set {setCount > 1 ? `A – ${SET_LABELS[setCount - 1]}` : "A"}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {setCount > 1
                  ? `${setCount} sets are printed in one file. Sets B onward reshuffle the question order and the MCQ options, and each set gets its own answer key, solution and OMR sheet.`
                  : "One set. Raise this to print Set A / Set B … with reshuffled questions and options."}
              </p>
            </div>
            <Separator />
            <div className="space-y-2">
              <Label>Page Layout (PDF &amp; Word)</Label>
              <PageSettingsEditor value={pageConfig} onChange={setPageConfig} />
            </div>
            <Separator />
            <div className="space-y-2">
              <Label>Watermark Text</Label>
              <Input
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                placeholder="e.g., CONFIDENTIAL"
                className="text-sm"
              />
            </div>

            <Separator />

            {/* Summary */}
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Mode</span>
                <Badge variant="outline" className={mode === "manual" ? "border-primary/30 text-primary" : "border-violet-500/30 text-violet-400"}>
                  {mode === "manual" ? "Manual" : "Blueprint"}
                </Badge>
              </div>
              {mode === "manual" && (
                <>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Sections</span>
                    <span className="text-foreground">{sections.length}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Total Questions</span>
                    <span className="text-foreground">{sections.reduce((s, sec) => s + sec.questionIds.length, 0)}</span>
                  </div>
                </>
              )}
              {mode === "blueprint" && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Blueprint Total</span>
                  <span className="text-foreground">{bpComputedTotal} marks</span>
                </div>
              )}
              <div className="flex justify-between text-muted-foreground">
                <span>Target Marks</span>
                <span className="text-foreground">{totalMarks || "—"}</span>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <Button
                className="w-full gap-2 bg-gradient-to-r from-primary to-indigo-600 hover:from-primary/90 hover:to-indigo-600/90 shadow-md font-semibold text-white"
                onClick={() => void handleSaveAndNext("next")}
                disabled={isPending || isSavingAction || !title}
              >
                {isSavingAction ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Saving Paper...
                  </>
                ) : (
                  <>
                    Next Step <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                className="w-full gap-2 border-border/80 hover:bg-muted/60"
                onClick={() => void handleSaveAndNext("save")}
                disabled={isPending || isSavingAction || !title}
              >
                <Save className="h-4 w-4" /> Save Paper
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <ReplaceQuestionDialog
        open={!!replaceTarget}
        onOpenChange={(open) => {
          if (!open) setReplaceTarget(null);
        }}
        current={replaceTarget ? (questionDetails[replaceTarget.questionId] ?? null) : null}
        excludeIds={[...allSelectedIds]}
        onSelect={applyReplacement}
      />

      {/* ============ NEXT STEPS MODAL (3 OPTIONS) ============ */}
      <Dialog open={nextStepsOpen} onOpenChange={setNextStepsOpen}>
        <DialogContent className="sm:max-w-2xl p-0 overflow-hidden border-border/80 shadow-2xl">
          <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-indigo-500/10 p-6 border-b border-border/60">
            <DialogHeader>
              <div className="flex items-center gap-2 mb-1">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/20 text-primary">
                  <CheckCircle2 className="h-4 w-4" />
                </span>
                <Badge variant="outline" className="bg-background/80 text-primary font-medium text-xs">
                  Paper Saved Successfully
                </Badge>
              </div>
              <DialogTitle className="text-xl sm:text-2xl font-bold tracking-tight">
                What would you like to do next?
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground mt-1">
                <span className="font-semibold text-foreground">{title || "Your Exam Paper"}</span> has been saved.
                Choose any of the 3 actions below:
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="p-6 space-y-4">
            {/* Option 1: PDF */}
            <div className="group relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-border/70 hover:border-red-500/50 bg-card hover:bg-red-500/[0.02] transition-all">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-red-500 group-hover:scale-105 transition-transform">
                  <Download className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-red-500 px-1.5 py-0.5 rounded bg-red-500/10">OPTION 1</span>
                    <h4 className="font-semibold text-foreground text-base">Generate Complete Paper PDF</h4>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Download complete print-ready PDF containing all sections, questions, mathematical formulas, header branding, and answer key.
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                className="w-full sm:w-auto shrink-0 border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 gap-2 font-medium"
                onClick={() => void handleDownloadPdf()}
                disabled={downloadingPdf}
              >
                {downloadingPdf ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Generating...
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" /> Download PDF
                  </>
                )}
              </Button>
            </div>

            {/* Option 2: Online Mock Tests */}
            <div className="group relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-border/70 hover:border-emerald-500/50 bg-card hover:bg-emerald-500/[0.02] transition-all">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500 group-hover:scale-105 transition-transform">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-emerald-500 px-1.5 py-0.5 rounded bg-emerald-500/10">OPTION 2</span>
                    <h4 className="font-semibold text-foreground text-base">Create Online Mock Tests for Students</h4>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Instantly publish paper and assign as a timed online CBT mock exam to classes with automated grading, negative marking, and student analytics.
                  </p>
                </div>
              </div>
              <Button
                className="w-full sm:w-auto shrink-0 bg-emerald-600 hover:bg-emerald-700 text-white gap-2 font-medium shadow-sm"
                onClick={() => void handleCreateOnlineMockTest()}
                disabled={creatingMockTest}
              >
                {creatingMockTest ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Publishing...
                  </>
                ) : (
                  <>
                    Create Mock Test <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </div>

            {/* Option 3: PPT Presentation */}
            <div className="group relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-border/70 hover:border-amber-500/50 bg-card hover:bg-amber-500/[0.02] transition-all">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500 group-hover:scale-105 transition-transform">
                  <Presentation className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-amber-500 px-1.5 py-0.5 rounded bg-amber-500/10">OPTION 3</span>
                    <h4 className="font-semibold text-foreground text-base">Create PPT of Selected Questions</h4>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Export high-quality 16:9 widescreen PowerPoint deck (.pptx) formatted for classroom projectors & smartboards with question cards, option choices, and answer reveal slides.
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                className="w-full sm:w-auto shrink-0 border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 gap-2 font-medium"
                onClick={() => void handleGeneratePpt()}
                disabled={generatingPpt}
              >
                {generatingPpt ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Exporting...
                  </>
                ) : (
                  <>
                    <Presentation className="h-4 w-4" /> Download PPT
                  </>
                )}
              </Button>
            </div>
          </div>

          <DialogFooter className="bg-muted/40 px-6 py-3 border-t border-border/60 flex items-center justify-between sm:justify-between">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setNextStepsOpen(false)}
            >
              Continue Editing
            </Button>
            {createdPaperId && (
              <Button
                variant="default"
                size="sm"
                className="gap-1.5"
                onClick={() => router.push(`/dashboard/papers/${createdPaperId}`)}
              >
                View Paper Details <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
    </div>
  );
}

