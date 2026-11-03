"use client";

import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  Bookmark,
  ArrowRight,
  ArrowLeft,
  Loader2,
  CheckCircle2,
  Sparkles,
  Presentation,
  Monitor,
  Laptop,
  BrainCircuit,
  Download,
  AlertCircle,
  HelpCircle,
  Edit2,
  Check,
  Layers,
  Award,
  BookOpen,
  Calendar,
  Clock,
  Printer,
  ChevronDown,
  ChevronUp,
  KeyRound,
  Lightbulb,
  ScanLine,
  History,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { KaTeXRenderer } from "@/components/shared/katex-text";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  getSelectedQuestionsDetailsAction,
  saveWizardDraftPaper,
  publishPaper,
  type QuestionReviewDetailDTO,
} from "../actions";
import { downloadPaperPptx, type PptxSectionItem } from "@/lib/paper-pptx-export";
import { downloadPaperExport } from "@/lib/paper-export-client";
import { DEFAULT_PAGE_CONFIG, type PageConfig, type PaperWizardState, type VidyadhishTableHeaderState, type CustomExamConfig } from "@/lib/paper-page";
import { buildVidyadhishHeaderConfig } from "@/lib/paper-header";
import type { BrandingHeaderState } from "./pdf-page-setup-step";
import type { CreationMode } from "./creation-mode-step";
import { setLabel, normalizeSetCount } from "@/lib/paper-sets";
import type { PaperDocumentType } from "@/lib/paper-document";

interface FinalReviewStepProps {
  paperId?: string;
  initialTitle?: string;
  initialSetCount?: number;
  examId?: string;
  selectedExamName?: string;
  selectedLanguages: string[];
  selectedLanguagesSummary?: string;
  selectedModeName?: string;
  selectedMode?: CreationMode;
  customExamConfig?: CustomExamConfig;
  selectedQuestionsMap: Record<string, string[]>; // subjectCode -> questionId[]
  selectedRandomChapters?: string[];
  selectedRandomTopics?: string[];
  randomQuestionsCountMap?: Record<string, number>;
  pageConfig?: PageConfig;
  branding?: BrandingHeaderState;
  headerStyle?: "vidyadhish" | "simple";
  vidyadhishHeader?: VidyadhishTableHeaderState;
  examInstructions?: string;
  schoolHeader?: string;
  headerTemplateId?: string | null;
  onBack: () => void;
  onPaperSaved?: (savedId: string) => void;
}

