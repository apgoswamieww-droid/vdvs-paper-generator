"use client";

import { useState, useEffect, useTransition } from "react";
import {
  FileText,
  Check,
  CheckCircle2,
  Layers,
  BookOpen,
  ArrowLeft,
  ArrowRight,
  Loader2,
  ChevronRight,
  Atom,
  FlaskConical,
  Calculator,
  FolderTree,
  ListFilter,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { KaTeXRenderer } from "@/components/shared/katex-text";
import { cn } from "@/lib/utils";
import type { CustomExamConfig } from "@/lib/paper-page";
import {
  getExamSubjectTaxonomy,
  getChapterQuestionsAction,
  type ExamSubjectTaxonomyDTO,
  type SubjectStandardDTO,
  type SubjectChapterDTO,
  type QuestionCardDTO,
} from "../actions";

interface ManualQuestionSelectionStepProps {
  examId?: string;
  selectedExamName?: string;
  selectedLanguages: string[];
  selectedModeName?: string;
  customExamConfig?: CustomExamConfig;
  selectedQuestionsMap: Record<string, string[]>; // subjectCode -> questionId[]
  onToggleQuestion: (subjectCode: string, questionId: string) => void;
  onBack: () => void;
  onProceed: () => void;
}

export function ManualQuestionSelectionStep({
  examId = "jee-main",
  selectedExamName = "JEE-Mains",
  selectedLanguages,
  selectedModeName = "Manual",
  customExamConfig,
  selectedQuestionsMap,
  onToggleQuestion,
  onBack,
  onProceed,
}: ManualQuestionSelectionStepProps) {
  const [subjectsTaxonomy, setSubjectsTaxonomy] = useState<ExamSubjectTaxonomyDTO[]>([]);
  const [isLoadingTaxonomy, setIsLoadingTaxonomy] = useState(true);

  // Active Subject Tab (default to first subject, e.g. "PHYSICS")
  const [activeSubjectCode, setActiveSubjectCode] = useState<string>("PHYSICS");

  // Active Selected Chapter ID
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);

  // Active Chapter View Tab: "all" or "topic"
  const [chapterViewTab, setChapterViewTab] = useState<"all" | "topic">("all");

  // Active Selected Topic ID inside Topic Wise tab
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);

  // Questions for active chapter
  const [chapterQuestions, setChapterQuestions] = useState<QuestionCardDTO[]>([]);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);

  // Load Taxonomy on mount
  useEffect(() => {
    let active = true;
    setIsLoadingTaxonomy(true);

    getExamSubjectTaxonomy({ examId, languages: selectedLanguages, customExamConfig })
      .then((data) => {
        if (!active) return;
        setSubjectsTaxonomy(data);
        if (data.length > 0) {
          setActiveSubjectCode(data[0].code);

          // Find first available chapter to auto-select
          const firstStandard = data[0].standards.find((s) => s.chapters.length > 0);
          if (firstStandard && firstStandard.chapters.length > 0) {
            setActiveChapterId(firstStandard.chapters[0].id);
          }
        }
      })
      .catch((err) => {
        console.error("Failed to load taxonomy for Step 4:", err);
      })
      .finally(() => {
        if (active) setIsLoadingTaxonomy(false);
      });

    return () => {
      active = false;
    };
  }, [examId, selectedLanguages, customExamConfig]);

  // When active subject changes, select its first chapter if activeChapter is not in this subject
  const currentSubject = subjectsTaxonomy.find((s) => s.code === activeSubjectCode);

  useEffect(() => {
    if (!currentSubject) return;

    const allSubjectChapters = currentSubject.standards.flatMap((std) => std.chapters);
    const chapterExists = allSubjectChapters.some((c) => c.id === activeChapterId);

    if (!chapterExists && allSubjectChapters.length > 0) {
      setActiveChapterId(allSubjectChapters[0].id);
      setActiveTopicId(null);
    }
  }, [currentSubject, activeSubjectCode, activeChapterId]);

  // Load questions whenever activeChapterId changes
  useEffect(() => {
    if (!activeChapterId) {
      setChapterQuestions([]);
      return;
    }

    let active = true;
    setIsLoadingQuestions(true);

    const isGujarati = selectedLanguages.includes("GUJARATI");
    const medium = isGujarati ? "GUJARATI" : "ENGLISH";

    getChapterQuestionsAction({
      chapterId: activeChapterId,
      medium,
    })
      .then((qs) => {
        if (!active) return;
        setChapterQuestions(qs);
      })
      .catch((err) => {
        console.error("Failed to load questions:", err);
      })
      .finally(() => {
        if (active) setIsLoadingQuestions(false);
      });

    return () => {
      active = false;
    };
  }, [activeChapterId, selectedLanguages]);

  // Currently selected chapter object
  const activeChapter = currentSubject?.standards
    .flatMap((std) => std.chapters)
    .find((ch) => ch.id === activeChapterId);

  // Filter questions for Topic-Wise view if activeTopicId is set
  const displayedQuestions =
    chapterViewTab === "topic" && activeTopicId
      ? chapterQuestions.filter((q) => q.topicId === activeTopicId)
      : chapterQuestions;

  // Question counts & marks calculations per subject
  const marksPerQuestion = currentSubject?.marksPerQuestion ?? 4;

  const totalQuestionsAllSubjects = Object.values(selectedQuestionsMap).reduce(
    (sum, list) => sum + list.length,
    0
  );
  const totalMarksAllSubjects = totalQuestionsAllSubjects * marksPerQuestion;

  function getSubjectCount(code: string): number {
    return selectedQuestionsMap[code]?.length ?? 0;
  }

  function getSubjectMarks(code: string): number {
    const count = getSubjectCount(code);
    return count * marksPerQuestion;
  }

  function parseOptions(options: unknown): { label: string; text: string }[] {
    if (!options) return [];
    if (Array.isArray(options)) return options;
    if (typeof options === "object" && options !== null) {
      const obj = options as any;
      if (Array.isArray(obj.choices)) return obj.choices;
      if (Array.isArray(obj.options)) return obj.options;
    }
    return [];
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Step Header & Grand Total Score */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-border/60">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-primary mb-2">
            <span>Step 4</span>
            <span>•</span>
            <span>{selectedExamName}</span>
            <span>•</span>
            <span className="text-foreground">{selectedLanguages.join(" + ")}</span>
            <span>•</span>
            <Badge variant="outline" className="text-[10px] py-0 px-2 font-semibold">
              {selectedModeName}
            </Badge>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Select Subject Questions
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Browse chapters and topics to handpick questions for each subject.
          </p>
        </div>

        {/* Global Summary Badge */}
        <div className="flex items-center gap-3 bg-card/80 border border-border/80 rounded-2xl px-4 py-2.5 shadow-xs">
          <div className="text-right">
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold block">
              Total Selected
            </span>
            <span className="text-sm font-bold text-foreground">
              {totalQuestionsAllSubjects} Questions
            </span>
          </div>
          <div className="h-8 w-px bg-border" />
          <div>
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold block">
              Total Marks
            </span>
            <span className="text-sm font-bold text-primary">
              {totalMarksAllSubjects} Marks
            </span>
          </div>
        </div>
      </div>

      {isLoadingTaxonomy ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mb-3" />
          <p className="text-sm text-muted-foreground">Loading subjects and chapters...</p>
        </div>
      ) : (
        <>
          {/* Three Subject Tabs for JEE Main (Physics, Chemistry, Mathematics) */}
          <div className="flex flex-wrap gap-2.5 border-b border-border/70 pb-3" role="tablist">
            {subjectsTaxonomy.map((subj) => {
              const isActive = activeSubjectCode === subj.code;
              const count = getSubjectCount(subj.code);
              const marks = getSubjectMarks(subj.code);
              const marksEach = subj.marksPerQuestion;

              let SubjIcon = Atom;
              if (subj.code === "CHEMISTRY") SubjIcon = FlaskConical;
              if (subj.code === "MATHEMATICS") SubjIcon = Calculator;

              return (
                <button
                  key={subj.code}
                  id={`subject-tab-${subj.code.toLowerCase()}`}
                  role="tab"
                  aria-selected={isActive}
                  type="button"
                  onClick={() => setActiveSubjectCode(subj.code)}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-2xl px-4 py-3 text-left transition-all duration-200 cursor-pointer select-none",
                    "border",
                    isActive
                      ? "bg-primary text-primary-foreground border-primary shadow-md"
                      : "bg-card/70 text-foreground border-border/70 hover:bg-card hover:border-border"
                  )}
                >
                  <div
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-xl transition-colors",
                      isActive
                        ? "bg-primary-foreground/15 text-primary-foreground"
                        : "bg-primary/10 text-primary"
                    )}
                  >
                    <SubjIcon className="h-5 w-5" />
                  </div>

                  <div>
                    <div className="text-xs font-bold truncate max-w-[170px]">
                      {subj.title}
                    </div>

                    {/* Exact Formula Counter: count X 4 = marks (initial: 0 X 4 = 0) */}
                    <div
                      id={`subject-score-${subj.code.toLowerCase()}`}
                      className={cn(
                        "mt-0.5 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-mono font-bold tracking-tight",
                        isActive
                          ? "bg-primary-foreground/20 text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      <span>{count} X {marksEach} = {marks}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Subject Content: Standards & Chapters (Left) + Questions View (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[500px]">
            {/* Left Column: Standards & Chapters List */}
            <div className="lg:col-span-4 space-y-4">
              <div className="flex items-center justify-between pb-1 border-b border-border/50">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <FolderTree className="h-3.5 w-3.5" />
                  Standards & Chapters
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {currentSubject?.title}
                </span>
              </div>

              <div className="space-y-4 max-h-[600px] overflow-y-auto pr-1">
                {currentSubject?.standards.map((standard) => (
                  <div
                    key={standard.classLevelId}
                    className="rounded-2xl border border-border/60 bg-card/40 p-3.5 space-y-2 backdrop-blur-xs"
                  >
                    {/* Standard Title (e.g. Std 11 / Std 12) */}
                    <div className="flex items-center justify-between px-1">
                      <span className="font-heading text-sm font-bold text-foreground">
                        {standard.classLevelName}
                      </span>
                      <span className="text-[11px] text-muted-foreground font-medium">
                        {standard.chapters.length} Chapters
                      </span>
                    </div>

                    {/* Chapters List under this Standard */}
                    <div className="space-y-1">
                      {standard.chapters.map((chapter) => {
                        const isChapterActive = activeChapterId === chapter.id;

                        // Count how many questions are selected in this specific chapter
                        const selectedInChapter =
                          selectedQuestionsMap[activeSubjectCode]?.filter((qId) =>
                            chapterQuestions.some((q) => q.id === qId && q.chapterId === chapter.id)
                          ).length ?? 0;

                        return (
                          <button
                            key={chapter.id}
                            id={`chapter-btn-${chapter.id}`}
                            type="button"
                            onClick={() => {
                              setActiveChapterId(chapter.id);
                              setActiveTopicId(null);
                            }}
                            className={cn(
                              "w-full flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-all duration-150 cursor-pointer",
                              isChapterActive
                                ? "bg-primary/10 text-primary font-bold border border-primary/30 shadow-xs"
                                : "text-foreground/90 hover:bg-accent/40 border border-transparent"
                            )}
                          >
                            <span className="truncate pr-2 font-medium">
                              {chapter.name}
                            </span>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {chapter.questionCount > 0 ? (
                                <Badge
                                  variant="secondary"
                                  className="text-[10px] px-1.5 py-0 h-4.5 font-semibold"
                                >
                                  {chapter.questionCount} Qs
                                </Badge>
                              ) : (
                                <span className="text-[10px] text-muted-foreground opacity-60">
                                  0 Qs
                                </span>
                              )}

                              {selectedInChapter > 0 && (
                                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                                  {selectedInChapter}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column: Selected Chapter Details & Questions Browser */}
            <div className="lg:col-span-8 flex flex-col space-y-4">
              {activeChapter ? (
                <div className="rounded-2xl border border-border/70 bg-card/70 p-5 shadow-xs space-y-4 flex-1">
                  {/* Chapter Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border/50">
                    <div>
                      <span className="text-[11px] font-semibold text-primary uppercase tracking-wider block">
                        Selected Chapter
                      </span>
                      <h3 className="font-heading text-lg font-bold text-foreground">
                        {activeChapter.name}
                      </h3>
                    </div>

                    {/* TWO TABS: 1. All Questions, 2. Topic Wise */}
                    <div className="flex items-center bg-muted/60 p-1 rounded-xl self-start sm:self-auto border border-border/50">
                      <button
                        type="button"
                        id="tab-all-questions"
                        onClick={() => {
                          setChapterViewTab("all");
                          setActiveTopicId(null);
                        }}
                        className={cn(
                          "px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer",
                          chapterViewTab === "all"
                            ? "bg-card text-foreground shadow-xs font-bold"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        1. All Questions ({chapterQuestions.length})
                      </button>

                      <button
                        type="button"
                        id="tab-topic-wise"
                        onClick={() => {
                          setChapterViewTab("topic");
                          if (activeChapter.topics.length > 0 && !activeTopicId) {
                            setActiveTopicId(activeChapter.topics[0].id);
                          }
                        }}
                        className={cn(
                          "px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer",
                          chapterViewTab === "topic"
                            ? "bg-card text-foreground shadow-xs font-bold"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        2. Topic Wise ({activeChapter.topics.length})
                      </button>
                    </div>
                  </div>

                  {/* Sub-view for Topic Wise: Topic selection pills */}
                  {chapterViewTab === "topic" && (
                    <div className="space-y-2 pb-2 border-b border-border/40">
                      <span className="text-[11px] font-semibold text-muted-foreground block">
                        Select a Topic to filter questions:
                      </span>
                      <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                        {activeChapter.topics.map((topic) => {
                          const isTopicActive = activeTopicId === topic.id;
                          const topicQuestionsCount = chapterQuestions.filter(
                            (q) => q.topicId === topic.id
                          ).length;

                          return (
                            <button
                              key={topic.id}
                              type="button"
                              onClick={() => setActiveTopicId(topic.id)}
                              className={cn(
                                "flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs transition-all cursor-pointer border",
                                isTopicActive
                                  ? "bg-primary text-primary-foreground border-primary font-semibold shadow-xs"
                                  : "bg-card hover:bg-muted text-foreground border-border/60"
                              )}
                            >
                              <span>{topic.name}</span>
                              <span
                                className={cn(
                                  "text-[10px] font-mono px-1 rounded-sm",
                                  isTopicActive ? "bg-primary-foreground/20" : "bg-muted"
                                )}
                              >
                                {topicQuestionsCount}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Questions List */}
                  {isLoadingQuestions ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                      <Loader2 className="h-6 w-6 animate-spin text-primary mb-2" />
                      <p className="text-xs text-muted-foreground">Loading questions...</p>
                    </div>
                  ) : displayedQuestions.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl border border-dashed border-border/80 p-8">
                      <BookOpen className="h-8 w-8 text-muted-foreground/60 mb-2" />
                      <h4 className="text-sm font-semibold text-foreground">No questions found</h4>
                      <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                        {chapterViewTab === "topic"
                          ? "There are no approved questions under this topic yet."
                          : "There are no approved questions for this chapter in this language yet."}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4 max-h-[550px] overflow-y-auto pr-1">
                      {displayedQuestions.map((q, idx) => {
                        const isSelected = (
                          selectedQuestionsMap[activeSubjectCode] ?? []
                        ).includes(q.id);

                        const choices = parseOptions(q.options);

                        return (
                          <div
                            key={q.id}
                            id={`question-card-${q.id}`}
                            className={cn(
                              "rounded-2xl border p-4 transition-all duration-200 text-left space-y-3",
                              isSelected
                                ? "border-primary/80 bg-primary/5 ring-1 ring-primary/20 shadow-xs"
                                : "border-border/70 bg-card hover:border-border"
                            )}
                          >
                            {/* Question Header: Badges & Checkbox Toggle */}
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-bold text-foreground">
                                  #{q.code}
                                </span>
                                <Badge variant="outline" className="text-[10px] py-0 px-2 font-medium">
                                  {q.questionType}
                                </Badge>
                                <Badge
                                  variant="secondary"
                                  className={cn(
                                    "text-[10px] py-0 px-2 font-medium",
                                    q.difficulty === "EASY" && "text-emerald-500",
                                    q.difficulty === "MEDIUM" && "text-amber-500",
                                    q.difficulty === "HARD" && "text-rose-500"
                                  )}
                                >
                                  {q.difficulty}
                                </Badge>
                                <span className="text-[11px] font-semibold text-primary">
                                  +{q.marks || marksPerQuestion} Marks
                                </span>
                              </div>

                              {/* Question Selection Toggle Option */}
                              <Button
                                type="button"
                                id={`select-question-btn-${q.id}`}
                                size="sm"
                                variant={isSelected ? "default" : "outline"}
                                onClick={() => onToggleQuestion(activeSubjectCode, q.id)}
                                className={cn(
                                  "gap-1.5 text-xs font-semibold cursor-pointer h-8",
                                  isSelected && "bg-primary text-primary-foreground shadow-xs"
                                )}
                              >
                                <Checkbox
                                  checked={isSelected}
                                  className="h-3.5 w-3.5 pointer-events-none"
                                />
                                <span>{isSelected ? "Selected" : "Select Question"}</span>
                              </Button>
                            </div>

                            {/* Question Text with KaTeX Rendering */}
                            <div className="text-sm font-medium text-foreground leading-relaxed pt-1">
                              <KaTeXRenderer text={q.questionText} />
                            </div>

                            {/* Options if MCQ */}
                            {choices.length > 0 && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
                                {choices.map((choice, cIdx) => (
                                  <div
                                    key={cIdx}
                                    className="flex items-start gap-2 rounded-xl border border-border/50 bg-background/60 p-2"
                                  >
                                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-muted font-bold text-[10px] text-foreground">
                                      {choice.label || String.fromCharCode(65 + cIdx)}
                                    </span>
                                    <span className="flex-1 text-foreground/90 leading-tight pt-0.5">
                                      <KaTeXRenderer text={choice.text} />
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Topic Tag if exists */}
                            {q.topicName && (
                              <div className="text-[11px] text-muted-foreground/80 pt-1 border-t border-border/40 flex items-center gap-1.5">
                                <span>Topic:</span>
                                <span className="font-medium text-foreground/90">{q.topicName}</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-24 text-center rounded-2xl border border-dashed border-border/80 p-8 flex-1">
                  <BookOpen className="h-10 w-10 text-muted-foreground/50 mb-3" />
                  <h4 className="text-sm font-semibold text-foreground">Pick a Chapter</h4>
                  <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                    Select a chapter from the list on the left to browse and select questions.
                  </p>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Footer Navigation */}
      <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-4 border-t border-border/60">
        <Button
          id="btn-back-to-step3"
          variant="outline"
          size="lg"
          onClick={onBack}
          className="w-full sm:w-auto gap-2 cursor-pointer font-medium"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Creation Mode</span>
        </Button>

        <Button
          id="btn-proceed-step5"
          size="lg"
          disabled={totalQuestionsAllSubjects === 0}
          onClick={onProceed}
          className="w-full sm:w-auto gap-2 cursor-pointer font-medium shadow-md hover:shadow-lg transition-all"
        >
          <span>Review Paper ({totalQuestionsAllSubjects} Qs • {totalMarksAllSubjects} Marks)</span>
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
