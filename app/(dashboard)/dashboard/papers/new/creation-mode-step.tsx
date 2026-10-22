"use client";

import {
  MousePointerClick,
  Shuffle,
  BrainCircuit,
  Check,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  SlidersHorizontal,
  CheckCircle2,
  Zap,
  Target,
  FileCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type CreationMode = "manual" | "random" | "expert";

export interface CreationModeCardItem {
  id: CreationMode;
  name: string;
  badge: string;
  tagline: string;
  description: string;
  features: string[];
  icon: React.ElementType;
  colorScheme: {
    borderActive: string;
    badgeBg: string;
    badgeText: string;
    iconBg: string;
    iconColor: string;
    glow: string;
  };
}

const CREATION_MODES: CreationModeCardItem[] = [
  {
    id: "manual",
    name: "Manual",
    badge: "Full Control",
    tagline: "Handpick Every Question",
    description: "Browse the question bank, filter by chapters & difficulty, and manually add individual questions to custom sections.",
    features: [
      "Select specific questions one-by-one",
      "Custom section titles & instructions",
      "Preview formulas & equations before adding",
      "Drag & reorder questions freely",
    ],
    icon: MousePointerClick,
    colorScheme: {
      borderActive: "border-blue-500 ring-2 ring-blue-500/30",
      badgeBg: "bg-blue-500/10 border-blue-500/30",
      badgeText: "text-blue-600 dark:text-blue-400",
      iconBg: "bg-blue-500/10",
      iconColor: "text-blue-500",
      glow: "hover:shadow-blue-500/10",
    },
  },
  {
    id: "random",
    name: "Random",
    badge: "1-Click Speed",
    tagline: "Quick Automated Generation",
    description: "Fast-track exam creation. Set total marks and target difficulty, and let the system intelligently pick random questions across chapters.",
    features: [
      "Instant paper generation in seconds",
      "Balanced representation across chapters",
      "Automated Easy / Medium / Hard ratio",
      "Swap any auto-selected question anytime",
    ],
    icon: Shuffle,
    colorScheme: {
      borderActive: "border-emerald-500 ring-2 ring-emerald-500/30",
      badgeBg: "bg-emerald-500/10 border-emerald-500/30",
      badgeText: "text-emerald-600 dark:text-emerald-400",
      iconBg: "bg-emerald-500/10",
      iconColor: "text-emerald-500",
      glow: "hover:shadow-emerald-500/10",
    },
  },
  {
    id: "expert",
    name: "Expert",
    badge: "Blueprint Matrix",
    tagline: "Granular Rule-Based Blueprint",
    description: "Precision blueprint architecture. Define exact chapter weightage, marks per question, Bloom's taxonomy, and multiple sets.",
    features: [
      "Chapter-wise question count & marks mapping",
      "Multiple sets (Set A, B, C, D) with seeded shuffle",
      "Strict negative marking rules per section",
      "Compliant with board & competitive exam guidelines",
    ],
    icon: BrainCircuit,
    colorScheme: {
      borderActive: "border-purple-500 ring-2 ring-purple-500/30",
      badgeBg: "bg-purple-500/10 border-purple-500/30",
      badgeText: "text-purple-600 dark:text-purple-400",
      iconBg: "bg-purple-500/10",
      iconColor: "text-purple-500",
      glow: "hover:shadow-purple-500/10",
    },
  },
];

interface CreationModeStepProps {
  selectedExamName?: string;
  selectedLanguagesSummary?: string;
  selectedMode: CreationMode | null;
  onSelectMode: (mode: CreationMode) => void;
  onBack: () => void;
  onProceed: () => void;
}

export function CreationModeStep({
  selectedExamName,
  selectedLanguagesSummary,
  selectedMode,
  onSelectMode,
  onBack,
  onProceed,
}: CreationModeStepProps) {
  const selectedItem = CREATION_MODES.find((m) => m.id === selectedMode);

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Step Header */}
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-primary mb-2">
          <span>Step 3</span>
          <span>•</span>
          <span>Paper Creation Mode</span>
          {selectedExamName && (
            <>
              <span>•</span>
              <span className="font-semibold text-foreground">{selectedExamName}</span>
            </>
          )}
          {selectedLanguagesSummary && (
            <>
              <span>•</span>
              <span className="text-muted-foreground">{selectedLanguagesSummary}</span>
            </>
          )}
        </div>
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          How would you like to build your paper?
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose between handpicking questions manually, rapid random auto-generation, or deep expert blueprint rules.
        </p>
      </div>

      {/* 3 Options: Manual, Random, Expert Cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {CREATION_MODES.map((mode) => {
          const isSelected = selectedMode === mode.id;
          const Icon = mode.icon;

          return (
            <div
              key={mode.id}
              id={`creation-mode-${mode.id}`}
              role="button"
              tabIndex={0}
              onClick={() => onSelectMode(mode.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectMode(mode.id);
                }
              }}
              className={cn(
                "group relative flex flex-col justify-between rounded-2xl border p-6 text-left transition-all duration-200 cursor-pointer select-none",
                "bg-card/70 hover:bg-card hover:-translate-y-0.5 hover:shadow-lg backdrop-blur-sm",
                mode.colorScheme.glow,
                isSelected
                  ? cn("bg-card shadow-md", mode.colorScheme.borderActive)
                  : "border-border/70 hover:border-border"
              )}
            >
              <div>
                {/* Header Icon + Badge + Check indicator */}
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div
                    className={cn(
                      "flex h-12 w-12 items-center justify-center rounded-2xl transition-transform group-hover:scale-105 shadow-inner",
                      mode.colorScheme.iconBg,
                      mode.colorScheme.iconColor
                    )}
                  >
                    <Icon className="h-6 w-6 stroke-[2]" />
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-xs font-semibold px-2.5 py-0.5",
                        mode.colorScheme.badgeBg,
                        mode.colorScheme.badgeText
                      )}
                    >
                      {mode.badge}
                    </Badge>

                    <div
                      className={cn(
                        "flex h-6 w-6 items-center justify-center rounded-full border transition-all",
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground scale-100"
                          : "border-border/80 bg-background/50 text-transparent opacity-40 group-hover:opacity-80"
                      )}
                    >
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </div>
                  </div>
                </div>

                {/* Mode Name & Tagline */}
                <div className="space-y-1">
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    {mode.tagline}
                  </span>
                  <h3 className="font-heading text-2xl font-bold text-foreground tracking-tight group-hover:text-primary transition-colors">
                    {mode.name}
                  </h3>
                </div>

                {/* Description */}
                <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                  {mode.description}
                </p>
              </div>

              {/* Feature Highlights */}
              <div className="mt-6 pt-4 border-t border-border/50 space-y-2">
                <span className="text-[11px] font-semibold text-foreground/80 uppercase tracking-wider block">
                  Key Features:
                </span>
                <ul className="space-y-1.5">
                  {mode.features.map((feature, fIdx) => (
                    <li
                      key={fIdx}
                      className="flex items-start gap-2 text-xs text-muted-foreground"
                    >
                      <Check className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Mode Summary Bar */}
      {selectedItem && (
        <div
          id="selected-mode-bar"
          className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:px-6 shadow-sm animate-in fade-in slide-in-from-bottom-2 duration-200"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Creation Mode: <span className="text-primary font-bold">{selectedItem.name}</span>
              </p>
              <p className="text-xs text-muted-foreground">
                {selectedItem.tagline} • {selectedItem.badge}
              </p>
            </div>
          </div>

          <Button
            id="proceed-with-mode-btn"
            size="lg"
            className="w-full sm:w-auto gap-2 font-medium cursor-pointer shadow-md hover:shadow-lg transition-all"
            onClick={onProceed}
          >
            <span>Proceed with {selectedItem.name}</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Navigation Footer */}
      <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-4 border-t border-border/60">
        <Button
          id="btn-back-to-step2"
          variant="outline"
          size="lg"
          onClick={onBack}
          className="w-full sm:w-auto gap-2 cursor-pointer font-medium"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Language Selection</span>
        </Button>

        <Button
          id="btn-proceed-step4"
          size="lg"
          disabled={!selectedMode}
          onClick={onProceed}
          className="w-full sm:w-auto gap-2 cursor-pointer font-medium shadow-md hover:shadow-lg transition-all"
        >
          <span>Continue to Next Step</span>
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