export function FinalReviewStep({
  paperId,
  initialTitle,
  initialSetCount,
  examId = "jee-main",
  selectedExamName = "JEE-Mains",
  selectedLanguages,
  selectedLanguagesSummary = "Gujarati",
  selectedModeName = "Manual",
  selectedMode = "manual",
  customExamConfig,
  selectedQuestionsMap,
  selectedRandomChapters = [],
  selectedRandomTopics = [],
  randomQuestionsCountMap,
  pageConfig,
  branding,
  headerStyle = "vidyadhish",
  vidyadhishHeader,
  examInstructions,
  schoolHeader,
  headerTemplateId,
  onBack,
  onPaperSaved,
}: FinalReviewStepProps) {
  const router = useRouter();

  // Paper Title State
  const defaultTitle =
    examId === "custom" && customExamConfig
      ? `${customExamConfig.classLevelName ? `${customExamConfig.classLevelName} ` : ""}${customExamConfig.testType || "Custom Exam"} Paper (${selectedLanguagesSummary})`
      : `${selectedExamName} Examination Paper (${selectedLanguagesSummary})`;
  const [paperTitle, setPaperTitle] = useState(initialTitle || defaultTitle);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [tempTitle, setTempTitle] = useState(initialTitle || defaultTitle);

  // Paper Set Count State: 0 = Original master paper (single set, no shuffle, no set badge)
  // 2, 3, 4 ... = Multiple shuffled sets (Set A, Set B, ...)
  const [setCount, setSetCount] = useState<number>(() => {
    if (initialSetCount !== undefined) {
      return initialSetCount > 1 ? initialSetCount : 0;
    }
    return 0; // Default 0 means original master question paper
  });

  // Selected specific set index for export (null = All Sets Combined, 0 = Set A, 1 = Set B, etc.)
  const [activeSetIndex, setActiveSetIndex] = useState<number | null>(null);

  // Loaded questions list
  const [questions, setQuestions] = useState<QuestionReviewDetailDTO[]>([]);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(true);

  // Screen mode: false = Step 5 Review (Save / Next), true = Next Actions (PDF, Mock Test, PPT)
  const [showOptionsView, setShowOptionsView] = useState(false);

  // Pending actions
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportingDocType, setExportingDocType] = useState<PaperDocumentType | null>(null);
  const [isExportingPpt, setIsExportingPpt] = useState(false);

  // Cached saved paperId if saved in background for export
  const [savedPaperId, setSavedPaperId] = useState<string | null>(paperId ?? null);

  // NTA Modal Preview State
  const [showNtaModal, setShowNtaModal] = useState(false);

  // Accordion toggle for question preview list
  const [showQuestionsList, setShowQuestionsList] = useState(true);

  // Collect all unique question IDs
  const allQuestionIds = Object.values(selectedQuestionsMap).flat();

  // Fetch question details on mount
  useEffect(() => {
    let isMounted = true;
    setIsLoadingQuestions(true);

    getSelectedQuestionsDetailsAction(allQuestionIds)
      .then((data) => {
        if (isMounted) {
          setQuestions(data);
        }
      })
      .catch((err) => {
        console.error("Failed to load questions for Step 5:", err);
      })
      .finally(() => {
        if (isMounted) setIsLoadingQuestions(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Compute total marks
  const totalMarks = questions.reduce((sum, q) => sum + (q.marks || 4), 0);
  const totalQuestionsCount = questions.length;

  // Build subject-wise question groups
  const subjectGroups: Record<
    string,
    { title: string; count: number; marks: number; questions: QuestionReviewDetailDTO[] }
  > = {};

  for (const q of questions) {
    const key = q.subjectName || "General";
    if (!subjectGroups[key]) {
      subjectGroups[key] = {
        title: key,
        count: 0,
        marks: 0,
        questions: [],
      };
    }
    subjectGroups[key].count += 1;
    subjectGroups[key].marks += q.marks || 4;
    subjectGroups[key].questions.push(q);
  }

  // ─────────────────────────────────────────────────────────────
  // Action: Save Paper (Stores paper in database as DRAFT or PUBLISHED)
  // ─────────────────────────────────────────────────────────────
  async function handleSavePaper(redirectToPapers = true, andPublish = false): Promise<string | null> {
    setIsSavingDraft(true);
    try {
      // Build sections payload
      const sections = Object.entries(selectedQuestionsMap)
        .filter(([_, ids]) => ids.length > 0)
        .map(([subjectCode, ids]) => ({
          title: `Section - ${subjectCode.toUpperCase()}`,
          subjectCode,
          questionIds: ids,
        }));

      // Fallback if sections empty
      if (sections.length === 0 && allQuestionIds.length > 0) {
        sections.push({
          title: "Section A",
          subjectCode: "GENERAL",
          questionIds: allQuestionIds,
        });
      }

      const isVidyadhish = headerStyle === "vidyadhish";
      const effectiveHeaderConfig = isVidyadhish && vidyadhishHeader
        ? buildVidyadhishHeaderConfig(vidyadhishHeader)
        : null;

      const wizardState: PaperWizardState = {
        examId: examId as any,
        languages: selectedLanguages,
        mode: selectedMode,
        customExamConfig,
        randomChapters: selectedRandomChapters,
        randomTopics: selectedRandomTopics,
        randomQuestionsCountMap,
        selectedQuestionsMap,
        setCount: setCount === 0 ? 0 : setCount,
        headerStyle,
        vidyadhishHeader,
        branding,
        headerTemplateId: isVidyadhish ? null : (headerTemplateId ?? null),
        examInstructions,
      };

      const updatedPageConfig: PageConfig = {
        ...(pageConfig ?? DEFAULT_PAGE_CONFIG),
        wizardState,
      };

      const effectivePaperId = paperId || savedPaperId || undefined;

      const res = await saveWizardDraftPaper({
        paperId: effectivePaperId,
        title: paperTitle,
        examId,
        languages: selectedLanguages,
        mode: selectedMode,
        totalMarks,
        sections,
        instructions: examInstructions,
        schoolHeader,
        headerTemplateId: isVidyadhish ? null : (headerTemplateId ?? null),
        headerConfig: effectiveHeaderConfig,
        pageConfig: updatedPageConfig,
        setCount: setCount === 0 ? 1 : setCount,
        wizardState,
      });

      if (res.success && res.paperId) {
        if (typeof window !== "undefined") {
          try {
            sessionStorage.removeItem("vdvs_paper_wizard_draft_new");
            if (paperId) sessionStorage.removeItem(`vdvs_paper_wizard_draft_${paperId}`);
            sessionStorage.removeItem(`vdvs_paper_wizard_draft_${res.paperId}`);
            const url = new URL(window.location.href);
            url.searchParams.delete("step");
            window.history.replaceState(null, "", url.pathname + (url.search ? url.search : ""));
          } catch (e) {
            // ignore
          }
        }
        if (onPaperSaved) {
          onPaperSaved(res.paperId);
        }
        setSavedPaperId(res.paperId);

        if (andPublish) {
          const pubRes = await publishPaper(res.paperId);
          if (!pubRes.success) {
            toast.error(pubRes.error || "Paper saved as draft, but could not be published.");
          } else {
            toast.success("Paper generated and published successfully!");
          }
        } else {
          toast.success(
            effectivePaperId
              ? "Paper updated successfully!"
              : "Paper generated and stored as unpublished paper!"
          );
        }

        if (redirectToPapers) {
          router.push("/dashboard/papers");
        }
        return res.paperId;
      } else {
        toast.error(res.error || "Failed to save paper.");
        return null;
      }
    } catch (err: any) {
      console.error("Save paper error:", err);
      toast.error(err?.message || "An error occurred while saving the paper.");
      return null;
    } finally {
      setIsSavingDraft(false);
    }
  }

  // ─────────────────────────────────────────────────────────────
  // Action 1 under Next: Generate Paper & Documents PDF
  // ─────────────────────────────────────────────────────────────
  async function handleGeneratePdf(
    documentType: PaperDocumentType = "paper",
    targetSetIndex?: number | null
  ) {
    setIsExportingPdf(true);
    setExportingDocType(documentType);
    const chosenSetIndex = targetSetIndex !== undefined ? targetSetIndex : activeSetIndex;
    const isSingleSet = chosenSetIndex !== null && chosenSetIndex !== undefined;
    const setSuffix = isSingleSet ? ` (Set ${setLabel(chosenSetIndex)})` : setCount > 1 ? ` (${setCount} Sets)` : "";

    const docLabel =
      documentType === "paper"
        ? `Question Paper${setSuffix}`
        : documentType === "answer-key"
          ? `Answer Key${setSuffix}`
          : documentType === "solution"
            ? `Solution${setSuffix}`
            : `OMR Sheet${setSuffix}`;

    try {
      // Must ensure paper is saved in database first
      let paperId = savedPaperId;
      if (!paperId) {
        toast.info(`Preparing paper draft for ${docLabel} generation...`);
        paperId = await handleSavePaper(false);
      }

      if (!paperId) {
        toast.error(`Could not prepare paper for ${docLabel} export.`);
        return;
      }

      toast.info(`Generating ${docLabel} PDF with mathematical formulas...`);
      await downloadPaperExport({
        paperId,
        paperTitle,
        documentType,
        format: "pdf",
        includeAnswerKey: false, // Student question paper never includes inline answers
        pageOverrides: pageConfig,
        setCount: setCount === 0 ? 1 : setCount,
        setIndex: isSingleSet ? chosenSetIndex : undefined,
      });

      toast.success(`${docLabel} PDF downloaded successfully!`);
    } catch (err: any) {
      console.error(`Generate ${docLabel} PDF error:`, err);
      toast.error(err?.message || `Failed to generate ${docLabel} PDF.`);
    } finally {
      setIsExportingPdf(false);
      setExportingDocType(null);
    }
  }

  // ─────────────────────────────────────────────────────────────
  // Action 3 under Next: Create PPT of Selected Questions
  // ─────────────────────────────────────────────────────────────
  async function handleGeneratePpt() {
    setIsExportingPpt(true);
    try {
      toast.info("Creating PowerPoint presentation slides...");

      // Transform questions into PPT section format
      const sections: PptxSectionItem[] = Object.entries(subjectGroups).map(
        ([title, group]) => ({
          title,
          questions: group.questions.map((q) => {
            const parsedOptions =
              typeof q.options === "object" && q.options !== null
                ? (q.options as any)
                : null;

            return {
              id: q.id,
              code: q.code,
              questionText: q.questionText,
              questionType: q.questionType,
              marks: q.marks,
              options: parsedOptions,
              answerKey: q.answerKey,
              explanation: q.explanation,
            };
          }),
        })
      );

      await downloadPaperPptx({
        title: paperTitle,
        examName: selectedExamName,
        totalMarks,
        duration: 180,
        sections,
        includeSolutionSlides: true,
      });

      toast.success("PowerPoint presentation slides (.pptx) downloaded!");
    } catch (err: any) {
      console.error("Generate PPT error:", err);
      toast.error(err?.message || "Failed to create presentation slides.");
    } finally {
      setIsExportingPpt(false);
    }
  }

  // ─────────────────────────────────────────────────────────────
  // Render: Options View (When User Clicked "Next")
  // ─────────────────────────────────────────────────────────────
  if (showOptionsView) {
    return (
      <div className="space-y-8 animate-in fade-in duration-300">
        {/* Navigation back to review */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-border/60">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                7
              </span>
              <span className="text-xs font-semibold text-primary uppercase tracking-wider">
                Step 7: Final Actions
              </span>
            </div>
            <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground">
              Choose an Option for your Paper
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Select how you want to use your generated paper ({totalQuestionsCount} Questions • {totalMarks} Marks)
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowOptionsView(false)}
            className="self-start sm:self-auto gap-2 cursor-pointer font-medium"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Paper Review</span>
          </Button>
        </div>

        {/* 3 Options Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* OPTION 1: Generate Complete Paper PDF */}
          <div
            id="card-generate-pdf"
            className="group relative flex flex-col justify-between rounded-2xl border-2 border-border/80 bg-card/70 p-6 shadow-sm hover:border-primary/60 hover:shadow-md transition-all duration-300"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 shadow-inner">
                  <FileText className="h-6 w-6" />
                </div>
                <Badge
                  variant="outline"
                  className="bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30 text-[11px] font-bold"
                >
                  Print Ready PDF
                </Badge>
              </div>

              <div>
                <h3 className="font-heading text-lg font-bold text-foreground group-hover:text-primary transition-colors">
                  1. Generate Complete Paper PDF
                </h3>
                <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                  Download high-resolution, print-ready examination paper PDF (clean student copy without answers), separate answer keys, detailed solutions, and OMR sheets.
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-border/50 text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  <span>Exact exam layout (Question paper only, no answers)</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  <span>Gujarati Unicode fonts & formulas</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  <span>Separate Answer Key, Solution & OMR generation</span>
                </div>
              </div>
            </div>

            <div className="pt-6 mt-4 space-y-2.5">
              {/* If multiple sets configured, show set selector tabs */}
              {setCount >= 2 && (
                <div className="space-y-1.5 pb-2 border-b border-border/50">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-foreground">Select Set for Export:</span>
                    <span className="text-muted-foreground font-mono text-[10px]">
                      {activeSetIndex === null ? `All Sets (A-${setLabel(setCount - 1)})` : `Set ${setLabel(activeSetIndex)} only`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      id="export-set-all-btn"
                      onClick={() => setActiveSetIndex(null)}
                      className={cn(
                        "px-2.5 py-1 rounded-md text-xs font-bold transition-all cursor-pointer border",
                        activeSetIndex === null
                          ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                          : "bg-muted/40 hover:bg-muted text-muted-foreground border-border/70"
                      )}
                    >
                      All Sets ({setCount})
                    </button>
                    {Array.from({ length: setCount }).map((_, i) => (
                      <button
                        key={i}
                        type="button"
                        id={`export-set-${setLabel(i)}-btn`}
                        onClick={() => setActiveSetIndex(i)}
                        className={cn(
                          "px-2 py-1 rounded-md text-xs font-bold transition-all cursor-pointer border",
                          activeSetIndex === i
                            ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                            : "bg-muted/40 hover:bg-muted text-muted-foreground border-border/70"
                        )}
                      >
                        Set {setLabel(i)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <Button
                id="btn-download-pdf"
                size="lg"
                disabled={isExportingPdf || isSavingDraft}
                onClick={() => handleGeneratePdf("paper")}
                className="w-full gap-2 cursor-pointer font-bold shadow-md hover:shadow-lg transition-all"
              >
                {isExportingPdf && (exportingDocType === "paper" || !exportingDocType) ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Generating {activeSetIndex !== null ? `Set ${setLabel(activeSetIndex)} ` : ""}Paper PDF...</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    <span>
                      {setCount >= 2
                        ? activeSetIndex === null
                          ? `Download All Sets PDF (${setCount} Sets)`
                          : `Download Set ${setLabel(activeSetIndex)} PDF`
                        : "Download Paper PDF"}
                    </span>
                  </>
                )}
              </Button>

              {/* Quick actions for Answer Key, Solution, and OMR Sheet */}
              <div className="grid grid-cols-3 gap-2">
                <Button
                  id="btn-download-answer-key"
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isExportingPdf || isSavingDraft}
                  onClick={() => handleGeneratePdf("answer-key")}
                  title={
                    setCount >= 2
                      ? activeSetIndex === null
                        ? "Download Answer Keys for All Sets"
                        : `Download Answer Key for Set ${setLabel(activeSetIndex)}`
                      : "Download Answer Key PDF"
                  }
                  className="gap-1 text-xs font-semibold cursor-pointer border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 px-2"
                >
                  {isExportingPdf && exportingDocType === "answer-key" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <KeyRound className="h-3.5 w-3.5" />
                  )}
                  <span className="truncate">
                    {setCount >= 2
                      ? activeSetIndex === null
                        ? "All Keys"
                        : `Set ${setLabel(activeSetIndex)} Key`
                      : "Answer Key"}
                  </span>
                </Button>

                <Button
                  id="btn-download-solution"
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isExportingPdf || isSavingDraft}
                  onClick={() => handleGeneratePdf("solution")}
                  title={
                    setCount >= 2
                      ? activeSetIndex === null
                        ? "Download Solutions for All Sets"
                        : `Download Solution for Set ${setLabel(activeSetIndex)}`
                      : "Download Solution PDF (With Explanations)"
                  }
                  className="gap-1 text-xs font-semibold cursor-pointer border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 px-2"
                >
                  {isExportingPdf && exportingDocType === "solution" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Lightbulb className="h-3.5 w-3.5" />
                  )}
                  <span className="truncate">
                    {setCount >= 2
                      ? activeSetIndex === null
                        ? "All Sol"
                        : `Set ${setLabel(activeSetIndex)} Sol`
                      : "Solution"}
                  </span>
                </Button>

                <Button
                  id="btn-download-omr"
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isExportingPdf || isSavingDraft}
                  onClick={() => handleGeneratePdf("omr")}
                  title={
                    setCount >= 2
                      ? activeSetIndex === null
                        ? "Download OMR Bubble Sheets for All Sets"
                        : `Download OMR Sheet for Set ${setLabel(activeSetIndex)}`
                      : "Download OMR Bubble Sheet PDF"
                  }
                  className="gap-1 text-xs font-semibold cursor-pointer border-purple-500/30 text-purple-600 dark:text-purple-400 hover:bg-purple-500/10 px-2"
                >
                  {isExportingPdf && exportingDocType === "omr" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ScanLine className="h-3.5 w-3.5" />
                  )}
                  <span className="truncate">
                    {setCount >= 2
                      ? activeSetIndex === null
                        ? "All OMR"
                        : `Set ${setLabel(activeSetIndex)} OMR`
                      : "OMR"}
                  </span>
                </Button>
              </div>
            </div>
          </div>

          {/* OPTION 2: Create Online Mock Test for Students (Exact NTA Pattern) */}
          <div
            id="card-online-mock-test"
            className="group relative flex flex-col justify-between rounded-2xl border-2 border-violet-500/30 bg-gradient-to-b from-card/80 via-violet-500/5 to-card/60 p-6 shadow-sm hover:border-violet-500/60 hover:shadow-md transition-all duration-300"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-600 dark:text-violet-400 border border-violet-500/30 shadow-inner">
                  <Monitor className="h-6 w-6" />
                </div>
                <Badge
                  variant="outline"
                  className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 text-[11px] font-bold animate-pulse"
                >
                  Developing in Future
                </Badge>
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-heading text-lg font-bold text-foreground group-hover:text-violet-500 transition-colors">
                    2. Create Online Mock Test
                  </h3>
                </div>
                <div className="text-xs font-semibold text-violet-600 dark:text-violet-400 mt-0.5">
                  Exact NTA Pattern for Students
                </div>
                <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                  Interactive Computer Based Test (CBT) platform matching the exact National Testing Agency (NTA) JEE/NEET interface with countdown timer, question palette, and instant scorecards.
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-border/50 text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-violet-500 shrink-0" />
                  <span>Official NTA screen & question palette</span>
                </div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-violet-500 shrink-0" />
                  <span>Real-time countdown timer & auto-save</span>
                </div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-violet-500 shrink-0" />
                  <span>Instant student result analytics</span>
                </div>
              </div>
            </div>

            <div className="pt-6 mt-4">
              <Button
                id="btn-mock-test-info"
                variant="outline"
                size="lg"
                onClick={() => setShowNtaModal(true)}
                className="w-full gap-2 cursor-pointer font-bold border-violet-500/40 text-violet-600 dark:text-violet-400 hover:bg-violet-500/10"
              >
                <BrainCircuit className="h-4 w-4" />
                <span>NTA Pattern (Coming Soon)</span>
              </Button>
            </div>
          </div>

          {/* OPTION 3: Create PPT of Selected Questions */}
          <div
            id="card-create-ppt"
            className="group relative flex flex-col justify-between rounded-2xl border-2 border-border/80 bg-card/70 p-6 shadow-sm hover:border-amber-500/60 hover:shadow-md transition-all duration-300"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shadow-inner">
                  <Presentation className="h-6 w-6" />
                </div>
                <Badge
                  variant="outline"
                  className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 text-[11px] font-bold"
                >
                  Classroom Slides
                </Badge>
              </div>

              <div>
                <h3 className="font-heading text-lg font-bold text-foreground group-hover:text-amber-500 transition-colors">
                  3. Create PPT of Selected Questions
                </h3>
                <div className="text-xs font-semibold text-amber-600 dark:text-amber-400 mt-0.5">
                  Presentation slides for classroom teaching
                </div>
                <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                  Download high-resolution 16:9 widescreen PowerPoint presentation slides for smartboards, interactive panels, and projector-based classroom teaching.
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-border/50 text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                  <span>16:9 widescreen format for smart boards</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                  <span>One question per slide with clear options</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                  <span>Solution slides included for teaching</span>
                </div>
              </div>
            </div>

            <div className="pt-6 mt-4">
              <Button
                id="btn-download-pptx"
                size="lg"
                disabled={isExportingPpt}
                onClick={handleGeneratePpt}
                className="w-full gap-2 cursor-pointer font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-md hover:shadow-lg transition-all"
              >
                {isExportingPpt ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Preparing Slides...</span>
                  </>
                ) : (
                  <>
                    <Presentation className="h-4 w-4" />
                    <span>Download PPTX Slides</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>

        {/* Secondary option to return to listing as saved paper */}
        <div className="rounded-2xl border border-dashed border-border/80 bg-card/40 p-5 text-center flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-left">
            <h4 className="text-sm font-bold text-foreground">Done exploring options?</h4>
            <p className="text-xs text-muted-foreground">
              You can save this paper in your draft repository and manage it at any time.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              id="btn-save-draft-from-options"
              variant="outline"
              size="sm"
              disabled={isSavingDraft}
              onClick={() => handleSavePaper(true, false)}
              className="gap-2 cursor-pointer font-semibold shrink-0"
            >
              {isSavingDraft ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Bookmark className="h-4 w-4 text-primary" />
              )}
              <span>{paperId ? "Update Draft & Go to Listing" : "Save Draft & Go to Listing"}</span>
            </Button>

            <Button
              id="btn-publish-from-options"
              variant="outline"
              size="sm"
              disabled={isSavingDraft}
              onClick={() => handleSavePaper(true, true)}
              className="gap-2 cursor-pointer font-semibold shrink-0 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
            >
              {isSavingDraft ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>Publish & Go to Listing</span>
            </Button>
          </div>
        </div>

        {/* NTA Modal Information Dialog */}
        {showNtaModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
            <div className="relative w-full max-w-lg rounded-3xl border border-violet-500/30 bg-card p-6 shadow-2xl space-y-5">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-600 dark:text-violet-400 border border-violet-500/30">
                  <Laptop className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-heading text-lg font-bold text-foreground">
                    Online Mock Test (Exact NTA Pattern)
                  </h3>
                  <Badge variant="outline" className="bg-amber-500/15 text-amber-600 border-amber-500/30 text-[10px] font-bold">
                    Developing in Future
                  </Badge>
                </div>
              </div>

              <div className="rounded-2xl border border-border/60 bg-muted/30 p-4 text-xs space-y-2.5 text-muted-foreground leading-relaxed">
                <p className="text-foreground font-semibold">
                  This feature is currently under active development as part of the student testing platform:
                </p>
                <div className="flex items-start gap-2">
                  <span className="text-violet-500 font-bold">•</span>
                  <span><strong>Official NTA Exam Environment:</strong> Student interface replicating the actual JEE / NEET / GUJCET screen layout.</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-violet-500 font-bold">•</span>
                  <span><strong>Question Palette:</strong> Color-coded status markers (Answered, Not Answered, Marked for Review).</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-violet-500 font-bold">•</span>
                  <span><strong>Live Timers:</strong> Subject-wise countdown timer with auto-submit upon expiry.</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-violet-500 font-bold">•</span>
                  <span><strong>Analytics & Rank:</strong> Instant accuracy breakdown, speed metrics, and percentile estimations.</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  size="sm"
                  onClick={() => setShowNtaModal(false)}
                  className="cursor-pointer font-bold"
                >
                  Understood
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // Render: Main Step 5 Review (Save Paper & Next Options)
  // ─────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Step Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-border/60">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
              7
            </span>
            <span className="text-xs font-semibold text-primary uppercase tracking-wider">
              Step 7: Final Step
            </span>
          </div>
          <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground">
            Paper Summary & Review
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Review your paper details, total marks, and questions before saving or choosing next actions.
          </p>
        </div>

        {/* Action Header Pills */}
        <div className="flex items-center gap-2 shrink-0">
          <Badge variant="outline" className="text-xs py-1 px-3 bg-primary/10 text-primary border-primary/20 font-bold">
            {totalQuestionsCount} Questions
          </Badge>
          <Badge variant="outline" className="text-xs py-1 px-3 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 font-bold">
            {totalMarks} Total Marks
          </Badge>
        </div>
      </div>

      {/* Editable Paper Title Card */}
      <div className="rounded-2xl border border-border/70 bg-card/80 p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
            Paper Title
          </span>
          {!isEditingTitle ? (
            <button
              type="button"
              id="btn-edit-title"
              onClick={() => {
                setTempTitle(paperTitle);
                setIsEditingTitle(true);
              }}
              className="flex items-center gap-1.5 text-xs font-medium text-primary hover:underline cursor-pointer"
            >
              <Edit2 className="h-3.5 w-3.5" />
              <span>Edit Title</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setIsEditingTitle(false)}
                className="h-7 px-2 text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                id="btn-save-title"
                onClick={() => {
                  setPaperTitle(tempTitle.trim() || defaultTitle);
                  setIsEditingTitle(false);
                }}
                className="h-7 px-2.5 text-xs gap-1 cursor-pointer font-bold"
              >
                <Check className="h-3 w-3" />
                <span>Save</span>
              </Button>
            </div>
          )}
        </div>

        {!isEditingTitle ? (
          <h3 className="font-heading text-xl font-bold text-foreground">
            {paperTitle}
          </h3>
        ) : (
          <Input
            id="paper-title-input"
            value={tempTitle}
            onChange={(e) => setTempTitle(e.target.value)}
            className="text-base font-medium h-10"
            placeholder="Enter custom paper title..."
            autoFocus
          />
        )}
      </div>

      {/* Meta Specifications Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5">
          <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
            Exam Pattern
          </span>
          <span className="font-bold text-sm text-foreground mt-1 block">
            {selectedExamName}
          </span>
        </div>

        <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5">
          <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
            Language / Medium
          </span>
          <span className="font-bold text-sm text-foreground mt-1 block">
            {selectedLanguagesSummary}
          </span>
        </div>

        <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5">
          <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
            Creation Mode
          </span>
          <span className="font-bold text-sm text-foreground mt-1 block">
            {selectedModeName}
          </span>
        </div>

        <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5">
          <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
            Status
          </span>
          <div className="flex items-center gap-1.5 mt-1">
            <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
            <span className="font-bold text-sm text-amber-600 dark:text-amber-400">
              Unpublished (Draft)
            </span>
          </div>
        </div>
      </div>

      {/* PDF Layout & Branding Summary Card */}
      {pageConfig && (
        <div className="rounded-2xl border border-border/70 bg-card/60 p-4 space-y-2.5">
          <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
            PDF Layout & Branding Settings
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl border border-border/50 bg-background/50 space-y-0.5">
              <span className="text-[11px] text-muted-foreground block">Columns Layout</span>
              <span className="font-bold text-foreground">
                {pageConfig.columns === 2 ? "Two Columns (Vertical Divider)" : "Single Column"}
              </span>
            </div>
            <div className="p-3 rounded-xl border border-border/50 bg-background/50 space-y-0.5">
              <span className="text-[11px] text-muted-foreground block">Page Border</span>
              <span className="font-bold text-foreground">
                {pageConfig.showBorder ? "1px Solid Rounded (8px)" : "None"}
              </span>
            </div>
            <div className="p-3 rounded-xl border border-border/50 bg-background/50 space-y-0.5">
              <span className="text-[11px] text-muted-foreground block">Margins & Padding</span>
              <span className="font-bold text-foreground">
                {pageConfig.margins.top}mm / {pageConfig.contentPadding ?? 12}px
              </span>
            </div>
            <div className="p-3 rounded-xl border border-border/50 bg-background/50 space-y-0.5">
              <span className="text-[11px] text-muted-foreground block">Footer Custom Note</span>
              <span className="font-bold text-foreground truncate block">
                {pageConfig.customFooter || "None"}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Question Paper Sets Configuration Card */}
      <div
        id="card-paper-sets-config"
        className="rounded-2xl border border-indigo-500/30 bg-gradient-to-b from-card/90 via-indigo-500/5 to-card/70 p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-heading text-base font-bold text-foreground">
                Question Paper Sets (Anti-Cheating Shuffled Sets)
              </h3>
              <p className="text-xs text-muted-foreground">
                Decide how many sets to generate. If set to 0, generates the original master question paper.
              </p>
            </div>
          </div>

          {/* Quick Choice Buttons */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {[0, 2, 3, 4].map((num) => (
              <button
                key={num}
                type="button"
                id={`btn-set-count-${num}`}
                onClick={() => {
                  setSetCount(num);
                  setActiveSetIndex(null);
                }}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border",
                  setCount === num
                    ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                    : "bg-background/80 hover:bg-muted text-muted-foreground hover:text-foreground border-border/80"
                )}
              >
                {num === 0 ? "0 (Original)" : `${num} Sets (${num === 2 ? "A, B" : num === 3 ? "A, B, C" : "A-D"})`}
              </button>
            ))}

            {/* Stepper for custom sets (0 to 8) */}
            <div className="flex items-center gap-1 border border-border/70 rounded-lg bg-background/80 p-0.5 ml-1">
              <button
                type="button"
                id="btn-decrement-set"
                disabled={setCount <= 0}
                onClick={() => {
                  const next = Math.max(0, setCount <= 2 ? 0 : setCount - 1);
                  setSetCount(next);
                  setActiveSetIndex(null);
                }}
                className="h-6 w-6 rounded flex items-center justify-center text-xs font-bold hover:bg-muted disabled:opacity-30 cursor-pointer"
                title="Decrease sets"
              >
                -
              </button>
              <span className="font-mono text-xs font-bold px-1.5 min-w-[20px] text-center">
                {setCount}
              </span>
              <button
                type="button"
                id="btn-increment-set"
                disabled={setCount >= 8}
                onClick={() => {
                  const next = setCount === 0 ? 2 : Math.min(8, setCount + 1);
                  setSetCount(next);
                  setActiveSetIndex(null);
                }}
                className="h-6 w-6 rounded flex items-center justify-center text-xs font-bold hover:bg-muted disabled:opacity-30 cursor-pointer"
                title="Increase sets"
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* Dynamic Set Status Preview */}
        {setCount === 0 ? (
          <div className="flex items-start sm:items-center gap-2.5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
            <div className="flex-1">
              <span className="font-bold text-emerald-800 dark:text-emerald-300">
                Single Master Question Paper (Original Authoring Order)
              </span>
              <span className="text-muted-foreground ml-1.5">
                Generates the standard original question paper. Matching Answer Key and Solution will be printed in the same master order without Set badges.
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5 p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-xs">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Badge
                  variant="outline"
                  className="bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border-indigo-500/40 text-[11px] font-bold"
                >
                  {setCount} Multiple Sets Configured
                </Badge>
                <span className="text-muted-foreground font-medium">
                  Each set has deterministic question & MCQ option reordering.
                </span>
              </div>
            </div>

            {/* Generated Set Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {Array.from({ length: setCount }).map((_, i) => {
                const label = setLabel(i);
                return (
                  <div
                    key={label}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-indigo-500/40 bg-background/90 shadow-2xs font-semibold text-xs"
                  >
                    <span className="flex h-4 w-4 items-center justify-center rounded bg-indigo-600 text-white font-bold text-[10px]">
                      {label}
                    </span>
                    <span className="text-foreground">
                      Set {label} {i === 0 ? "(Master Order)" : "(Shuffled)"}
                    </span>
                    <Badge variant="secondary" className="text-[9px] py-0 px-1 font-normal text-muted-foreground">
                      Key + Solution sync
                    </Badge>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Subject Distribution Cards */}
      <div className="space-y-2">
        <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
          Subject Breakdown
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {Object.entries(subjectGroups).map(([subject, group]) => (
            <div
              key={subject}
              className="rounded-xl border border-border/60 bg-card/60 p-4 flex items-center justify-between shadow-xs"
            >
              <div>
                <span className="text-xs font-bold text-foreground block">
                  {subject}
                </span>
                <span className="text-xs text-muted-foreground">
                  {group.count} Question{group.count === 1 ? "" : "s"} selected
                </span>
              </div>
              <Badge variant="secondary" className="font-mono text-xs font-bold">
                {group.count} × 4 = {group.marks} M
              </Badge>
            </div>
          ))}
        </div>
      </div>

      {/* Selected Questions Preview List */}
      <div className="rounded-2xl border border-border/70 bg-card/70 overflow-hidden shadow-xs">
        <div
          role="button"
          tabIndex={0}
          onClick={() => setShowQuestionsList(!showQuestionsList)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              setShowQuestionsList(!showQuestionsList);
            }
          }}
          className="w-full flex items-center justify-between p-4 bg-muted/40 hover:bg-muted/60 transition-colors cursor-pointer select-none border-b border-border/50 text-left"
        >
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-primary" />
            <span className="font-bold text-sm text-foreground">
              Selected Questions List ({totalQuestionsCount})
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{showQuestionsList ? "Hide Questions" : "View Questions"}</span>
            {showQuestionsList ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </div>
        </div>

        {showQuestionsList && (
          <div className="p-4 space-y-4 max-h-[460px] overflow-y-auto">
            {isLoadingQuestions ? (
              <div className="flex items-center justify-center py-12 gap-2 text-muted-foreground text-sm">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                <span>Loading question details...</span>
              </div>
            ) : questions.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                No questions selected.
              </div>
            ) : (
              questions.map((q, idx) => {
                const choices = Array.isArray((q.options as any)?.choices)
                  ? ((q.options as any).choices as { label: string; text: string; isCorrect?: boolean }[])
                  : [];

                return (
                  <div
                    key={q.id}
                    className="rounded-xl border border-border/60 bg-background/70 p-4 space-y-2.5 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-primary text-primary-foreground text-[11px] font-bold">
                          {idx + 1}
                        </span>
                        <span className="font-mono text-xs font-semibold text-muted-foreground">
                          #{q.code}
                        </span>
                        <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-medium">
                          {q.questionType}
                        </Badge>
                        {q.chapterName && (
                          <Badge variant="secondary" className="text-[10px] py-0 px-2 font-medium">
                            {q.chapterName}
                          </Badge>
                        )}
                        {(q.previousPaperCount ?? 0) > 0 ? (
                          <Badge
                            variant="outline"
                            className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/40 text-[10px] py-0 px-1.5 font-bold gap-1"
                            title={`Used in ${q.previousPaperCount} previously generated paper${q.previousPaperCount! > 1 ? "s" : ""}`}
                          >
                            <History className="h-2.5 w-2.5 text-amber-600" />
                            <span>Used in {q.previousPaperCount} Paper{q.previousPaperCount! > 1 ? "s" : ""}</span>
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[10px] py-0 px-1.5 font-bold gap-1"
                            title="Fresh question: Not used in any previously generated paper."
                          >
                            <Sparkles className="h-2.5 w-2.5 text-emerald-600" />
                            <span>Fresh</span>
                          </Badge>
                        )}
                      </div>

                      <span className="text-xs font-bold text-primary">
                        +{q.marks || 4} Marks
                      </span>
                    </div>

                    {/* Question KaTeX text */}
                    <div className="text-sm font-medium text-foreground leading-relaxed pt-1">
                      <KaTeXRenderer text={q.questionText} />
                    </div>

                    {/* Options if MCQ */}
                    {choices.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
                        {choices.map((choice, cIdx) => (
                          <div
                            key={cIdx}
                            className="flex items-start gap-2 rounded-lg border border-border/40 bg-muted/20 p-2"
                          >
                            <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded bg-muted font-bold text-[10px]">
                              {choice.label || String.fromCharCode(65 + cIdx)}
                            </span>
                            <span className="flex-1 text-foreground/90 leading-tight pt-0.5">
                              <KaTeXRenderer text={choice.text} />
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Main Action Footer with Save Paper and Next */}
      <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-4 pt-6 border-t border-border/60">
        <Button
          id="btn-back-to-step6"
          variant="outline"
          size="lg"
          onClick={onBack}
          className="w-full sm:w-auto gap-2 cursor-pointer font-medium"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Questions Preview</span>
        </Button>

        {/* The TWO options requested: Save Paper & Next */}
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
          {/* OPTION A: Save Paper (Draft) */}
          <Button
            id="save-paper-btn"
            variant="secondary"
            size="lg"
            disabled={isSavingDraft || totalQuestionsCount === 0}
            onClick={() => handleSavePaper(true, false)}
            className="w-full sm:w-auto gap-2 cursor-pointer font-bold border border-border/80 shadow-xs hover:shadow transition-all"
          >
            {isSavingDraft ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{paperId ? "Updating Paper..." : "Saving Paper..."}</span>
              </>
            ) : (
              <>
                <Bookmark className="h-4 w-4 text-primary" />
                <span>{paperId ? "Update Draft" : "Save as Draft"}</span>
              </>
            )}
          </Button>

          {/* OPTION B: Save & Publish */}
          <Button
            id="save-publish-paper-btn"
            variant="outline"
            size="lg"
            disabled={isSavingDraft || totalQuestionsCount === 0}
            onClick={() => handleSavePaper(true, true)}
            className="w-full sm:w-auto gap-2 cursor-pointer font-bold border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 shadow-xs hover:shadow transition-all"
          >
            {isSavingDraft ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Publishing...</span>
              </>
            ) : (
              <>
                <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Save & Publish</span>
              </>
            )}
          </Button>

          {/* OPTION B: Next */}
          <Button
            id="next-step-btn"
            size="lg"
            disabled={totalQuestionsCount === 0}
            onClick={() => setShowOptionsView(true)}
            className="w-full sm:w-auto gap-2 cursor-pointer font-bold shadow-md hover:shadow-lg transition-all"
          >
            <span>Next</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
