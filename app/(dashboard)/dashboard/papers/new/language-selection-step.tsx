"use client";

import {
  Languages,
  Check,
  HelpCircle,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  BookOpen,
  AlertCircle,
  FileText,
  Loader2,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface LanguageCounts {
  englishCount: number;
  gujaratiCount: number;
  totalForSelected: number;
}

interface LanguageSelectionStepProps {
  selectedExamName?: string;
  selectedLanguages: string[];
  onToggleLanguage: (lang: "ENGLISH" | "GUJARATI") => void;
  counts: LanguageCounts;
  isLoadingCounts?: boolean;
  onBack: () => void;
  onProceed: () => void;
}

export function LanguageSelectionStep({
  selectedExamName,
  selectedLanguages,
  onToggleLanguage,
  counts,
  isLoadingCounts = false,
  onBack,
  onProceed,
}: LanguageSelectionStepProps) {
  const isEnglishSelected = selectedLanguages.includes("ENGLISH");
  const isGujaratiSelected = selectedLanguages.includes("GUJARATI");
  const isBothSelected = isEnglishSelected && isGujaratiSelected;
  const hasAtLeastOne = selectedLanguages.length > 0;

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Step Header */}
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-primary mb-2">
          <span>Step 2</span>
          <span>•</span>
          <span>Paper Medium</span>
          {selectedExamName && (
            <>
              <span>•</span>
              <span className="font-semibold text-foreground">{selectedExamName}</span>
            </>
          )}
        </div>
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Select Question Paper Language
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose the medium of instruction for your exam questions. You can choose a single language or both for a bilingual question paper.
        </p>
      </div>

      {/* Language Selection Cards Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* English Card */}
        <div
          id="language-card-english"
          role="button"
          tabIndex={0}
          onClick={() => onToggleLanguage("ENGLISH")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onToggleLanguage("ENGLISH");
            }
          }}
          className={cn(
            "group relative flex flex-col justify-between rounded-2xl border p-6 text-left transition-all duration-200 cursor-pointer select-none",
            "bg-card/70 hover:bg-card hover:-translate-y-0.5 hover:shadow-md backdrop-blur-sm",
            isEnglishSelected
              ? "border-primary ring-2 ring-primary/20 bg-card shadow-sm"
              : "border-border/70 hover:border-border"
          )}
        >
          <div>
            {/* Header: Checkbox + Language Badge */}
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <Checkbox
                  id="checkbox-english"
                  checked={isEnglishSelected}
                  onCheckedChange={() => onToggleLanguage("ENGLISH")}
                  className="h-5 w-5 rounded-md"
                  onClick={(e) => e.stopPropagation()}
                />
                <span className="font-heading text-2xl font-bold text-foreground">
                  English
                </span>
              </div>

              <Badge
                variant="outline"
                className={cn(
                  "text-xs font-semibold px-2.5 py-0.5",
                  isEnglishSelected
                    ? "bg-primary/10 text-primary border-primary/30"
                    : "bg-muted text-muted-foreground"
                )}
              >
                Medium: English
              </Badge>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              Standard English paper format with complete formulas, diagrams, and English terminology.
            </p>
          </div>

          {/* Question Count Display Below Language Checkbox */}
          <div className="mt-6 pt-4 border-t border-border/50">
            <div
              id="english-available-count"
              className={cn(
                "flex items-center justify-between rounded-xl px-3.5 py-2.5 transition-colors",
                isEnglishSelected
                  ? "bg-primary/5 text-primary border border-primary/20"
                  : "bg-muted/40 text-muted-foreground border border-border/40"
              )}
            >
              <div className="flex items-center gap-2 text-xs font-medium">
                <FileText className="h-4 w-4 shrink-0" />
                <span>Available in Question Bank:</span>
              </div>

              <div className="text-sm font-bold">
                {isLoadingCounts ? (
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                ) : (
                  <span>{counts.englishCount.toLocaleString()} Questions</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Gujarati Card */}
        <div
          id="language-card-gujarati"
          role="button"
          tabIndex={0}
          onClick={() => onToggleLanguage("GUJARATI")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onToggleLanguage("GUJARATI");
            }
          }}
          className={cn(
            "group relative flex flex-col justify-between rounded-2xl border p-6 text-left transition-all duration-200 cursor-pointer select-none",
            "bg-card/70 hover:bg-card hover:-translate-y-0.5 hover:shadow-md backdrop-blur-sm",
            isGujaratiSelected
              ? "border-amber-500 ring-2 ring-amber-500/20 bg-card shadow-sm"
              : "border-border/70 hover:border-border"
          )}
        >
          <div>
            {/* Header: Checkbox + Language Badge */}
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <Checkbox
                  id="checkbox-gujarati"
                  checked={isGujaratiSelected}
                  onCheckedChange={() => onToggleLanguage("GUJARATI")}
                  className="h-5 w-5 rounded-md"
                  onClick={(e) => e.stopPropagation()}
                />
                <span className="font-heading text-2xl font-bold text-foreground">
                  ગુજરાતી (Gujarati)
                </span>
              </div>

              <Badge
                variant="outline"
                className={cn(
                  "text-xs font-semibold px-2.5 py-0.5",
                  isGujaratiSelected
                    ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
                    : "bg-muted text-muted-foreground"
                )}
              >
                માધ્યમ: ગુજરાતી
              </Badge>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              ગુજરાતી માધ્યમ પ્રશ્નપત્ર - GSEB અને રાજ્ય સ્તરની પરીક્ષાઓ માટે પ્રમાણિત શબ્દાવલિ.
            </p>
          </div>

          {/* Question Count Display Below Language Checkbox */}
          <div className="mt-6 pt-4 border-t border-border/50">
            <div
              id="gujarati-available-count"
              className={cn(
                "flex items-center justify-between rounded-xl px-3.5 py-2.5 transition-colors",
                isGujaratiSelected
                  ? "bg-amber-500/5 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                  : "bg-muted/40 text-muted-foreground border border-border/40"
              )}
            >
              <div className="flex items-center gap-2 text-xs font-medium">
                <FileText className="h-4 w-4 shrink-0" />
                <span>પ્રશ્ન બેંકમાં ઉપલબ્ધ:</span>
              </div>

              <div className="text-sm font-bold">
                {isLoadingCounts ? (
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                ) : (
                  <span>{counts.gujaratiCount.toLocaleString()} Questions</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Summary Callout Banner based on selection */}
      <div className="space-y-3">
        {isBothSelected ? (
          <div
            id="bilingual-summary-banner"
            className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm"
          >
            <Sparkles className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold text-foreground">
                Bilingual Exam Paper (English + Gujarati) Selected
              </p>
              <p className="text-xs text-muted-foreground">
                Both languages are active. Questions available with bilingual counterpart will be prioritized.{" "}
                <span className="font-bold text-primary">
                  {counts.totalForSelected.toLocaleString()} bilingual questions available
                </span>{" "}
                in the bank.
              </p>
            </div>
          </div>
        ) : hasAtLeastOne && !isLoadingCounts && counts.totalForSelected === 0 ? (
          <div
            id="no-questions-available-warning"
            className="flex items-start gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
          >
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold">
                No Questions Available for {isBothSelected ? "Bilingual" : isEnglishSelected ? "English" : "Gujarati"} Medium
              </p>
              <p className="text-xs text-muted-foreground">
                There are 0 approved questions available in the question bank for this language selection. Please choose a language that has questions available to proceed.
              </p>
            </div>
          </div>
        ) : hasAtLeastOne ? (
          <div
            id="single-language-summary-banner"
            className="flex items-start gap-3 rounded-2xl border border-border/70 bg-card/60 p-4 text-sm"
          >
            <BookOpen className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold text-foreground">
                Single Language ({isEnglishSelected ? "English" : "Gujarati"}) Selected
              </p>
              <p className="text-xs text-muted-foreground">
                Total questions ready for this paper:{" "}
                <span className="font-bold text-foreground">
                  {counts.totalForSelected.toLocaleString()} questions
                </span>
                .
              </p>
            </div>
          </div>
        ) : (
          <div
            id="no-language-warning"
            className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-600 dark:text-amber-400"
          >
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <p className="text-xs font-medium">
              Please check at least one language (English or Gujarati) to continue with paper creation.
            </p>
          </div>
        )}
      </div>

      {/* Navigation Footer */}
      <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-4 border-t border-border/60">
        <Button
          id="btn-back-to-step1"
          variant="outline"
          size="lg"
          onClick={onBack}
          className="w-full sm:w-auto gap-2 cursor-pointer font-medium"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Exam Selection</span>
        </Button>

        <Button
          id="btn-proceed-step3"
          size="lg"
          disabled={!hasAtLeastOne || isLoadingCounts || counts.totalForSelected === 0}
          title={
            !hasAtLeastOne
              ? "Please select a language"
              : counts.totalForSelected === 0
                ? "Cannot proceed: 0 questions available for this language selection"
                : undefined
          }
          onClick={() => {
            if (hasAtLeastOne && !isLoadingCounts && counts.totalForSelected > 0) {
              onProceed();
            }
          }}
          className="w-full sm:w-auto gap-2 cursor-pointer font-medium shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span>Proceed to Next Step</span>
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
