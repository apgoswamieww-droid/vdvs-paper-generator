"use client";

import { useState, useEffect, useTransition } from "react";
import { WizardProgressHeader } from "./wizard-progress-header";
import {
  ExamSelectionClient,
  type ExamPresetId,
} from "./exam-selection-client";
import { LanguageSelectionStep } from "./language-selection-step";
import {
  CreationModeStep,
  type CreationMode,
} from "./creation-mode-step";
import { ManualQuestionSelectionStep } from "./manual-question-selection-step";
import { RandomChapterSelectionStep } from "./random-chapter-selection-step";
import { FinalReviewStep } from "./final-review-step";
import { QuestionPreviewStep } from "./question-preview-step";
import {
  PdfPageSetupStep,
  type BrandingHeaderState,
  formatBrandingHeader,
  getDefaultInstructions,
} from "./pdf-page-setup-step";
import {
  DEFAULT_PAGE_CONFIG,
  type PageConfig,
  type VidyadhishTableHeaderState,
  type CustomExamConfig,
  formatDurationLabel,
} from "@/lib/paper-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  getLanguageQuestionCounts,
  type LanguageQuestionCountsDTO,
} from "../actions";

export { formatDurationLabel };

const EXAM_NAME_MAP: Record<ExamPresetId, string> = {
  "jee-main": "JEE-Mains",
  "jee-advanced": "JEE-Advanced",
  neet: "NEET",
  gujcet: "GUJCET",
  custom: "CUSTOM",
};

const MODE_NAME_MAP: Record<CreationMode, string> = {
  manual: "Manual",
  random: "Random",
  expert: "Expert",
};

export interface InitialPaperData {
  id: string;
  title: string;
  status: string;
  examId?: ExamPresetId | null;
  selectedLanguages: string[];
  selectedMode?: CreationMode | null;
  selectedQuestionsMap: Record<string, string[]>;
  pageConfig?: PageConfig;
  branding?: BrandingHeaderState;
  headerTemplateId?: string | null;
  examInstructions?: string;
  instructions?: string;
  schoolHeader?: string | null;
  setCount?: number;
  headerStyle?: "vidyadhish" | "simple";
  vidyadhishHeader?: VidyadhishTableHeaderState;
  selectedRandomChapters?: string[];
  selectedRandomTopics?: string[];
  randomQuestionsCountMap?: Record<string, number>;
  customExamConfig?: CustomExamConfig;
}

export interface WizardDraftState {
  currentStep: number;
  selectedExam: ExamPresetId | null;
  selectedLanguages: string[];
  selectedMode: CreationMode | null;
  selectedQuestionsMap: Record<string, string[]>;
  selectedRandomChapters: string[];
  selectedRandomTopics: string[];
  randomQuestionsCountMap: Record<string, number>;
  customExamConfig: CustomExamConfig;
  pageConfig: PageConfig;
  branding: BrandingHeaderState;
  headerTemplateId: string | null;
  headerStyle: "vidyadhish" | "simple";
  vidyadhishHeader: VidyadhishTableHeaderState;
  examInstructions: string;
  updatedAt: number;
}

interface PaperBuilderWizardProps {
  initialCounts?: LanguageQuestionCountsDTO;
  initialPaper?: InitialPaperData;
  initialStep?: number;
}

