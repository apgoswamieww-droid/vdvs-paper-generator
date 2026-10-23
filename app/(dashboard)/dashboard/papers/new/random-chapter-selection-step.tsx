"use client";

import { useState, useEffect, useTransition } from "react";
import {
  Shuffle,
  Check,
  CheckCircle2,
  BookOpen,
  Layers,
  ArrowLeft,
  ArrowRight,
  Loader2,
  ChevronRight,
  Atom,
  FlaskConical,
  Calculator,
  FolderTree,
  ListChecks,
  CheckSquare,
  Square,
  Sparkles,
  HelpCircle,
  Hash,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { CustomExamConfig } from "@/lib/paper-page";
import {
  getExamSubjectTaxonomy,
  sampleRandomQuestionsAction,
  type ExamSubjectTaxonomyDTO,
  type SubjectStandardDTO,
  type SubjectChapterDTO,
} from "../actions";

interface RandomChapterSelectionStepProps {
  examId?: string;
  selectedExamName?: string;
  selectedLanguages: string[];
  selectedLanguagesSummary?: string;
  selectedModeName?: string;
  customExamConfig?: CustomExamConfig;
  // Preserved state for chapters & topics across wizard steps
  selectedChapterIds: string[];
  selectedTopicIds: string[];
  onToggleChapter: (chapterId: string, allTopicIds: string[]) => void;
  onToggleTopic: (topicId: string, parentChapterId: string, allTopicIdsInChapter: string[]) => void;
  onSelectAllTopicsInChapter: (chapterId: string, allTopicIds: string[]) => void;
  onDeselectAllTopicsInChapter: (chapterId: string, allTopicIds: string[]) => void;
  questionsCountMap: Record<string, number>; // subjectCode -> count
  onChangeQuestionsCount: (subjectCode: string, count: number) => void;
  onBack: () => void;
  onProceed: (generatedQuestionsMap: Record<string, string[]>) => void;
}

export function RandomChapterSelectionStep({
  examId = "jee-main",
  selectedExamName = "JEE-Mains",
  selectedLanguages,
  selectedLanguagesSummary = "Gujarati",
  selectedModeName = "Random",
  customExamConfig,
  selectedChapterIds,
  selectedTopicIds,
  onToggleChapter,
  onToggleTopic,
  onSelectAllTopicsInChapter,
  onDeselectAllTopicsInChapter,
  questionsCountMap,
  onChangeQuestionsCount,
  onBack,
  onProceed,
}: RandomChapterSelectionStepProps) {
  const [taxonomy, setTaxonomy] = useState<ExamSubjectTaxonomyDTO[]>([]);
  const [isLoadingTaxonomy, setIsLoadingTaxonomy] = useState(true);

  // Active Subject Tab (e.g. "PHYSICS", "CHEMISTRY", "MATHEMATICS")
  const [activeSubjectCode, setActiveSubjectCode] = useState<string>("PHYSICS");

  // Active Chapter being viewed in the right panel (topics inspector)
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);

  // Sampling in progress state
  const [isSampling, setIsSampling] = useState(false);

  // Load taxonomy on mount
  useEffect(() => {
    let active = true;
    setIsLoadingTaxonomy(true);

    getExamSubjectTaxonomy({ examId, languages: selectedLanguages, customExamConfig })
      .then((data) => {
        if (!active) return;
        setTaxonomy(data);
        if (data.length > 0) {
          setActiveSubjectCode(data[0].code);

          // Calculate default question count per subject based on target exam
          const targetTotal = customExamConfig
            ? Math.max(1, Math.floor((customExamConfig.totalMarks || 50) / (customExamConfig.marksPerQuestion || 1)))
            : 100;
          const perSubj = Math.max(1, Math.round(targetTotal / data.length));

          data.forEach((s) => {
            if (questionsCountMap[s.code] === undefined) {
              onChangeQuestionsCount(s.code, perSubj);
            }
          });

          // Find first available chapter to highlight as active
          for (const std of data[0].standards) {
            if (std.chapters.length > 0) {
              setActiveChapterId(std.chapters[0].id);
              break;
            }
          }
        }
      })
      .catch((err) => {
        console.error("Failed to load taxonomy for random selection:", err);
      })
      .finally(() => {
        if (active) setIsLoadingTaxonomy(false);
      });

    return () => {
      active = false;
    };
  }, [examId, selectedLanguages, customExamConfig]);

  // Current active subject data
  const currentSubject = taxonomy.find((s) => s.code === activeSubjectCode);

  // When active subject changes, ensure activeChapterId belongs to it
  useEffect(() => {
    if (!currentSubject) return;
    const allSubjectChapterIds = currentSubject.standards.flatMap((s) =>
      s.chapters.map((c) => c.id)
    );
    if (!activeChapterId || !allSubjectChapterIds.includes(activeChapterId)) {
      if (allSubjectChapterIds.length > 0) {
        setActiveChapterId(allSubjectChapterIds[0]);
      } else {
        setActiveChapterId(null);
      }
    }
  }, [activeSubjectCode, currentSubject]);

  // Find active chapter object
  let activeChapter: SubjectChapterDTO | null = null;
  let activeChapterStandardName = "";
  if (currentSubject && activeChapterId) {
    for (const std of currentSubject.standards) {
      const found = std.chapters.find((c) => c.id === activeChapterId);
      if (found) {
        activeChapter = found;
        activeChapterStandardName = std.classLevelName;
        break;
      }
    }
  }

  // Target questions across all subjects
  const targetTotalQuestions = customExamConfig
    ? Math.max(1, Math.floor((customExamConfig.totalMarks || 50) / (customExamConfig.marksPerQuestion || 1)))
    : 100;
  const perSubjDefault = taxonomy.length > 0
    ? Math.max(1, Math.round(targetTotalQuestions / taxonomy.length))
    : (customExamConfig ? targetTotalQuestions : 25);

  const getSubjectCount = (code: string) => {
    return questionsCountMap[code] ?? perSubjDefault;
  };

  // Question count for current subject
  const currentSubjectQuestionsCount = getSubjectCount(activeSubjectCode);
  const marksPerQuestion = customExamConfig?.marksPerQuestion ?? currentSubject?.marksPerQuestion ?? 4;

  // Total selected chapters & topics count across all subjects
  const totalSelectedChaptersCount = selectedChapterIds.length;
  const totalSelectedTopicsCount = selectedTopicIds.length;

  // Calculate total marks and total questions to pick based only on subjects present in this exam's taxonomy
  const totalQuestionsToPick = taxonomy.length > 0
    ? taxonomy.reduce((sum, subj) => sum + getSubjectCount(subj.code), 0)
    : (customExamConfig ? targetTotalQuestions : 0);

  const totalMarksEstimate = customExamConfig?.totalMarks ?? (
    taxonomy.reduce((sum, subj) => {
      const count = getSubjectCount(subj.code);
      const marks = customExamConfig?.marksPerQuestion ?? subj.marksPerQuestion ?? 4;
      return sum + count * marks;
    }, 0)
  );

  // Handle Random Generation & Proceed to Step 5
  async function handleGenerateAndProceed() {
    if (selectedChapterIds.length === 0 && selectedTopicIds.length === 0) {
      toast.error("Please select at least one chapter or topic to generate questions.");
      return;
    }

    setIsSampling(true);
    try {
      toast.info("Randomly choosing questions from selected chapters and topics...");

      // Prepare payload mapping per subject
      const subjectSelections: Record<
        string,
        { chapterIds: string[]; topicIds: string[]; questionCount: number }
      > = {};

      for (const subj of taxonomy) {
        const subjChapterIds = subj.standards.flatMap((s) => s.chapters.map((c) => c.id));
        const subjTopicIds = subj.standards.flatMap((s) =>
          s.chapters.flatMap((c) => c.topics.map((t) => t.id))
        );

        const chosenChaptersInSubj = selectedChapterIds.filter((id) =>
          subjChapterIds.includes(id)
        );
        const chosenTopicsInSubj = selectedTopicIds.filter((id) =>
          subjTopicIds.includes(id)
        );

        if (chosenChaptersInSubj.length > 0 || chosenTopicsInSubj.length > 0) {
          subjectSelections[subj.code] = {
            chapterIds: chosenChaptersInSubj,
            topicIds: chosenTopicsInSubj,
            questionCount: getSubjectCount(subj.code),
          };
        }
      }

      // If user selected only in one subject, make sure at least that subject is included
      if (Object.keys(subjectSelections).length === 0 && activeSubjectCode) {
        subjectSelections[activeSubjectCode] = {
          chapterIds: selectedChapterIds,
          topicIds: selectedTopicIds,
          questionCount: getSubjectCount(activeSubjectCode),
        };
      }

      const res = await sampleRandomQuestionsAction({
        examId,
        languages: selectedLanguages,
        subjectSelections,
      });

      if (res.success && res.totalPicked > 0) {
        toast.success(
          `Successfully picked ${res.totalPicked} random questions! Moving to final step...`
        );
        onProceed(res.selectedQuestionsMap);
      } else {
        toast.error(
          res.error || "No approved questions found for your selection. Try selecting more topics."
        );
      }
    } catch (err: any) {
      console.error("Sampling error:", err);
      toast.error(err?.message || "Failed to randomly select questions.");
    } finally {
      setIsSampling(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Step Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-border/60">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
              4
            </span>
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
              Random Mode Selection
            </span>
          </div>
          <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground">
            Select Chapters & Topics for Random Generation
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Check the chapters and topics to include. In the final step, questions will be randomly selected from your choices.
          </p>
        </div>

        {/* Global Summary Badge */}
        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <Badge
            variant="outline"
            className="text-xs py-1 px-3 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 font-bold gap-1.5"
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>
              {totalSelectedChaptersCount} Chapters • {totalSelectedTopicsCount} Topics Selected
            </span>
          </Badge>
        </div>
      </div>

      {/* Loading Taxonomy Skeleton */}
      {isLoadingTaxonomy ? (
        <div className="flex min-h-[380px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border/70 p-12 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <h3 className="font-heading text-base font-bold text-foreground">
            Loading Chapters & Topics...
          </h3>
          <p className="text-xs text-muted-foreground max-w-sm">
            Fetching standard-wise syllabus and question counts for {selectedLanguagesSummary}...
          </p>
        </div>
      ) : taxonomy.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/80 p-12 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-muted-foreground/60 mb-3" />
          <h3 className="font-heading text-base font-bold text-foreground">
            No Syllabus Chapters Available
          </h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
            Please make sure subjects and chapters are configured for this exam pattern.
          </p>
        </div>
      ) : (
        <>
          {/* 1. Subject Tabs with formula counters */}
          <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-muted/60 border border-border/70">
            {taxonomy.map((subject) => {
              const isSubjectActive = subject.code === activeSubjectCode;
              const subjChapterIds = subject.standards.flatMap((s) =>
                s.chapters.map((c) => c.id)
              );
              const selectedInSubject = selectedChapterIds.filter((id) =>
                subjChapterIds.includes(id)
              ).length;

              const countToPick = getSubjectCount(subject.code);
              const subjMarksPerQ = customExamConfig?.marksPerQuestion ?? subject.marksPerQuestion;
              const subjectScore = countToPick * subjMarksPerQ;

              let SubjectIcon = Atom;
              if (subject.code === "CHEMISTRY") SubjectIcon = FlaskConical;
              if (subject.code === "MATHEMATICS") SubjectIcon = Calculator;

              return (
                <button
                  key={subject.code}
                  type="button"
                  id={`random-subject-tab-${subject.code.toLowerCase()}`}
                  onClick={() => setActiveSubjectCode(subject.code)}
                  className={cn(
                    "flex-1 min-w-[200px] flex items-center justify-between gap-3 px-4 py-3 rounded-xl transition-all duration-200 cursor-pointer select-none",
                    isSubjectActive
                      ? "bg-card text-foreground shadow-sm ring-1 ring-border/80 font-bold"
                      : "text-muted-foreground hover:bg-card/50 hover:text-foreground font-medium"
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                        isSubjectActive
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      <SubjectIcon className="h-4 w-4" />
                    </div>

                    <div className="text-left min-w-0">
                      <span className="block truncate text-xs font-bold leading-tight">
                        {subject.title}
                      </span>
                      <span className="text-[11px] text-muted-foreground font-normal">
                        {selectedInSubject} Chapters Selected
                      </span>
                    </div>
                  </div>

                  {/* Formula Score Badge */}
                  <Badge
                    variant={isSubjectActive ? "default" : "secondary"}
                    className={cn(
                      "font-mono text-xs px-2 py-0.5 shrink-0",
                      isSubjectActive && "bg-emerald-600 hover:bg-emerald-600 text-white"
                    )}
                  >
                    {countToPick} Qs × {subjMarksPerQ} = {subjectScore} M
                  </Badge>
                </button>
              );
            })}
          </div>

          {/* 2. Main Two-Column Layout: Left = Standards & Chapters, Right = Topics */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[460px]">
            {/* Left Column: Standard-wise Chapters with Selection Checkboxes */}
            <div className="lg:col-span-6 flex flex-col space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-border/50">
                <div className="flex items-center gap-2">
                  <FolderTree className="h-4 w-4 text-primary" />
                  <span className="text-xs font-bold text-foreground uppercase tracking-wider">
                    Chapters by Standard
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground">
                  Check box to select • Click row to view topics
                </span>
              </div>

              {/* Standard Groups */}
              <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
                {currentSubject?.standards.map((standard) => (
                  <div
                    key={standard.classLevelId || (standard as any).id || standard.classLevelName}
                    className="rounded-2xl border border-border/70 bg-card/60 p-4 space-y-3"
                  >
                    {/* Standard Header */}
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary">
                        {standard.classLevelName}
                      </span>
                      <span className="text-[11px] text-muted-foreground font-medium">
                        {standard.chapters.length} Chapters
                      </span>
                    </div>

                    {/* Chapters List */}
                    <div className="space-y-1.5">
                      {standard.chapters.map((chapter) => {
                        const isChapterActive = chapter.id === activeChapterId;
                        const chapterTopicIds = chapter.topics.map((t) => t.id);

                        // Checkbox state: checked if chapter in selectedChapterIds
                        const isChapterChecked = selectedChapterIds.includes(chapter.id);

                        // Count selected topics in this chapter
                        const selectedTopicsInThisChapter = chapterTopicIds.filter((id) =>
                          selectedTopicIds.includes(id)
                        ).length;

                        return (
                          <div
                            key={chapter.id}
                            id={`random-chapter-row-${chapter.id}`}
                            className={cn(
                              "w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs transition-all duration-150 cursor-pointer border",
                              isChapterActive
                                ? "bg-primary/10 border-primary/40 shadow-xs"
                                : "bg-card/40 hover:bg-accent/40 border-border/50"
                            )}
                            onClick={() => setActiveChapterId(chapter.id)}
                          >
                            <div className="flex items-center gap-2.5 min-w-0 pr-2">
                              {/* Checkbox for Chapter */}
                              <Checkbox
                                id={`checkbox-chapter-${chapter.id}`}
                                checked={isChapterChecked}
                                onClick={(e) => e.stopPropagation()}
                                onCheckedChange={() =>
                                  onToggleChapter(chapter.id, chapterTopicIds)
                                }
                                className="h-4 w-4 shrink-0 cursor-pointer"
                              />

                              <span
                                className={cn(
                                  "truncate font-medium",
                                  isChapterActive
                                    ? "font-bold text-foreground"
                                    : "text-foreground/90"
                                )}
                              >
                                {chapter.name}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {chapter.topics.length > 0 ? (
                                <Badge
                                  variant="secondary"
                                  className={cn(
                                    "text-[10px] px-1.5 py-0 h-4.5 font-semibold",
                                    selectedTopicsInThisChapter > 0 &&
                                      "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                  )}
                                >
                                  {selectedTopicsInThisChapter > 0
                                    ? `${selectedTopicsInThisChapter}/${chapter.topics.length} Topics`
                                    : `${chapter.topics.length} Topics`}
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] px-1.5 py-0 h-4.5 text-muted-foreground"
                                >
                                  {chapter.questionCount} Qs
                                </Badge>
                              )}

                              <ChevronRight
                                className={cn(
                                  "h-4 w-4 transition-transform",
                                  isChapterActive
                                    ? "text-primary translate-x-0.5"
                                    : "text-muted-foreground/40"
                                )}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column: Topics of the Active Chapter with Checkboxes */}
            <div className="lg:col-span-6 flex flex-col space-y-4">
              {activeChapter ? (
                <div className="rounded-2xl border border-border/70 bg-card/70 p-5 shadow-xs space-y-4 flex-1 flex flex-col justify-between">
                  <div className="space-y-4">
                    {/* Chapter Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border/50">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-primary uppercase tracking-wider">
                            {activeChapterStandardName} • Active Chapter
                          </span>
                        </div>
                        <h3 className="font-heading text-lg font-bold text-foreground">
                          {activeChapter.name}
                        </h3>
                      </div>

                      {/* Quick Select / Deselect All Topics Buttons */}
                      {activeChapter.topics.length > 0 && (
                        <div className="flex items-center gap-1.5 self-start sm:self-auto">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            id="btn-select-all-topics"
                            onClick={() =>
                              onSelectAllTopicsInChapter(
                                activeChapter!.id,
                                activeChapter!.topics.map((t) => t.id)
                              )
                            }
                            className="h-7 px-2.5 text-[11px] font-semibold cursor-pointer gap-1"
                          >
                            <CheckSquare className="h-3 w-3 text-emerald-500" />
                            <span>Select All</span>
                          </Button>

                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            id="btn-deselect-all-topics"
                            onClick={() =>
                              onDeselectAllTopicsInChapter(
                                activeChapter!.id,
                                activeChapter!.topics.map((t) => t.id)
                              )
                            }
                            className="h-7 px-2 text-[11px] cursor-pointer text-muted-foreground hover:text-foreground"
                          >
                            <span>Deselect All</span>
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Topics Checklist */}
                    {activeChapter.topics.length > 0 ? (
                      <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                        <div className="text-xs font-semibold text-muted-foreground flex items-center justify-between">
                          <span>Topics Checklist ({activeChapter.topics.length} Topics):</span>
                          <span>Available Questions</span>
                        </div>

                        {activeChapter.topics.map((topic) => {
                          const isTopicChecked = selectedTopicIds.includes(topic.id);
                          const allTopicIdsInChapter = activeChapter!.topics.map((t) => t.id);

                          return (
                            <div
                              key={topic.id}
                              id={`topic-row-${topic.id}`}
                              className={cn(
                                "flex items-center justify-between rounded-xl p-3 border transition-all cursor-pointer",
                                isTopicChecked
                                  ? "bg-primary/5 border-primary/40 ring-1 ring-primary/20 shadow-xs"
                                  : "bg-background/60 border-border/60 hover:border-border"
                              )}
                              onClick={() =>
                                onToggleTopic(
                                  topic.id,
                                  activeChapter!.id,
                                  allTopicIdsInChapter
                                )
                              }
                            >
                              <div className="flex items-center gap-3 min-w-0 pr-3">
                                <Checkbox
                                  id={`checkbox-topic-${topic.id}`}
                                  checked={isTopicChecked}
                                  onClick={(e) => e.stopPropagation()}
                                  onCheckedChange={() =>
                                    onToggleTopic(
                                      topic.id,
                                      activeChapter!.id,
                                      allTopicIdsInChapter
                                    )
                                  }
                                  className="h-4 w-4 shrink-0 cursor-pointer"
                                />

                                <span
                                  className={cn(
                                    "text-xs leading-snug",
                                    isTopicChecked
                                      ? "font-bold text-foreground"
                                      : "text-foreground/80 font-medium"
                                  )}
                                >
                                  {topic.name}
                                </span>
                              </div>

                              <Badge
                                variant={isTopicChecked ? "default" : "secondary"}
                                className={cn(
                                  "text-[10px] py-0 px-2 font-mono shrink-0",
                                  isTopicChecked &&
                                    "bg-primary text-primary-foreground font-bold"
                                )}
                              >
                                {topic.questionCount} Qs
                              </Badge>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-16 text-center rounded-xl border border-dashed border-border/80 p-6 space-y-2">
                        <ListChecks className="h-8 w-8 text-muted-foreground/50" />
                        <h4 className="text-sm font-semibold text-foreground">
                          Direct Chapter Pool
                        </h4>
                        <p className="text-xs text-muted-foreground max-w-xs leading-relaxed">
                          This chapter contains {activeChapter.questionCount} questions directly without sub-topics. Checking the chapter checkbox includes all its questions in the random selection pool.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Summary of questions in this chapter */}
                  <div className="pt-3 border-t border-border/50 flex items-center justify-between text-xs text-muted-foreground">
                    <span>Total Questions in this Chapter:</span>
                    <span className="font-bold text-foreground">
                      {activeChapter.questionCount} Questions
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-24 text-center rounded-2xl border border-dashed border-border/80 p-8 flex-1">
                  <BookOpen className="h-10 w-10 text-muted-foreground/50 mb-3" />
                  <h4 className="text-sm font-semibold text-foreground">Pick a Chapter</h4>
                  <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                    Click any chapter on the left to inspect its topics and customize selection.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* 3. Question Count Configuration Bar */}
          <div className="rounded-2xl border border-border/70 bg-card/80 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-primary block">
                  Questions to Randomly Pick ({currentSubject?.title})
                </span>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Set how many random questions to sample from your selected topics in this subject.
                </p>
              </div>

              {/* Number Selector / Presets */}
              <div className="flex items-center gap-2">
                {Array.from(new Set([10, 20, 25, 30, targetTotalQuestions, perSubjDefault]))
                  .filter((n) => n > 0 && n <= 200)
                  .sort((a, b) => a - b)
                  .map((preset) => (
                    <Button
                      key={preset}
                      type="button"
                      size="sm"
                      variant={currentSubjectQuestionsCount === preset ? "default" : "outline"}
                      onClick={() => onChangeQuestionsCount(activeSubjectCode, preset)}
                      className={cn(
                        "h-8 px-2.5 text-xs font-bold cursor-pointer",
                        currentSubjectQuestionsCount === preset &&
                          "bg-emerald-600 hover:bg-emerald-700 text-white"
                      )}
                    >
                      {preset} Qs
                    </Button>
                  ))}

                <div className="flex items-center border border-border/80 rounded-lg overflow-hidden ml-1">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeQuestionsCount(
                        activeSubjectCode,
                        Math.max(1, currentSubjectQuestionsCount - 1)
                      )
                    }
                    className="px-2 py-1 text-xs font-bold hover:bg-muted cursor-pointer"
                  >
                    -
                  </button>
                  <span className="px-2 text-xs font-mono font-bold text-foreground">
                    {currentSubjectQuestionsCount}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeQuestionsCount(
                        activeSubjectCode,
                        currentSubjectQuestionsCount + 1
                      )
                    }
                    className="px-2 py-1 text-xs font-bold hover:bg-muted cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* 4. Footer Navigation */}
      <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-4 border-t border-border/60">
        <Button
          id="btn-back-to-mode"
          variant="outline"
          size="lg"
          onClick={onBack}
          className="w-full sm:w-auto gap-2 cursor-pointer font-medium"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Creation Mode</span>
        </Button>

        {/* Generate and proceed to Step 5 (Final Step) */}
        <Button
          id="btn-generate-random-paper"
          size="lg"
          disabled={isSampling || (totalSelectedChaptersCount === 0 && totalSelectedTopicsCount === 0)}
          onClick={handleGenerateAndProceed}
          className="w-full sm:w-auto gap-2 cursor-pointer font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md hover:shadow-lg transition-all"
        >
          {isSampling ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Generating Random Paper...</span>
            </>
          ) : (
            <>
              <Shuffle className="h-4 w-4" />
              <span>
                Generate Paper ({totalQuestionsToPick} Qs • {totalMarksEstimate} Marks)
              </span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
