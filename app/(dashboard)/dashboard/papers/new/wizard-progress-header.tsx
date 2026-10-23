"use client";

import { Check, Award, Languages, BookOpen, Layers, CheckCircle2, Sliders, Eye } from "lucide-react";
import { cn } from "@/lib/utils";

export interface WizardStepDef {
  number: number;
  id: string;
  title: string;
  shortLabel: string;
  icon: React.ElementType;
}

export const WIZARD_STEPS: WizardStepDef[] = [
  {
    number: 1,
    id: "exam-selection",
    title: "Exam Pattern",
    shortLabel: "Step 1",
    icon: Award,
  },
  {
    number: 2,
    id: "language-selection",
    title: "Language / Medium",
    shortLabel: "Step 2",
    icon: Languages,
  },
  {
    number: 3,
    id: "creation-mode",
    title: "Creation Mode",
    shortLabel: "Step 3",
    icon: BookOpen,
  },
  {
    number: 4,
    id: "question-selection",
    title: "Question Selection",
    shortLabel: "Step 4",
    icon: Layers,
  },
  {
    number: 5,
    id: "page-setup",
    title: "Page & Branding",
    shortLabel: "Step 5",
    icon: Sliders,
  },
  {
    number: 6,
    id: "question-preview",
    title: "Question Preview",
    shortLabel: "Step 6",
    icon: Eye,
  },
  {
    number: 7,
    id: "final-review",
    title: "Final Step",
    shortLabel: "Step 7",
    icon: CheckCircle2,
  },
];

interface WizardProgressHeaderProps {
  currentStep: number;
  onStepClick: (stepNumber: number) => void;
  selectedExamName?: string;
  selectedLanguagesSummary?: string;
  selectedModeName?: string;
  selectedQuestionsSummary?: string;
  selectedLayoutSummary?: string;
}

export function WizardProgressHeader({
  currentStep,
  onStepClick,
  selectedExamName,
  selectedLanguagesSummary,
  selectedModeName,
  selectedQuestionsSummary,
  selectedLayoutSummary,
}: WizardProgressHeaderProps) {
  return (
    <div className="w-full rounded-2xl border border-border/70 bg-card/80 p-4 sm:p-5 shadow-sm backdrop-blur-md">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2 sm:gap-2.5">
        {WIZARD_STEPS.map((step) => {
          const isCurrent = currentStep === step.number;
          const isCompleted = currentStep > step.number;
          // Steps 1 through 7 are active and clickable
          const isAccessible = step.number <= 7 || isCompleted;
          const Icon = step.icon;

          // Contextual summary for each step
          let summary = "";
          if (step.number === 1 && selectedExamName) {
            summary = selectedExamName;
          } else if (step.number === 2 && selectedLanguagesSummary) {
            summary = selectedLanguagesSummary;
          } else if (step.number === 3 && selectedModeName) {
            summary = selectedModeName;
          } else if (step.number === 4 && selectedQuestionsSummary) {
            summary = selectedQuestionsSummary;
          } else if (step.number === 5) {
            summary = selectedLayoutSummary || "Border & Columns";
          } else if (step.number === 6) {
            summary = "Preview & Replace";
          } else if (step.number === 7) {
            summary = "Save & Export";
          }

          return (
            <button
              key={step.id}
              id={`wizard-step-btn-${step.number}`}
              type="button"
              disabled={!isAccessible}
              onClick={() => onStepClick(step.number)}
              className={cn(
                "group relative flex items-center gap-3 rounded-xl p-3 text-left transition-all duration-200 select-none",
                isAccessible ? "cursor-pointer hover:bg-accent/40" : "cursor-not-allowed opacity-50",
                isCurrent && "bg-primary/10 border border-primary/30 shadow-xs",
                !isCurrent && isCompleted && "hover:border-primary/20"
              )}
            >
              {/* Step Icon / Number Indicator */}
              <div
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-bold text-xs transition-all",
                  isCurrent && "bg-primary text-primary-foreground shadow-sm ring-2 ring-primary/30",
                  isCompleted && "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30",
                  !isCurrent && !isCompleted && "bg-muted text-muted-foreground border border-border/80"
                )}
              >
                {isCompleted ? (
                  <Check className="h-4 w-4 stroke-[3]" />
                ) : (
                  <span>{step.number}</span>
                )}
              </div>

              {/* Text Info */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {step.shortLabel}
                  </span>
                  {isCurrent && (
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                  )}
                </div>

                <div className="truncate text-xs font-bold text-foreground">
                  {step.title}
                </div>

                {summary ? (
                  <div className="truncate text-[11px] font-medium text-primary">
                    {summary}
                  </div>
                ) : (
                  <div className="truncate text-[11px] text-muted-foreground/80">
                    {isCurrent ? "Active Step" : isCompleted ? "Completed" : "Upcoming"}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