export function PaperBuilderWizard({
  initialCounts,
  initialPaper,
  initialStep,
}: PaperBuilderWizardProps) {
  const isEditing = Boolean(initialPaper?.id);

  const storageKey = initialPaper?.id
    ? `vdvs_paper_wizard_draft_${initialPaper.id}`
    : "vdvs_paper_wizard_draft_new";

  // Wizard Step State (1: Exam, 2: Language, 3: Mode, 4: Questions, 5: Layout, 6: Preview, 7: Review)
  const [currentStep, setCurrentStep] = useState<number>(() => {
    if (initialStep && initialStep >= 1 && initialStep <= 7) {
      return initialStep;
    }
    return 1;
  });

  const [isDraftRestored, setIsDraftRestored] = useState(false);

  // Step 1: Selected Exam
  const [selectedExam, setSelectedExam] = useState<ExamPresetId | null>(
    initialPaper?.examId ?? null
  );

  // Step 2: Selected Languages (Default to English)
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(
    initialPaper?.selectedLanguages && initialPaper.selectedLanguages.length > 0
      ? initialPaper.selectedLanguages
      : ["ENGLISH"]
  );

  // Step 3: Selected Creation Mode (Manual / Random / Expert)
  const [selectedMode, setSelectedMode] = useState<CreationMode | null>(
    initialPaper?.selectedMode ?? (isEditing ? "manual" : null)
  );

  // Step 4: Selected Questions Map (subjectCode -> questionId[])
  const [selectedQuestionsMap, setSelectedQuestionsMap] = useState<Record<string, string[]>>(
    initialPaper?.selectedQuestionsMap ?? {}
  );

  // Random Mode Selections (preserved across steps and in edit mode)
  const [selectedRandomChapters, setSelectedRandomChapters] = useState<string[]>(
    initialPaper?.selectedRandomChapters ?? []
  );
  const [selectedRandomTopics, setSelectedRandomTopics] = useState<string[]>(
    initialPaper?.selectedRandomTopics ?? []
  );
  const [randomQuestionsCountMap, setRandomQuestionsCountMap] = useState<Record<string, number>>(
    initialPaper?.randomQuestionsCountMap ?? {
      PHYSICS: 25,
      CHEMISTRY: 25,
      MATHEMATICS: 25,
      BIOLOGY: 25,
    }
  );

  // Custom Exam Configuration State
  const [customExamConfig, setCustomExamConfig] = useState<CustomExamConfig>(
    initialPaper?.customExamConfig ?? {
      testType: "UNIT TEST 1",
      classLevelId: undefined,
      classLevelName: undefined,
      subjectIds: [],
      durationMinutes: 60,
      totalMarks: 50,
      marksPerQuestion: 1,
      negativeMarks: 0,
    }
  );

  // Step 5: Page & Branding Configuration State
  const [pageConfig, setPageConfig] = useState<PageConfig>(
    initialPaper?.pageConfig ?? DEFAULT_PAGE_CONFIG
  );
  const [branding, setBranding] = useState<BrandingHeaderState>(
    initialPaper?.branding ?? {
      instituteName: "V.D.V.S. SCIENCE & COMMERCE ACADEMY",
      examSubtitle: "ASSESSMENT TEST SERIES 2026",
      showStudentName: true,
      showRollNo: true,
      showBatch: true,
      showDate: true,
      showTime: true,
      showTotalMarks: true,
      examDate: new Date().toLocaleDateString("en-GB"),
      examDuration:
        initialPaper?.examId === "custom" || selectedExam === "custom"
          ? formatDurationLabel(initialPaper?.customExamConfig?.durationMinutes ?? 60)
          : "3 Hours",
    }
  );
  const [headerTemplateId, setHeaderTemplateId] = useState<string | null>(
    initialPaper?.headerTemplateId ?? "vidyadhish"
  );
  const [headerStyle, setHeaderStyle] = useState<"vidyadhish" | "simple">(
    initialPaper?.headerStyle ?? "vidyadhish"
  );
  const [vidyadhishHeader, setVidyadhishHeader] = useState<VidyadhishTableHeaderState>(
    initialPaper?.vidyadhishHeader ?? {
      schoolName: "VIDYADHISH VIDYASANKUL",
      examType:
        initialPaper?.examId === "neet"
          ? "NEET"
          : initialPaper?.examId === "gujcet"
            ? "GUJCET"
            : initialPaper?.examId === "custom"
              ? (initialPaper?.customExamConfig?.testType || "CUSTOM TEST")
              : "JEE-MAINS",
      session: "(Academic Session : 2026 - 2027)",
      batch: "RAGHAV",
      className: "B1, B2",
      testType: "MINOR-6",
      medium: initialPaper?.selectedLanguages?.includes("GUJARATI")
        ? "GUJARATI MEDIUM"
        : "ENGLISH MEDIUM",
    }
  );
  const [examInstructions, setExamInstructions] = useState<string>(
    initialPaper?.examInstructions ?? initialPaper?.instructions ?? ""
  );

  // Question Counts State for Step 2
  const [counts, setCounts] = useState<LanguageQuestionCountsDTO>(
    initialCounts ?? {
      englishCount: 0,
      gujaratiCount: 0,
      totalForSelected: 0,
    }
  );
  const [isPending, startTransition] = useTransition();

  // Fetch / update counts whenever selectedLanguages changes
  useEffect(() => {
    let isMounted = true;

    startTransition(async () => {
      try {
        const res = await getLanguageQuestionCounts(
          selectedLanguages,
          selectedExam === "custom" ? customExamConfig : undefined
        );
        if (isMounted) {
          setCounts(res);
        }
      } catch (err) {
        console.error("Failed to fetch language question counts:", err);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [selectedLanguages, selectedExam, customExamConfig]);

  // 1. Restore saved wizard draft from sessionStorage on client mount
  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const raw = sessionStorage.getItem(storageKey);
      const searchParams = new URLSearchParams(window.location.search);
      const stepParam = searchParams.get("step");
      const parsedStepParam = stepParam ? parseInt(stepParam, 10) : null;

      if (raw) {
        const parsed: Partial<WizardDraftState> = JSON.parse(raw);

        // Draft expires after 7 days
        const isRecent = !parsed.updatedAt || Date.now() - parsed.updatedAt < 7 * 24 * 60 * 60 * 1000;
        if (isRecent) {
          if (parsed.selectedExam !== undefined) setSelectedExam(parsed.selectedExam);
          if (Array.isArray(parsed.selectedLanguages) && parsed.selectedLanguages.length > 0) {
            setSelectedLanguages(parsed.selectedLanguages);
          }
          if (parsed.selectedMode !== undefined) setSelectedMode(parsed.selectedMode);
          if (parsed.selectedQuestionsMap) setSelectedQuestionsMap(parsed.selectedQuestionsMap);
          if (Array.isArray(parsed.selectedRandomChapters)) setSelectedRandomChapters(parsed.selectedRandomChapters);
          if (Array.isArray(parsed.selectedRandomTopics)) setSelectedRandomTopics(parsed.selectedRandomTopics);
          if (parsed.randomQuestionsCountMap) setRandomQuestionsCountMap(parsed.randomQuestionsCountMap);
          if (parsed.customExamConfig) setCustomExamConfig(parsed.customExamConfig);
          if (parsed.pageConfig) setPageConfig(parsed.pageConfig);
          if (parsed.branding) setBranding(parsed.branding);
          if (parsed.headerTemplateId !== undefined) setHeaderTemplateId(parsed.headerTemplateId);
          if (parsed.headerStyle !== undefined) setHeaderStyle(parsed.headerStyle);
          if (parsed.vidyadhishHeader) setVidyadhishHeader(parsed.vidyadhishHeader);
          if (parsed.examInstructions !== undefined) setExamInstructions(parsed.examInstructions);

          const targetStep =
            parsedStepParam && parsedStepParam >= 1 && parsedStepParam <= 7
              ? parsedStepParam
              : parsed.currentStep && parsed.currentStep >= 1 && parsed.currentStep <= 7
              ? parsed.currentStep
              : initialStep || 1;

          setCurrentStep(targetStep);
        }
      } else if (parsedStepParam && parsedStepParam >= 1 && parsedStepParam <= 7) {
        setCurrentStep(parsedStepParam);
      }
    } catch (err) {
      console.warn("Could not restore wizard draft:", err);
    } finally {
      setIsDraftRestored(true);
    }
  }, [storageKey, initialStep]);

  // 2. Save draft to sessionStorage whenever state changes (only after initial restore is completed)
  useEffect(() => {
    if (typeof window === "undefined" || !isDraftRestored) return;

    const stateToSave: WizardDraftState = {
      currentStep,
      selectedExam,
      selectedLanguages,
      selectedMode,
      selectedQuestionsMap,
      selectedRandomChapters,
      selectedRandomTopics,
      randomQuestionsCountMap,
      customExamConfig,
      pageConfig,
      branding,
      headerTemplateId,
      headerStyle,
      vidyadhishHeader,
      examInstructions,
      updatedAt: Date.now(),
    };

    try {
      sessionStorage.setItem(storageKey, JSON.stringify(stateToSave));
    } catch (err) {
      console.warn("Could not save wizard draft to sessionStorage:", err);
    }
  }, [
    isDraftRestored,
    storageKey,
    currentStep,
    selectedExam,
    selectedLanguages,
    selectedMode,
    selectedQuestionsMap,
    selectedRandomChapters,
    selectedRandomTopics,
    randomQuestionsCountMap,
    customExamConfig,
    pageConfig,
    branding,
    headerTemplateId,
    headerStyle,
    vidyadhishHeader,
    examInstructions,
  ]);

  // 3. Keep URL query param (?step=X) in sync with currentStep
  useEffect(() => {
    if (typeof window === "undefined" || !isDraftRestored) return;

    try {
      const url = new URL(window.location.href);
      const existing = url.searchParams.get("step");
      if (existing !== String(currentStep)) {
        url.searchParams.set("step", String(currentStep));
        window.history.replaceState(null, "", url.toString());
      }
    } catch (err) {
      console.warn("Could not sync step to URL:", err);
    }
  }, [currentStep, isDraftRestored]);

  // Handle resetting wizard back to step 1
  function handleResetWizard() {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        "Are you sure you want to reset this paper and start over from Step 1? Any unsaved selections will be cleared."
      )
    ) {
      return;
    }

    if (typeof window !== "undefined") {
      try {
        sessionStorage.removeItem(storageKey);
        const url = new URL(window.location.href);
        url.searchParams.delete("step");
        window.history.replaceState(null, "", url.pathname + (url.search ? url.search : ""));
      } catch (e) {
        // ignore
      }
    }

    setCurrentStep(1);
    setSelectedExam(initialPaper?.examId ?? null);
    setSelectedLanguages(
      initialPaper?.selectedLanguages && initialPaper.selectedLanguages.length > 0
        ? initialPaper.selectedLanguages
        : ["ENGLISH"]
    );
    setSelectedMode(initialPaper?.selectedMode ?? (isEditing ? "manual" : null));
    setSelectedQuestionsMap(initialPaper?.selectedQuestionsMap ?? {});
    setSelectedRandomChapters(initialPaper?.selectedRandomChapters ?? []);
    setSelectedRandomTopics(initialPaper?.selectedRandomTopics ?? []);
    setRandomQuestionsCountMap(
      initialPaper?.randomQuestionsCountMap ?? {
        PHYSICS: 25,
        CHEMISTRY: 25,
        MATHEMATICS: 25,
        BIOLOGY: 25,
      }
    );
    setCustomExamConfig(
      initialPaper?.customExamConfig ?? {
        testType: "UNIT TEST 1",
        classLevelId: undefined,
        classLevelName: undefined,
        subjectIds: [],
        durationMinutes: 60,
        totalMarks: 50,
        marksPerQuestion: 1,
        negativeMarks: 0,
      }
    );
    setPageConfig(initialPaper?.pageConfig ?? DEFAULT_PAGE_CONFIG);
    setBranding(
      initialPaper?.branding ?? {
        instituteName: "V.D.V.S. SCIENCE & COMMERCE ACADEMY",
        examSubtitle: "ASSESSMENT TEST SERIES 2026",
        showStudentName: true,
        showRollNo: true,
        showBatch: true,
        showDate: true,
        showTime: true,
        showTotalMarks: true,
        examDate: new Date().toLocaleDateString("en-GB"),
        examDuration: "3 Hours",
      }
    );
    setHeaderTemplateId(initialPaper?.headerTemplateId ?? "vidyadhish");
    setHeaderStyle(initialPaper?.headerStyle ?? "vidyadhish");
    setVidyadhishHeader(
      initialPaper?.vidyadhishHeader ?? {
        schoolName: "VIDYADHISH VIDYASANKUL",
        examType: "JEE-MAINS",
        session: "(Academic Session : 2026 - 2027)",
        batch: "RAGHAV",
        className: "B1, B2",
        testType: "MINOR-6",
        medium: "ENGLISH MEDIUM",
      }
    );
    setExamInstructions(initialPaper?.examInstructions ?? initialPaper?.instructions ?? "");
    toast.info("Wizard draft reset to Step 1.");
  }

  function handlePaperSaved() {
    if (typeof window !== "undefined") {
      try {
        sessionStorage.removeItem(storageKey);
        sessionStorage.removeItem("vdvs_paper_wizard_draft_new");
        const url = new URL(window.location.href);
        url.searchParams.delete("step");
        window.history.replaceState(null, "", url.pathname + (url.search ? url.search : ""));
      } catch (e) {
        // ignore
      }
    }
  }

  // Language toggle handler
  function handleToggleLanguage(lang: "ENGLISH" | "GUJARATI") {
    setSelectedLanguages((prev) => {
      if (prev.includes(lang)) {
        return prev.filter((l) => l !== lang);
      } else {
        return [...prev, lang];
      }
    });
  }

  // Question toggle handler for Step 4 Manual Mode
  function handleToggleQuestion(subjectCode: string, questionId: string) {
    setSelectedQuestionsMap((prev) => {
      const currentList = prev[subjectCode] ?? [];
      const isAlreadySelected = currentList.includes(questionId);
      const updatedList = isAlreadySelected
        ? currentList.filter((id) => id !== questionId)
        : [...currentList, questionId];
      return {
        ...prev,
        [subjectCode]: updatedList,
      };
    });
  }

  // Random Mode Handlers
  function handleToggleRandomChapter(chapterId: string, allTopicIds: string[]) {
    setSelectedRandomChapters((prevChs) => {
      const isCurrentlySelected = prevChs.includes(chapterId);
      if (isCurrentlySelected) {
        // Deselect chapter & remove its topics
        setSelectedRandomTopics((prevTps) =>
          prevTps.filter((tId) => !allTopicIds.includes(tId))
        );
        return prevChs.filter((cId) => cId !== chapterId);
      } else {
        // Select chapter & include all its topics
        setSelectedRandomTopics((prevTps) => [
          ...prevTps,
          ...allTopicIds.filter((tId) => !prevTps.includes(tId)),
        ]);
        return [...prevChs, chapterId];
      }
    });
  }

  function handleToggleRandomTopic(
    topicId: string,
    parentChapterId: string,
    allTopicIdsInChapter: string[]
  ) {
    setSelectedRandomTopics((prevTps) => {
      const isCurrentlySelected = prevTps.includes(topicId);
      let updatedTopics: string[];

      if (isCurrentlySelected) {
        updatedTopics = prevTps.filter((tId) => tId !== topicId);
        // If no topics in this chapter remain selected, deselect the chapter
        const anyRemaining = allTopicIdsInChapter.some(
          (tId) => tId !== topicId && prevTps.includes(tId)
        );
        if (!anyRemaining) {
          setSelectedRandomChapters((prevChs) =>
            prevChs.filter((cId) => cId !== parentChapterId)
          );
        }
      } else {
        updatedTopics = [...prevTps, topicId];
        // Ensure parent chapter is marked selected
        setSelectedRandomChapters((prevChs) =>
          prevChs.includes(parentChapterId) ? prevChs : [...prevChs, parentChapterId]
        );
      }

      return updatedTopics;
    });
  }

  function handleSelectAllTopicsInChapter(chapterId: string, allTopicIds: string[]) {
    setSelectedRandomChapters((prev) =>
      prev.includes(chapterId) ? prev : [...prev, chapterId]
    );
    setSelectedRandomTopics((prev) => [
      ...prev,
      ...allTopicIds.filter((id) => !prev.includes(id)),
    ]);
  }

  function handleDeselectAllTopicsInChapter(chapterId: string, allTopicIds: string[]) {
    setSelectedRandomChapters((prev) => prev.filter((id) => id !== chapterId));
    setSelectedRandomTopics((prev) => prev.filter((id) => !allTopicIds.includes(id)));
  }

  function handleChangeQuestionsCount(subjectCode: string, count: number) {
    setRandomQuestionsCountMap((prev) => ({
      ...prev,
      [subjectCode]: count,
    }));
  }

  function handleReplaceQuestion(
    subjectCode: string,
    oldQuestionId: string,
    newQuestionId: string
  ) {
    setSelectedQuestionsMap((prev) => {
      const list = prev[subjectCode] || [];
      const idx = list.indexOf(oldQuestionId);
      if (idx !== -1) {
        const nextList = [...list];
        nextList[idx] = newQuestionId;
        return {
          ...prev,
          [subjectCode]: nextList,
        };
      }

      for (const [sub, ids] of Object.entries(prev)) {
        const subIdx = ids.indexOf(oldQuestionId);
        if (subIdx !== -1) {
          const nextList = [...ids];
          nextList[subIdx] = newQuestionId;
          return {
            ...prev,
            [sub]: nextList,
          };
        }
      }

      return prev;
    });
  }

  // Summary labels for Progress Header
  const selectedExamName = selectedExam
    ? selectedExam === "custom" && customExamConfig?.testType
      ? customExamConfig.testType
      : EXAM_NAME_MAP[selectedExam]
    : undefined;

  const selectedLanguagesSummary =
    selectedLanguages.length === 2
      ? "English + Gujarati"
      : selectedLanguages.length === 1
      ? selectedLanguages[0] === "ENGLISH"
        ? "English"
        : "Gujarati"
      : "None selected";

  const selectedModeName = selectedMode ? MODE_NAME_MAP[selectedMode] : undefined;

  const totalSelectedQuestionsCount = Object.values(selectedQuestionsMap).reduce(
    (sum, list) => sum + list.length,
    0
  );

  let selectedQuestionsSummary: string | undefined = undefined;
  if (totalSelectedQuestionsCount > 0) {
    selectedQuestionsSummary = `${totalSelectedQuestionsCount} Qs Selected`;
  } else if (selectedMode === "random" && selectedRandomChapters.length > 0) {
    selectedQuestionsSummary = `${selectedRandomChapters.length} Chs Selected`;
  }

  const selectedLayoutSummary = `${pageConfig.columns === 2 ? "2 Cols" : "1 Col"} • ${pageConfig.showBorder ? "1px Border" : "No Border"}`;

  return (
    <div className="space-y-6">
      {/* If Editing, show an informative banner with jump-to links */}
      {isEditing && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-sm">
          <div className="flex items-center gap-2.5">
            <Badge
              variant="outline"
              className="bg-amber-500/20 text-amber-700 dark:text-amber-400 border-amber-500/40 text-xs font-bold gap-1.5 py-0.5 px-2.5 rounded-full"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
              <span>Editing Unpublished Paper</span>
            </Badge>
            <span className="font-semibold text-foreground text-sm truncate max-w-sm sm:max-w-md">
              {initialPaper?.title}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-muted-foreground mr-1">Quick Jump:</span>
            <button
              type="button"
              onClick={() => setCurrentStep(1)}
              className={cn(
                "px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer border",
                currentStep === 1
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background/80 hover:bg-muted border-border"
              )}
            >
              Step 1: Exam
            </button>
            <button
              type="button"
              onClick={() => setCurrentStep(2)}
              className={cn(
                "px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer border",
                currentStep === 2
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background/80 hover:bg-muted border-border"
              )}
            >
              Step 2: Medium
            </button>
            <button
              type="button"
              onClick={() => setCurrentStep(4)}
              className={cn(
                "px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer border",
                currentStep === 4
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background/80 hover:bg-muted border-border"
              )}
            >
              Step 4: Questions ({totalSelectedQuestionsCount})
            </button>
            <button
              type="button"
              onClick={() => setCurrentStep(5)}
              className={cn(
                "px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer border",
                currentStep === 5
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background/80 hover:bg-muted border-border"
              )}
            >
              Step 5: Layout
            </button>
            <button
              type="button"
              onClick={() => setCurrentStep(6)}
              className={cn(
                "px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer border",
                currentStep === 6
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background/80 hover:bg-muted border-border"
              )}
            >
              Step 6: Questions Preview
            </button>
            <button
              type="button"
              onClick={() => setCurrentStep(7)}
              className={cn(
                "px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer border",
                currentStep === 7
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background/80 hover:bg-muted border-border"
              )}
            >
              Step 7: Review & Save
            </button>
          </div>
        </div>
      )}

      {/* Auto-Saved Draft Info & Reset Action */}
      <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="font-medium text-foreground/80">
            Step {currentStep} of 7 • Auto-saved in browser session
          </span>
        </div>
        {currentStep > 1 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleResetWizard}
            className="h-7 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 gap-1.5 px-2.5 transition-colors cursor-pointer"
            id="btn-reset-wizard-draft"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Start Over</span>
          </Button>
        )}
      </div>

      {/* Progress Header — Clickable across Steps 1, 2, 3, 4, 5, 6 without data reset */}
      <WizardProgressHeader
        currentStep={currentStep}
        onStepClick={(stepNum) => setCurrentStep(stepNum)}
        selectedExamName={selectedExamName}
        selectedLanguagesSummary={selectedLanguagesSummary}
        selectedModeName={selectedModeName}
        selectedQuestionsSummary={selectedQuestionsSummary}
        selectedLayoutSummary={selectedLayoutSummary}
      />

      {/* Main Step Container */}
      <div
        id="create-paper-wizard-step-container"
        className="rounded-2xl border border-border/70 bg-card/60 p-6 sm:p-8 shadow-sm backdrop-blur-sm"
      >
        {/* Step 1: Exam Selection */}
        {currentStep === 1 && (
          <ExamSelectionClient
            selectedExam={selectedExam}
            onSelectExam={(examId) => {
              setSelectedExam(examId);
              if (examId === "custom" && customExamConfig?.durationMinutes) {
                const dur = formatDurationLabel(customExamConfig.durationMinutes);
                setBranding((prev) => ({ ...prev, examDuration: dur }));
              }
            }}
            customConfig={customExamConfig}
            onChangeCustomConfig={(c) => {
              setCustomExamConfig(c);
              if (c.durationMinutes) {
                const dur = formatDurationLabel(c.durationMinutes);
                setBranding((prev) => ({ ...prev, examDuration: dur }));
              }
              if (c.testType) {
                setVidyadhishHeader((prev) => ({ ...prev, testType: c.testType }));
              }
            }}
            onProceed={() => {
              if (selectedExam === "custom") {
                if (customExamConfig?.durationMinutes) {
                  const dur = formatDurationLabel(customExamConfig.durationMinutes);
                  setBranding((prev) => ({ ...prev, examDuration: dur }));
                }
                if (customExamConfig?.testType) {
                  setVidyadhishHeader((prev) => ({
                    ...prev,
                    examType: customExamConfig.testType || "CUSTOM TEST",
                    testType: customExamConfig.testType,
                  }));
                }
              }
              setCurrentStep(2);
            }}
          />
        )}

        {/* Step 2: Language Selection */}
        {currentStep === 2 && (
          <LanguageSelectionStep
            selectedExamName={selectedExamName}
            selectedLanguages={selectedLanguages}
            onToggleLanguage={handleToggleLanguage}
            counts={counts}
            isLoadingCounts={isPending}
            onBack={() => setCurrentStep(1)}
            onProceed={() => {
              if (counts.totalForSelected === 0) {
                toast.error("No approved questions available for the selected language. Please select another language.");
                return;
              }
              setCurrentStep(3);
            }}
          />
        )}

        {/* Step 3: Creation Mode (Manual, Random, Expert) */}
        {currentStep === 3 && (
          <CreationModeStep
            selectedExamName={selectedExamName}
            selectedLanguagesSummary={selectedLanguagesSummary}
            selectedMode={selectedMode}
            onSelectMode={(mode) => setSelectedMode(mode)}
            onBack={() => setCurrentStep(2)}
            onProceed={() => {
              setCurrentStep(4);
            }}
          />
        )}

        {/* Step 4: Question Selection (Manual or Random based on Step 3) */}
        {currentStep === 4 && (
          selectedMode === "random" ? (
            <RandomChapterSelectionStep
              examId={selectedExam ?? "jee-main"}
              selectedExamName={selectedExamName ?? "JEE-Mains"}
              selectedLanguages={selectedLanguages}
              selectedLanguagesSummary={selectedLanguagesSummary}
              selectedModeName={selectedModeName ?? "Random"}
              customExamConfig={selectedExam === "custom" ? customExamConfig : undefined}
              selectedChapterIds={selectedRandomChapters}
              selectedTopicIds={selectedRandomTopics}
              onToggleChapter={handleToggleRandomChapter}
              onToggleTopic={handleToggleRandomTopic}
              onSelectAllTopicsInChapter={handleSelectAllTopicsInChapter}
              onDeselectAllTopicsInChapter={handleDeselectAllTopicsInChapter}
              questionsCountMap={randomQuestionsCountMap}
              onChangeQuestionsCount={handleChangeQuestionsCount}
              onBack={() => setCurrentStep(3)}
              onProceed={(generatedMap) => {
                if (selectedExam === "custom" && customExamConfig?.durationMinutes) {
                  const dur = formatDurationLabel(customExamConfig.durationMinutes);
                  setBranding((prev) => ({ ...prev, examDuration: dur }));
                }
                setSelectedQuestionsMap(generatedMap);
                setCurrentStep(5);
              }}
            />
          ) : (
            <ManualQuestionSelectionStep
              examId={selectedExam ?? "jee-main"}
              selectedExamName={selectedExamName ?? "JEE-Mains"}
              selectedLanguages={selectedLanguages}
              selectedModeName={selectedModeName ?? "Manual"}
              customExamConfig={selectedExam === "custom" ? customExamConfig : undefined}
              selectedQuestionsMap={selectedQuestionsMap}
              onToggleQuestion={handleToggleQuestion}
              onBack={() => setCurrentStep(3)}
              onProceed={() => {
                if (selectedExam === "custom" && customExamConfig?.durationMinutes) {
                  const dur = formatDurationLabel(customExamConfig.durationMinutes);
                  setBranding((prev) => ({ ...prev, examDuration: dur }));
                }
                setCurrentStep(5);
              }}
            />
          )
        )}

        {/* Step 5: PDF Layout & Branding Setup */}
        {currentStep === 5 && (
          <PdfPageSetupStep
            examId={selectedExam ?? "jee-main"}
            selectedExamName={selectedExamName ?? "JEE-Mains"}
            selectedLanguages={selectedLanguages}
            selectedLanguagesSummary={selectedLanguagesSummary}
            totalQuestionsCount={totalSelectedQuestionsCount}
            totalMarks={
              selectedExam === "custom" && customExamConfig?.totalMarks
                ? customExamConfig.totalMarks
                : (totalSelectedQuestionsCount > 0 ? totalSelectedQuestionsCount * 4 : 300)
            }
            customExamConfig={selectedExam === "custom" ? customExamConfig : undefined}
            initialPageConfig={pageConfig}
            initialInstructions={
              examInstructions ||
              getDefaultInstructions(
                selectedExam ?? "jee-main",
                selectedLanguages.includes("GUJARATI")
              )
            }
            initialBranding={branding}
            initialHeaderTemplateId={headerTemplateId}
            initialHeaderStyle={headerStyle}
            initialVidyadhishHeader={vidyadhishHeader}
            onBack={() => setCurrentStep(4)}
            onProceed={(newConfig, newInstructions, newBranding, newHeaderTemplateId, newVidyadhishHeader, newHeaderStyle) => {
              setPageConfig(newConfig);
              setExamInstructions(newInstructions);
              setBranding(newBranding);
              if (newHeaderTemplateId !== undefined) {
                setHeaderTemplateId(newHeaderTemplateId);
              }
              if (newVidyadhishHeader) {
                setVidyadhishHeader(newVidyadhishHeader);
              }
              if (newHeaderStyle) {
                setHeaderStyle(newHeaderStyle);
              }
              setCurrentStep(6);
            }}
          />
        )}

        {/* Step 6: Full Question Preview, Replace & Numeric Conversion */}
        {currentStep === 6 && (
          <QuestionPreviewStep
            selectedQuestionsMap={selectedQuestionsMap}
            selectedLanguages={selectedLanguages}
            selectedLanguagesSummary={selectedLanguagesSummary}
            selectedExamName={selectedExamName ?? "JEE-Mains"}
            currentPaperId={initialPaper?.id}
            onReplaceQuestion={handleReplaceQuestion}
            onBack={() => setCurrentStep(5)}
            onProceed={() => setCurrentStep(7)}
          />
        )}

        {/* Step 7: Final Review & Export */}
        {currentStep === 7 && (
          <FinalReviewStep
            paperId={initialPaper?.id}
            initialTitle={initialPaper?.title}
            initialSetCount={initialPaper?.setCount ?? 0}
            examId={selectedExam ?? "jee-main"}
            selectedExamName={selectedExamName ?? "JEE-Mains"}
            selectedLanguages={selectedLanguages}
            selectedLanguagesSummary={selectedLanguagesSummary}
            selectedModeName={selectedModeName ?? "Manual"}
            selectedMode={selectedMode ?? "manual"}
            customExamConfig={selectedExam === "custom" ? customExamConfig : undefined}
            selectedQuestionsMap={selectedQuestionsMap}
            selectedRandomChapters={selectedRandomChapters}
            selectedRandomTopics={selectedRandomTopics}
            randomQuestionsCountMap={randomQuestionsCountMap}
            pageConfig={pageConfig}
            branding={branding}
            headerStyle={headerStyle}
            vidyadhishHeader={vidyadhishHeader}
            examInstructions={examInstructions}
            headerTemplateId={headerTemplateId}
            schoolHeader={formatBrandingHeader(
              branding,
              totalSelectedQuestionsCount > 0 ? totalSelectedQuestionsCount * 4 : 300
            )}
            onBack={() => setCurrentStep(6)}
            onPaperSaved={handlePaperSaved}
          />
        )}
      </div>
    </div>
  );
}
