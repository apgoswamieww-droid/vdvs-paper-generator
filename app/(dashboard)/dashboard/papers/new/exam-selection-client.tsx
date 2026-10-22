"use client";

import { useState } from "react";
import {
  Atom,
  Flame,
  HeartPulse,
  GraduationCap,
  Sparkles,
  Clock,
  Award,
  HelpCircle,
  ArrowRight,
  CheckCircle2,
  Check,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { CustomExamConfigPanel } from "./custom-exam-config-panel";
import type { CustomExamConfig } from "@/lib/paper-page";

export type ExamPresetId =
  | "jee-main"
  | "jee-advanced"
  | "neet"
  | "gujcet"
  | "custom";

export interface ExamCardItem {
  id: ExamPresetId;
  name: string;
  badge: string;
  tag: string;
  description: string;
  duration: string;
  totalMarks: string;
  questionsCount: string;
  markingScheme: string;
  subjects: string[];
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

const EXAM_CARDS: ExamCardItem[] = [
  {
    id: "jee-main",
    name: "JEE-Mains",
    badge: "NTA Pattern",
    tag: "Engineering Entrance",
    description: "National Testing Agency pattern for B.E. / B.Tech admissions across NITs, IIITs & CFTIs.",
    duration: "180 mins",
    totalMarks: "300 Marks",
    questionsCount: "75 Questions",
    markingScheme: "+4 / -1 Marking",
    subjects: ["Physics", "Chemistry", "Mathematics"],
    icon: Atom,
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
    id: "jee-advanced",
    name: "JEE-Advanced",
    badge: "IIT Pattern",
    tag: "IIT Entrance",
    description: "Rigorous analytical exam conducted by IITs with single, multiple-correct & numerical sections.",
    duration: "180 mins",
    totalMarks: "180 Marks",
    questionsCount: "54 Questions",
    markingScheme: "+3/+4, -1 Partial",
    subjects: ["Physics", "Chemistry", "Mathematics"],
    icon: Flame,
    colorScheme: {
      borderActive: "border-rose-500 ring-2 ring-rose-500/30",
      badgeBg: "bg-rose-500/10 border-rose-500/30",
      badgeText: "text-rose-600 dark:text-rose-400",
      iconBg: "bg-rose-500/10",
      iconColor: "text-rose-500",
      glow: "hover:shadow-rose-500/10",
    },
  },
  {
    id: "neet",
    name: "NEET",
    badge: "NTA Medical",
    tag: "Medical Entrance",
    description: "National standard single-window entrance exam for MBBS, BDS, AYUSH & veterinary colleges.",
    duration: "200 mins",
    totalMarks: "720 Marks",
    questionsCount: "180 Questions",
    markingScheme: "+4 / -1 Marking",
    subjects: ["Physics", "Chemistry", "Botany", "Zoology"],
    icon: HeartPulse,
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
    id: "gujcet",
    name: "GUJCET",
    badge: "GSEB Board",
    tag: "State Engineering & Pharmacy",
    description: "Gujarat Common Entrance Test conducted by GSEB for degree engineering & pharmacy admissions.",
    duration: "180 mins",
    totalMarks: "120 Marks",
    questionsCount: "120 Questions",
    markingScheme: "+1 / -0.25 Marking",
    subjects: ["Physics", "Chemistry", "Maths / Biology"],
    icon: GraduationCap,
    colorScheme: {
      borderActive: "border-amber-500 ring-2 ring-amber-500/30",
      badgeBg: "bg-amber-500/10 border-amber-500/30",
      badgeText: "text-amber-600 dark:text-amber-400",
      iconBg: "bg-amber-500/10",
      iconColor: "text-amber-500",
      glow: "hover:shadow-amber-500/10",
    },
  },
  {
    id: "custom",
    name: "CUSTOM",
    badge: "Flexible Paper",
    tag: "School Assessment & Unit Tests",
    description: "Full freedom to configure custom duration, marks, question types, chapters, and sections.",
    duration: "Flexible",
    totalMarks: "Custom Marks",
    questionsCount: "Custom Questions",
    markingScheme: "Configurable Marking",
    subjects: ["Any Subject / Medium"],
    icon: Sparkles,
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

interface ExamSelectionClientProps {
  selectedExam?: ExamPresetId | null;
  onSelectExam?: (examId: ExamPresetId) => void;
  customConfig?: CustomExamConfig;
  onChangeCustomConfig?: (config: CustomExamConfig) => void;
  onProceed?: () => void;
}

export function ExamSelectionClient({
  selectedExam: propSelectedExam,
  onSelectExam,
  customConfig: propCustomConfig,
  onChangeCustomConfig,
  onProceed,
}: ExamSelectionClientProps) {
  const [internalSelectedExam, setInternalSelectedExam] = useState<ExamPresetId | null>(null);
  const [internalCustomConfig, setInternalCustomConfig] = useState<CustomExamConfig>(() => ({
    testType: "UNIT TEST 1",
    subjectIds: [],
    durationMinutes: 60,
    totalMarks: 50,
    marksPerQuestion: 1,
    negativeMarks: 0,
  }));

  const selectedExam = propSelectedExam !== undefined ? propSelectedExam : internalSelectedExam;
  const customConfig = propCustomConfig ?? internalCustomConfig;

  function handleCustomConfigChange(newConfig: CustomExamConfig) {
    if (propCustomConfig === undefined) {
      setInternalCustomConfig(newConfig);
    }
    onChangeCustomConfig?.(newConfig);
  }

  const selectedItem = EXAM_CARDS.find((c) => c.id === selectedExam);
  const isCustomValid = selectedExam !== "custom" || customConfig.subjectIds.length > 0;

  function handleSelect(id: ExamPresetId) {
    if (propSelectedExam === undefined) {
      setInternalSelectedExam(id);
    }
    if (onSelectExam) {
      onSelectExam(id);
    }
  }

  return (
    <div className="space-y-8">
      {/* Step Header */}
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-primary mb-2">
          <span>Step 1</span>
          <span>•</span>
          <span>Select Exam Pattern</span>
        </div>
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Choose an Exam Pattern
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Select a standardized competitive exam blueprint or choose Custom to create your own exam from scratch.
        </p>
      </div>

      {/* Exam Cards Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {EXAM_CARDS.map((card) => {
          const isSelected = selectedExam === card.id;
          const Icon = card.icon;

          return (
            <div
              key={card.id}
              id={`exam-card-${card.id}`}
              role="button"
              tabIndex={0}
              onClick={() => handleSelect(card.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleSelect(card.id);
                }
              }}
              className={cn(
                "group relative flex flex-col justify-between rounded-2xl border p-6 text-left transition-all duration-200 cursor-pointer select-none",
                "bg-card/70 hover:bg-card hover:-translate-y-0.5 hover:shadow-lg backdrop-blur-sm",
                card.colorScheme.glow,
                isSelected
                  ? cn("bg-card shadow-md", card.colorScheme.borderActive)
                  : "border-border/70 hover:border-border"
              )}
            >
              {/* Top Row: Icon + Badges + Selection indicator */}
              <div>
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div
                    className={cn(
                      "flex h-12 w-12 items-center justify-center rounded-2xl transition-transform group-hover:scale-105 shadow-inner",
                      card.colorScheme.iconBg,
                      card.colorScheme.iconColor
                    )}
                  >
                    <Icon className="h-6 w-6 stroke-[2]" />
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-xs font-semibold px-2.5 py-0.5",
                        card.colorScheme.badgeBg,
                        card.colorScheme.badgeText
                      )}
                    >
                      {card.badge}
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

                {/* Exam Title & Tag */}
                <div className="space-y-1">
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    {card.tag}
                  </span>
                  <h3 className="font-heading text-2xl font-bold text-foreground tracking-tight group-hover:text-primary transition-colors">
                    {card.name}
                  </h3>
                </div>

                {/* Description */}
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground line-clamp-2">
                  {card.description}
                </p>
              </div>

              {/* Bottom Specs Details */}
              <div className="mt-6 pt-4 border-t border-border/50 space-y-3">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center gap-1.5 text-foreground/90 font-medium">
                    <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <span>{card.duration}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-foreground/90 font-medium">
                    <Award className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <span>{card.totalMarks}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <HelpCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{card.questionsCount}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Layers className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{card.markingScheme}</span>
                  </div>
                </div>

                {/* Subjects Pills */}
                <div className="flex flex-wrap gap-1 pt-1">
                  {card.subjects.map((sub) => (
                    <span
                      key={sub}
                      className="inline-block rounded-md bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
                    >
                      {sub}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Custom Exam Configuration Panel */}
      {selectedExam === "custom" && (
        <CustomExamConfigPanel
          config={customConfig}
          onChange={handleCustomConfigChange}
        />
      )}

      {/* Selected Exam Notification Bar */}
      {selectedItem && (
        <div
          id="selected-exam-bar"
          className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:px-6 shadow-sm animate-in fade-in slide-in-from-bottom-2 duration-200"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Selected: <span className="text-primary font-bold">{selectedItem.name}</span>
                {selectedExam === "custom" && customConfig.testType && (
                  <span className="text-muted-foreground font-normal ml-1">
                    ({customConfig.testType})
                  </span>
                )}
              </p>
              <p className="text-xs text-muted-foreground">
                {selectedExam === "custom"
                  ? `${customConfig.classLevelName || "Standard"} • ${customConfig.subjectIds.length} Subject(s) • ${customConfig.totalMarks || 50} Marks • ${customConfig.durationMinutes || 60} mins`
                  : `${selectedItem.tag} • ${selectedItem.totalMarks} • ${selectedItem.duration}`}
              </p>
            </div>
          </div>

          <Button
            id="proceed-with-exam-btn"
            size="lg"
            disabled={!isCustomValid}
            title={!isCustomValid ? "Please select at least one subject to proceed" : undefined}
            className="w-full sm:w-auto gap-2 font-medium cursor-pointer shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={() => {
              if (onProceed && isCustomValid) {
                onProceed();
              }
            }}
          >
            <span>Proceed to Step 2: Language</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
