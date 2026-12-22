"use client";

import { useState, useEffect, useTransition } from "react";
import {
  FileText,
  ArrowRight,
  ArrowLeft,
  ArrowLeftRight,
  Binary,
  ListOrdered,
  Loader2,
  CheckCircle2,
  Sparkles,
  Search,
  Filter,
  Check,
  Layers,
  Award,
  BookOpen,
  HelpCircle,
  Hash,
  Lightbulb,
  X,
  AlertCircle,
  History,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { KaTeXRenderer } from "@/components/shared/katex-text";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  getSelectedQuestionsDetailsAction,
  getReplacementQuestionsAction,
  convertQuestionTypeAction,
  type QuestionReviewDetailDTO,
  type ReplacementQuestionDTO,
} from "../actions";
import { parseMcqOptions, type McqChoice } from "@/lib/question-options";

interface QuestionPreviewStepProps {
  selectedQuestionsMap: Record<string, string[]>;
  selectedLanguages: string[];
  selectedLanguagesSummary?: string;
  selectedExamName?: string;
  currentPaperId?: string;
  onReplaceQuestion: (subjectCode: string, oldQuestionId: string, newQuestionId: string) => void;
  onBack: () => void;
  onProceed: () => void;
}

export function QuestionPreviewStep({
  selectedQuestionsMap,
  selectedLanguages,
  selectedLanguagesSummary = "Gujarati",
  selectedExamName = "JEE-Mains",
  currentPaperId,
  onReplaceQuestion,
  onBack,
  onProceed,
}: QuestionPreviewStepProps) {
  // Questions list state
  const [questions, setQuestions] = useState<QuestionReviewDetailDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filter states
  const [activeSubject, setActiveSubject] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "MCQ" | "NUMERIC">("ALL");
  const [usageFilter, setUsageFilter] = useState<"ALL" | "FRESH" | "USED">("ALL");

  // Track expanded used paper history lists per question
  const [expandedPaperListIds, setExpandedPaperListIds] = useState<Set<string>>(new Set());

  const toggleUsedPapersDetails = (qId: string) => {
    setExpandedPaperListIds((prev) => {
      const next = new Set(prev);
      if (next.has(qId)) next.delete(qId);
      else next.add(qId);
      return next;
    });
  };

  // Replace Question Modal State
  const [replaceTarget, setReplaceTarget] = useState<QuestionReviewDetailDTO | null>(null);
  const [replacementCandidates, setReplacementCandidates] = useState<ReplacementQuestionDTO[]>([]);
  const [replacementSource, setReplacementSource] = useState<{
    chapterName: string | null;
    topicName: string | null;
    subjectName: string;
  } | null>(null);
  const [isLoadingReplacements, setIsLoadingReplacements] = useState(false);
  const [replacingId, setReplacingId] = useState<string | null>(null);

  // Convert Type Modal State
  const [convertTarget, setConvertTarget] = useState<QuestionReviewDetailDTO | null>(null);
  const [customNumericAnswer, setCustomNumericAnswer] = useState<string>("");
  const [isConverting, setIsConverting] = useState(false);

  // Extract all question IDs
  const allQuestionIds = Object.values(selectedQuestionsMap).flat();

  // Load questions details on mount or when allQuestionIds change
  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);

    getSelectedQuestionsDetailsAction(allQuestionIds, currentPaperId)
      .then((data) => {
        if (isMounted) {
          setQuestions(data);
        }
      })
      .catch((err) => {
        console.error("Failed to load questions preview:", err);
        toast.error("Could not load questions preview.");
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [allQuestionIds.join(","), currentPaperId]);

  // Distinct subjects present in selected questions
  const availableSubjects = Array.from(
    new Set(
      questions
        .map((q) => q.subjectCode || q.subjectName)
        .filter(Boolean)
    )
  );

  // Filtered questions list
  const filteredQuestions = questions.filter((q) => {
    // Subject filter
    if (activeSubject !== "ALL") {
      const qSub = (q.subjectCode || q.subjectName || "").toUpperCase();
      if (qSub !== activeSubject.toUpperCase()) return false;
    }

    // Question type filter
    if (typeFilter !== "ALL" && q.questionType !== typeFilter) {
      return false;
    }

    // Paper usage filter
    if (usageFilter === "FRESH" && (q.previousPaperCount ?? 0) > 0) {
      return false;
    }
    if (usageFilter === "USED" && (q.previousPaperCount ?? 0) === 0) {
      return false;
    }

    // Search query
    if (searchQuery.trim()) {
      const qry = searchQuery.toLowerCase();
      const matchText = q.questionText.toLowerCase().includes(qry);
      const matchCode = q.code.toLowerCase().includes(qry);
      const matchChapter = (q.chapterName || "").toLowerCase().includes(qry);
      const matchTopic = (q.topicName || "").toLowerCase().includes(qry);
      if (!matchText && !matchCode && !matchChapter && !matchTopic) return false;
    }

    return true;
  });

  // Calculate stats
  const totalQuestions = questions.length;
  const totalMarks = questions.reduce((sum, q) => sum + (q.marks || 4), 0);
  const mcqCount = questions.filter((q) => q.questionType === "MCQ").length;
  const numericCount = questions.filter((q) => q.questionType === "NUMERIC").length;
  const freshCount = questions.filter((q) => (q.previousPaperCount ?? 0) === 0).length;
  const usedCount = questions.filter((q) => (q.previousPaperCount ?? 0) > 0).length;

  // ─────────────────────────────────────────────────────────────
  // Action: Open Replace Modal
  // ─────────────────────────────────────────────────────────────
  async function handleOpenReplaceModal(question: QuestionReviewDetailDTO) {
    setReplaceTarget(question);
    setIsLoadingReplacements(true);
    setReplacementCandidates([]);
    setReplacementSource(null);

    try {
      const res = await getReplacementQuestionsAction({
        questionId: question.id,
        excludeQuestionIds: allQuestionIds,
        currentPaperId,
      });

      if (res.success && res.questions) {
        setReplacementCandidates(res.questions);
        if (res.sourceQuestion) {
          setReplacementSource(res.sourceQuestion);
        }
      } else {
        toast.error(res.error || "Could not find replacement questions.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load candidate replacements.");
    } finally {
      setIsLoadingReplacements(false);
    }
  }

  // ─────────────────────────────────────────────────────────────
  // Action: Perform Replace Question
  // ─────────────────────────────────────────────────────────────
  async function handleConfirmReplace(newQuestion: ReplacementQuestionDTO) {
    if (!replaceTarget) return;

    setReplacingId(newQuestion.id);
    try {
      // Find subject code for target question
      let subjectCode = replaceTarget.subjectCode || "GENERAL";
      for (const [sub, ids] of Object.entries(selectedQuestionsMap)) {
        if (ids.includes(replaceTarget.id)) {
          subjectCode = sub;
          break;
        }
      }

      onReplaceQuestion(subjectCode, replaceTarget.id, newQuestion.id);

      // Update local preview questions state
      setQuestions((prev) =>
        prev.map((q) =>
          q.id === replaceTarget.id
            ? {
                id: newQuestion.id,
                code: newQuestion.code,
                questionText: newQuestion.questionText,
                questionType: newQuestion.questionType,
                difficulty: newQuestion.difficulty,
                marks: newQuestion.marks,
                options: newQuestion.options,
                answerKey: newQuestion.answerKey,
                explanation: newQuestion.explanation,
                subjectId: replaceTarget.subjectId,
                subjectName: newQuestion.subjectName,
                subjectCode: replaceTarget.subjectCode,
                chapterId: replaceTarget.chapterId,
                chapterName: newQuestion.chapterName,
                topicId: replaceTarget.topicId,
                topicName: newQuestion.topicName,
                previousPaperCount: newQuestion.previousPaperCount ?? 0,
                previousPapers: newQuestion.previousPapers ?? [],
              }
            : q
        )
      );

      toast.success(
        `Replaced question #${replaceTarget.code} with question #${newQuestion.code} from same topic!`
      );
      setReplaceTarget(null);
    } catch (err: any) {
      toast.error(err?.message || "Failed to replace question.");
    } finally {
      setReplacingId(null);
    }
  }

  // ─────────────────────────────────────────────────────────────
  // Action: Open Convert Type Modal
  // ─────────────────────────────────────────────────────────────
  function handleOpenConvertModal(question: QuestionReviewDetailDTO) {
    setConvertTarget(question);

    if (question.questionType === "MCQ") {
      // Pre-fill suggested numeric answer from correct option
      const choices = parseMcqOptions(question.options);
      const correctChoice =
        choices.find((c) => c.isCorrect) ||
        choices.find((c) => c.label.toUpperCase() === (question.answerKey || "").toUpperCase());

      if (correctChoice) {
        // Strip LaTeX math symbols and extract numeric part
        const clean = correctChoice.text.replace(/[\$\\]/g, "").trim();
        setCustomNumericAnswer(clean);
      } else {
        setCustomNumericAnswer("");
      }
    }
  }

  // ─────────────────────────────────────────────────────────────
  // Action: Confirm Convert Question Type
  // ─────────────────────────────────────────────────────────────
  async function handleConfirmConvert(
    targetType: "NUMERIC" | "MCQ",
    targetQuestion?: QuestionReviewDetailDTO
  ) {
    const qTarget = targetQuestion || convertTarget;
    if (!qTarget) return;

    setIsConverting(true);
    try {
      const res = await convertQuestionTypeAction({
        questionId: qTarget.id,
        targetType,
        customAnswerKey: targetType === "NUMERIC" ? customNumericAnswer : undefined,
      });

      if (res.success && res.question) {
        const updatedQ = res.question;
        setQuestions((prev) =>
          prev.map((q) => (q.id === updatedQ.id ? updatedQ : q))
        );

        toast.success(
          targetType === "NUMERIC"
            ? `Question converted to Numeric type (Answer: ${updatedQ.answerKey})`
            : "Question converted back to MCQ type"
        );
        setConvertTarget(null);
      } else {
        toast.error(res.error || "Failed to convert question type.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to convert question type.");
    } finally {
      setIsConverting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Step Header */}
      <div className="flex flex-col gap-3 pb-5 border-b border-border/70 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
              6
            </span>
            <span className="text-xs font-semibold text-primary uppercase tracking-wider">
              Step 6: Questions Preview & Refinement
            </span>
          </div>
          <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            Full Question & Option Preview
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Review complete questions with options, replace any questions from the same chapter & topic, or convert MCQs to numeric questions.
          </p>
        </div>

        {/* Summary Badges */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge
            variant="outline"
            className="bg-primary/10 text-primary border-primary/30 font-semibold px-2.5 py-1"
          >
            {totalQuestions} Questions
          </Badge>
          <Badge
            variant="outline"
            className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 font-semibold px-2.5 py-1"
          >
            {totalMarks} Marks
          </Badge>
          <Badge
            variant="outline"
            className="bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/30 font-semibold px-2.5 py-1"
          >
            {mcqCount} MCQ
          </Badge>
          {numericCount > 0 && (
            <Badge
              variant="outline"
              className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 font-semibold px-2.5 py-1"
            >
              {numericCount} Numeric
            </Badge>
          )}

          {/* Fresh Questions Badge */}
          <Badge
            variant="outline"
            className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 font-semibold px-2.5 py-1 gap-1"
          >
            <Sparkles className="h-3 w-3" />
            <span>{freshCount} Fresh</span>
          </Badge>

          {/* Used Questions Badge */}
          {usedCount > 0 && (
            <Badge
              variant="outline"
              className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40 font-semibold px-2.5 py-1 gap-1"
            >
              <History className="h-3 w-3" />
              <span>{usedCount} Used in Old Papers</span>
            </Badge>
          )}
        </div>
      </div>

      {/* Paper History Notice Banner */}
      {usedCount > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              <strong>Question Reuse Notice:</strong> {usedCount} of the {totalQuestions} questions in this paper were used in previously generated papers. Look for the <span className="inline-flex items-center gap-1 font-bold text-amber-800 dark:text-amber-300 px-1 py-0.5 bg-amber-500/20 rounded">Used in X Papers</span> badge on each question, or click <strong>Replace</strong> to swap for a fresh question.
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setUsageFilter(usageFilter === "USED" ? "ALL" : "USED")}
            className="border-amber-500/40 text-amber-800 dark:text-amber-200 hover:bg-amber-500/20 text-xs h-7 shrink-0 font-bold cursor-pointer"
          >
            {usageFilter === "USED" ? "Show All Questions" : `Filter ${usedCount} Used Questions`}
          </Button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-card border border-border/60">
        {/* Subject Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveSubject("ALL")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
              activeSubject === "ALL"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            All Subjects ({totalQuestions})
          </button>
          {availableSubjects.map((sub) => {
            const count = questions.filter(
              (q) => (q.subjectCode || q.subjectName).toUpperCase() === sub.toUpperCase()
            ).length;
            return (
              <button
                key={sub}
                type="button"
                onClick={() => setActiveSubject(sub)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                  activeSubject.toUpperCase() === sub.toUpperCase()
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {sub} ({count})
              </button>
            );
          })}
        </div>

        {/* Type, Usage & Search Filter */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Question Type Filter */}
          <div className="flex items-center gap-1 border border-border/60 rounded-lg p-0.5 bg-muted/40 text-xs">
            <button
              type="button"
              onClick={() => setTypeFilter("ALL")}
              className={cn(
                "px-2 py-1 rounded-md font-medium cursor-pointer transition-colors",
                typeFilter === "ALL" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground"
              )}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter("MCQ")}
              className={cn(
                "px-2 py-1 rounded-md font-medium cursor-pointer transition-colors",
                typeFilter === "MCQ" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground"
              )}
            >
              MCQ
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter("NUMERIC")}
              className={cn(
                "px-2 py-1 rounded-md font-medium cursor-pointer transition-colors",
                typeFilter === "NUMERIC" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground"
              )}
            >
              Numeric
            </button>
          </div>

          {/* Paper History / Usage Filter */}
          <div className="flex items-center gap-1 border border-border/60 rounded-lg p-0.5 bg-muted/40 text-xs">
            <button
              type="button"
              onClick={() => setUsageFilter("ALL")}
              className={cn(
                "px-2 py-1 rounded-md font-medium cursor-pointer transition-colors",
                usageFilter === "ALL" ? "bg-background text-foreground shadow-xs font-semibold" : "text-muted-foreground"
              )}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setUsageFilter("FRESH")}
              className={cn(
                "px-2 py-1 rounded-md font-medium cursor-pointer transition-colors flex items-center gap-1",
                usageFilter === "FRESH" ? "bg-background text-emerald-700 dark:text-emerald-400 shadow-xs font-bold" : "text-muted-foreground"
              )}
            >
              <Sparkles className="h-3 w-3 text-emerald-500" />
              <span>Fresh ({freshCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setUsageFilter("USED")}
              className={cn(
                "px-2 py-1 rounded-md font-medium cursor-pointer transition-colors flex items-center gap-1",
                usageFilter === "USED" ? "bg-background text-amber-700 dark:text-amber-400 shadow-xs font-bold" : "text-muted-foreground"
              )}
            >
              <History className="h-3 w-3 text-amber-500" />
              <span>Used ({usedCount})</span>
            </button>
          </div>

          {/* Search Input */}
          <div className="input-group input-group-sm" style={{ minWidth: 180, maxWidth: 240 }}>
            <span className="input-group-text bg-body border-end-0 text-body-secondary">
              <Search size={14} />
            </span>
            <Input
              type="text"
              placeholder="Search in questions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="form-control-sm border-start-0 ps-1"
            />
          </div>
        </div>
      </div>

      {/* Questions Preview List */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center p-16 space-y-3 rounded-2xl border border-dashed border-border/80">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm font-medium text-muted-foreground">
            Loading full questions and mathematical formulas...
          </p>
        </div>
      ) : filteredQuestions.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 text-center space-y-3 rounded-2xl border border-dashed border-border/80">
          <HelpCircle className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm font-semibold text-foreground">No questions match your filter</p>
          <p className="text-xs text-muted-foreground max-w-sm">
            Try switching the subject filter or clearing your search query.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setActiveSubject("ALL");
              setTypeFilter("ALL");
              setSearchQuery("");
            }}
          >
            Reset Filters
          </Button>
        </div>
      ) : (
        <div className="space-y-4" id="questions-preview-list">
          {filteredQuestions.map((q, idx) => {
            const isMCQ = q.questionType === "MCQ";
            const isNumeric = q.questionType === "NUMERIC";
            const choices = isMCQ ? parseMcqOptions(q.options) : [];

            // Check if choices contain numeric values (e.g. 15, 3.14, 100)
            const hasNumericOptions = choices.some((c) => /\d/.test(c.text));

            return (
              <div
                key={q.id}
                id={`preview-question-card-${q.id}`}
                className="group relative rounded-2xl border border-border/70 bg-card/70 hover:border-primary/40 transition-all shadow-xs p-5 space-y-4"
              >
                {/* Header row: Question Number, Subject/Chapter/Topic, Badges, and Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-border/50">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold text-xs">
                      #{idx + 1}
                    </span>
                    <span className="text-xs font-mono font-medium text-muted-foreground">
                      ID: {q.code}
                    </span>

                    {/* Subject badge */}
                    <Badge variant="outline" className="text-[11px] font-semibold py-0.5">
                      {q.subjectName}
                    </Badge>

                    {/* Paper Usage Flag with Count Badge */}
                    {(q.previousPaperCount ?? 0) > 0 ? (
                      <Badge
                        variant="outline"
                        id={`question-used-flag-${q.id}`}
                        onClick={() => toggleUsedPapersDetails(q.id)}
                        title={`Used in ${q.previousPaperCount} previously generated paper${q.previousPaperCount! > 1 ? "s" : ""}. Click to view paper list.`}
                        className="bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40 text-[10px] font-bold gap-1 py-0.5 px-2 cursor-pointer hover:bg-amber-500/25 transition-all shadow-xs"
                      >
                        <History className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                        <span>Used in {q.previousPaperCount} Paper{q.previousPaperCount! > 1 ? "s" : ""}</span>
                        {expandedPaperListIds.has(q.id) ? (
                          <ChevronUp className="h-2.5 w-2.5 ml-0.5 opacity-70" />
                        ) : (
                          <ChevronDown className="h-2.5 w-2.5 ml-0.5 opacity-70" />
                        )}
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        id={`question-fresh-flag-${q.id}`}
                        title="Fresh question: Not used in any previously generated paper."
                        className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[10px] font-bold gap-1 py-0.5 px-2"
                      >
                        <Sparkles className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                        <span>Fresh (0 Times Used)</span>
                      </Badge>
                    )}

                    {/* Chapter & Topic breadcrumb */}
                    {q.chapterName && (
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <BookOpen className="h-3 w-3 text-muted-foreground/70" />
                        <span className="truncate max-w-[200px]">{q.chapterName}</span>
                        {q.topicName && (
                          <>
                            <span className="text-muted-foreground/50">›</span>
                            <span className="truncate max-w-[150px]">{q.topicName}</span>
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  {/* Actions & Badges */}
                  <div className="flex items-center gap-2 ml-auto">
                    {/* Difficulty Badge */}
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] font-bold uppercase",
                        q.difficulty === "EASY"
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                          : q.difficulty === "HARD"
                          ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30"
                          : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
                      )}
                    >
                      {q.difficulty}
                    </Badge>

                    {/* Marks Badge */}
                    <Badge variant="outline" className="text-[10px] font-bold text-foreground">
                      {q.marks || 4} Marks
                    </Badge>

                    {/* Type Badge */}
                    {isNumeric ? (
                      <Badge
                        variant="outline"
                        className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40 text-[10px] font-bold gap-1"
                      >
                        <Binary className="h-3 w-3" />
                        <span>Numeric</span>
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/40 text-[10px] font-bold"
                      >
                        MCQ
                      </Badge>
                    )}

                    {/* Action 1: Replace Question from Same Chapter/Topic */}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      id={`replace-btn-${q.id}`}
                      onClick={() => handleOpenReplaceModal(q)}
                      title="Replace with another question from the same chapter & topic"
                      className="h-7 gap-1.5 text-xs font-semibold cursor-pointer border-indigo-500/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10"
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                      <span>Replace</span>
                    </Button>

                    {/* Action 2: Convert MCQ <-> Numeric */}
                    {isMCQ ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        id={`convert-numeric-btn-${q.id}`}
                        onClick={() => handleOpenConvertModal(q)}
                        title={
                          hasNumericOptions
                            ? "Convert MCQ to Numeric type (Numeric value detected in options)"
                            : "Convert MCQ to Numeric type question"
                        }
                        className={cn(
                          "h-7 gap-1.5 text-xs font-semibold cursor-pointer",
                          hasNumericOptions
                            ? "border-amber-500/40 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10"
                            : "border-border text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <Binary className="h-3.5 w-3.5" />
                        <span>Convert to Numeric</span>
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        id={`convert-mcq-btn-${q.id}`}
                        onClick={() => handleConfirmConvert("MCQ", q)}
                        title="Convert back to Multiple Choice Question"
                        className="h-7 gap-1.5 text-xs font-semibold cursor-pointer border-blue-500/30 text-blue-600 dark:text-blue-400 hover:bg-blue-500/10"
                      >
                        <ListOrdered className="h-3.5 w-3.5" />
                        <span>Convert to MCQ</span>
                      </Button>
                    )}
                  </div>
                </div>

                {/* Expanded Previously Used Papers History Drawer */}
                {expandedPaperListIds.has(q.id) && q.previousPapers && q.previousPapers.length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs space-y-2 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between font-bold text-amber-900 dark:text-amber-200 text-[11px]">
                      <span className="flex items-center gap-1.5">
                        <History className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                        <span>Previously Used in {q.previousPaperCount} Paper{q.previousPaperCount! > 1 ? "s" : ""}:</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleUsedPapersDetails(q.id)}
                        className="text-[10px] text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                      >
                        Hide Details
                      </button>
                    </div>
                    <ul className="space-y-1.5 divide-y divide-amber-200/50 dark:divide-amber-800/30">
                      {q.previousPapers.map((p) => (
                        <li key={p.paperId} className="pt-1.5 first:pt-0 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-foreground">
                            • {p.paperTitle}
                          </span>
                          <span className="text-[10px] font-mono text-muted-foreground bg-background/60 px-2 py-0.5 rounded border border-border/50">
                            {new Date(p.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })} &bull; {p.status}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Question Text with KaTeX renderer */}
                <div className="text-sm font-medium text-foreground leading-relaxed">
                  <KaTeXRenderer text={q.questionText} />
                </div>

                {/* Question Options Preview */}
                {isMCQ && choices.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {choices.map((choice) => {
                      const isCorrect =
                        choice.isCorrect ||
                        choice.label.toUpperCase() === (q.answerKey || "").toUpperCase();

                      return (
                        <div
                          key={choice.label}
                          className={cn(
                            "flex items-start gap-2.5 p-2.5 rounded-xl border text-xs transition-colors",
                            isCorrect
                              ? "bg-emerald-500/10 border-emerald-500/40 text-foreground font-medium"
                              : "bg-muted/30 border-border/60 text-muted-foreground"
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-bold text-[11px]",
                              isCorrect
                                ? "bg-emerald-500 text-white"
                                : "bg-muted text-muted-foreground border border-border"
                            )}
                          >
                            {choice.label}
                          </span>
                          <div className="flex-1 overflow-x-auto">
                            <KaTeXRenderer text={choice.text} />
                          </div>
                          {isCorrect && (
                            <Badge
                              variant="outline"
                              className="bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40 text-[10px] font-bold px-1.5 py-0 shrink-0"
                            >
                              Correct
                            </Badge>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Numeric Question Preview Box */}
                {isNumeric && (
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30">
                    <div className="flex items-center gap-2">
                      <Binary className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span className="text-xs font-semibold text-foreground">
                        Numerical Value Question (No MCQ choices on printed copy)
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-muted-foreground font-medium">Answer Key:</span>
                      <span className="px-2.5 py-1 rounded-md bg-background border border-amber-500/40 font-mono font-bold text-amber-700 dark:text-amber-300">
                        {q.answerKey || "Not set"}
                      </span>
                    </div>
                  </div>
                )}

                {/* Explanation (if present) */}
                {q.explanation && (
                  <div className="p-3 rounded-xl bg-muted/40 border border-border/50 text-xs space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-muted-foreground">
                      <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                      <span>Explanation:</span>
                    </div>
                    <div className="text-muted-foreground/90 pl-5">
                      <KaTeXRenderer text={q.explanation} />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom Navigation */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-6 border-t border-border/70">
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={onBack}
          className="w-full sm:w-auto gap-2 cursor-pointer font-medium"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Page & Branding Setup</span>
        </Button>

        <Button
          type="button"
          size="lg"
          id="proceed-to-final-review-btn"
          disabled={totalQuestions === 0}
          onClick={onProceed}
          className="w-full sm:w-auto gap-2 cursor-pointer font-bold shadow-md hover:shadow-lg transition-all"
        >
          <span>Proceed to Final Step</span>
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* Modal 1: Replace Question Dialog                              */}
      {/* ───────────────────────────────────────────────────────────── */}
      {replaceTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-3xl max-h-[85vh] rounded-3xl border border-indigo-500/30 bg-card p-6 shadow-2xl flex flex-col space-y-4">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-border/60 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30">
                    <ArrowLeftRight className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-heading text-lg font-bold text-foreground">
                      Replace Question #{replaceTarget.code}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Pick an alternative question from the same chapter & topic in your school bank.
                    </p>
                  </div>
                </div>

                {/* Breadcrumb Info */}
                {replacementSource && (
                  <div className="mt-2 text-xs text-indigo-600 dark:text-indigo-400 font-medium flex items-center gap-1.5 bg-indigo-500/10 px-2.5 py-1 rounded-md border border-indigo-500/20">
                    <BookOpen className="h-3 w-3" />
                    <span>
                      Chapter: <strong>{replacementSource.chapterName || "General"}</strong>
                    </span>
                    {replacementSource.topicName && (
                      <>
                        <span>•</span>
                        <span>
                          Topic: <strong>{replacementSource.topicName}</strong>
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setReplaceTarget(null)}
                className="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Content: Candidate Replacement Questions */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {isLoadingReplacements ? (
                <div className="flex flex-col items-center justify-center p-12 space-y-2">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  <p className="text-xs text-muted-foreground">
                    Searching questions in same chapter & topic...
                  </p>
                </div>
              ) : replacementCandidates.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-10 text-center space-y-2 border border-dashed rounded-xl">
                  <HelpCircle className="h-7 w-7 text-muted-foreground" />
                  <p className="text-sm font-semibold text-foreground">
                    No replacement questions found
                  </p>
                  <p className="text-xs text-muted-foreground max-w-sm">
                    No other approved questions exist in this specific chapter/topic in your question bank.
                  </p>
                </div>
              ) : (
                replacementCandidates.map((cand, cIdx) => {
                  const isCandMCQ = cand.questionType === "MCQ";
                  const candChoices = isCandMCQ ? parseMcqOptions(cand.options) : [];

                  return (
                    <div
                      key={cand.id}
                      className="p-4 rounded-xl border border-border/70 bg-card hover:border-indigo-500/40 transition-all space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-mono font-bold text-foreground">
                            Option {cIdx + 1} (ID: {cand.code})
                          </span>
                          <Badge variant="outline" className="text-[10px] font-semibold">
                            {cand.difficulty}
                          </Badge>
                          <Badge variant="outline" className="text-[10px] font-semibold">
                            {cand.marks || 4} Marks
                          </Badge>
                          <Badge variant="outline" className="text-[10px] font-semibold">
                            {cand.questionType}
                          </Badge>
                          {(cand.previousPaperCount ?? 0) > 0 ? (
                            <Badge
                              variant="outline"
                              className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40 text-[10px] font-bold gap-1"
                              title={`Used in ${cand.previousPaperCount} previously generated paper${cand.previousPaperCount! > 1 ? "s" : ""}`}
                            >
                              <History className="h-3 w-3 text-amber-600" />
                              <span>Used in {cand.previousPaperCount} Paper{cand.previousPaperCount! > 1 ? "s" : ""}</span>
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[10px] font-bold gap-1"
                              title="Fresh question: Not used in any previously generated paper."
                            >
                              <Sparkles className="h-3 w-3 text-emerald-600" />
                              <span>Fresh (0 Uses)</span>
                            </Badge>
                          )}
                        </div>

                        <Button
                          type="button"
                          size="sm"
                          id={`confirm-swap-${cand.id}`}
                          disabled={replacingId === cand.id}
                          onClick={() => handleConfirmReplace(cand)}
                          className="h-7 gap-1.5 text-xs font-semibold cursor-pointer bg-indigo-600 hover:bg-indigo-700 text-white"
                        >
                          {replacingId === cand.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                          <span>Swap into Paper</span>
                        </Button>
                      </div>

                      {/* Question Text */}
                      <div className="text-xs font-medium text-foreground leading-relaxed">
                        <KaTeXRenderer text={cand.questionText} />
                      </div>

                      {/* Options */}
                      {isCandMCQ && candChoices.length > 0 && (
                        <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                          {candChoices.map((ch) => (
                            <div
                              key={ch.label}
                              className={cn(
                                "flex items-start gap-1.5 p-1.5 rounded-lg border",
                                ch.isCorrect
                                  ? "bg-emerald-500/10 border-emerald-500/40 text-foreground font-medium"
                                  : "bg-muted/20 border-border/50 text-muted-foreground"
                              )}
                            >
                              <span className="font-bold shrink-0">({ch.label})</span>
                              <KaTeXRenderer text={ch.text} />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/60">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setReplaceTarget(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* Modal 2: Convert MCQ to Numeric Dialog                        */}
      {/* ───────────────────────────────────────────────────────────── */}
      {convertTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg rounded-3xl border border-amber-500/30 bg-card p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-border/60 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                  <Binary className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-heading text-lg font-bold text-foreground">
                    Convert to Numeric Question
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Question #{convertTarget.code} will print as a numerical answer question.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConvertTarget(null)}
                className="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Question Text preview */}
            <div className="p-3 rounded-xl bg-muted/40 border border-border/60 text-xs font-medium text-foreground max-h-32 overflow-y-auto">
              <KaTeXRenderer text={convertTarget.questionText} />
            </div>

            {/* Proposed Numeric Answer */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-foreground">
                Numerical Correct Answer Key:
              </label>
              <Input
                type="text"
                value={customNumericAnswer}
                onChange={(e) => setCustomNumericAnswer(e.target.value)}
                placeholder="e.g. 15.5 or 42"
                className="font-mono text-sm"
              />
              <p className="text-[11px] text-muted-foreground">
                On the printed question paper, choices (A, B, C, D) will not be displayed. Students will write their numerical value, and the answer key will evaluate against this number.
              </p>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border/60">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConvertTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isConverting || !customNumericAnswer.trim()}
                onClick={() => handleConfirmConvert("NUMERIC")}
                className="gap-2 cursor-pointer font-semibold bg-amber-600 hover:bg-amber-700 text-white"
              >
                {isConverting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                <span>Confirm & Convert to Numeric</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
