"use client";

import { useEffect, useState } from "react";
import {
  Clock,
  Target,
  BookOpen,
  GraduationCap,
  Layers,
  Sparkles,
  Check,
  Plus,
  Minus,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Award,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  getSchoolClassesAndSubjects,
  type SchoolClassAndSubjectsDTO,
  type SchoolSubjectItemDTO,
} from "../actions";
import type { CustomExamConfig } from "@/lib/paper-page";

const TEST_TYPE_PRESETS = [
  "UNIT TEST 1",
  "UNIT TEST 2",
  "WEEKLY TEST",
  "CHAPTER TEST",
  "FIRST TERM EXAM",
  "PRELIM EXAM",
];

const DURATION_PRESETS = [30, 45, 60, 90, 120, 180];
const MARKS_PRESETS = [20, 25, 30, 40, 50, 80, 100];
const MARKS_EACH_PRESETS = [1, 2, 4];

interface CustomExamConfigPanelProps {
  config: CustomExamConfig;
  onChange: (updated: CustomExamConfig) => void;
}

export function CustomExamConfigPanel({
  config,
  onChange,
}: CustomExamConfigPanelProps) {
  const [classesList, setClassesList] = useState<SchoolClassAndSubjectsDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setIsLoading(true);

    getSchoolClassesAndSubjects()
      .then((data) => {
        if (!active) return;
        setClassesList(data);

        // Auto-initialize class and subject if not set yet
        if (data.length > 0 && !config.classLevelId) {
          const firstClass = data[0];
          const firstSubject = firstClass.subjects[0];
          onChange({
            ...config,
            classLevelId: firstClass.id,
            classLevelName: firstClass.name,
            subjectIds: firstSubject ? [firstSubject.id] : [],
          });
        }
      })
      .catch((err) => {
        console.error("Failed to load classes and subjects for custom exam:", err);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const selectedClass = classesList.find((c) => c.id === config.classLevelId) || classesList[0];
  const availableSubjects: SchoolSubjectItemDTO[] = selectedClass ? selectedClass.subjects : [];

  function handleClassChange(classId: string) {
    const target = classesList.find((c) => c.id === classId);
    if (!target) return;

    // Filter existing subjectIds to ones that belong to this class
    const validInNewClass = target.subjects
      .filter((s) => config.subjectIds.includes(s.id))
      .map((s) => s.id);

    onChange({
      ...config,
      classLevelId: target.id,
      classLevelName: target.name,
      // If none match, auto-select the first subject in the new class
      subjectIds: validInNewClass.length > 0 ? validInNewClass : (target.subjects[0] ? [target.subjects[0].id] : []),
    });
  }

  function handleToggleSubject(subjectId: string) {
    const isSelected = config.subjectIds.includes(subjectId);
    let updated: string[];

    if (isSelected) {
      updated = config.subjectIds.filter((id) => id !== subjectId);
    } else {
      updated = [...config.subjectIds, subjectId];
    }

    onChange({
      ...config,
      subjectIds: updated,
    });
  }

  function handleSelectAllSubjects() {
    onChange({
      ...config,
      subjectIds: availableSubjects.map((s) => s.id),
    });
  }

  return (
    <div
      id="custom-exam-config-panel"
      className="rounded-2xl border-2 border-purple-500/30 bg-purple-500/[0.03] p-5 sm:p-7 space-y-6 animate-in fade-in slide-in-from-top-2 duration-300"
    >
      {/* Panel Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-purple-500/20 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">
              Custom Exam Pattern Blueprint
            </h3>
            <p className="text-xs text-muted-foreground">
              Define the test title, class level, subject combination, duration, and marks.
            </p>
          </div>
        </div>

        <Badge
          variant="outline"
          className="border-purple-500/30 bg-purple-500/10 text-purple-700 dark:text-purple-300 self-start sm:self-center text-xs font-semibold"
        >
          Institutional Assessment
        </Badge>
      </div>

      {isLoading ? (
        <div className="py-8 text-center text-sm text-muted-foreground animate-pulse">
          Loading school standards and subjects...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Section 1: Exam / Test Type */}
          <div className="space-y-2.5">
            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              1. Test / Exam Type Title
            </Label>
            <div className="flex flex-wrap gap-2">
              {TEST_TYPE_PRESETS.map((preset) => {
                const isActive = config.testType.toUpperCase() === preset.toUpperCase();
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onChange({ ...config, testType: preset })}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer border select-none",
                      isActive
                        ? "bg-purple-600 text-white border-purple-600 shadow-sm"
                        : "bg-background/80 hover:bg-muted text-foreground border-border hover:border-purple-300"
                    )}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
            <div className="pt-1 max-w-md">
              <Input
                id="custom-exam-test-type-input"
                placeholder="Or type custom test title (e.g. MINOR TEST 3)..."
                value={config.testType}
                onChange={(e) => onChange({ ...config, testType: e.target.value })}
                className="h-9 text-xs"
              />
            </div>
          </div>

          {/* Section 2: Class / Standard Selection */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                2. Target Class / Standard
              </Label>
              {config.classLevelName && (
                <span className="text-xs font-semibold text-purple-600 dark:text-purple-400">
                  Selected: {config.classLevelName}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {classesList.map((cl) => {
                const isSelected = config.classLevelId === cl.id;
                return (
                  <button
                    key={cl.id}
                    type="button"
                    onClick={() => handleClassChange(cl.id)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer border select-none",
                      isSelected
                        ? "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500 ring-2 ring-purple-500/20 shadow-sm"
                        : "bg-background/70 hover:bg-muted/80 text-foreground border-border/70"
                    )}
                  >
                    <GraduationCap className="h-3.5 w-3.5" />
                    <span>{cl.name}</span>
                    <span className="ml-1 text-[10px] text-muted-foreground">
                      ({cl.subjects.length} subjects)
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 3: Subject(s) Selection */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                3. Exam Subject(s) ({config.subjectIds.length} Selected)
              </Label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAllSubjects}
                  className="text-xs font-medium text-purple-600 hover:text-purple-700 dark:text-purple-400 cursor-pointer"
                >
                  Select All
                </button>
                <span className="text-muted-foreground">•</span>
                <button
                  type="button"
                  onClick={() => onChange({ ...config, subjectIds: [] })}
                  className="text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            {availableSubjects.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">
                No subjects assigned or available for this standard.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {availableSubjects.map((sub) => {
                  const isChecked = config.subjectIds.includes(sub.id);
                  return (
                    <div
                      key={sub.id}
                      onClick={() => handleToggleSubject(sub.id)}
                      className={cn(
                        "flex items-center justify-between rounded-xl border p-3 cursor-pointer transition-all select-none",
                        isChecked
                          ? "bg-purple-500/10 border-purple-500/50 shadow-xs"
                          : "bg-background/60 hover:bg-muted/50 border-border/70 hover:border-border"
                      )}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <div
                          className={cn(
                            "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                            isChecked
                              ? "bg-purple-600 border-purple-600 text-white"
                              : "border-muted-foreground/40 bg-background"
                          )}
                        >
                          {isChecked && <Check className="h-3 w-3 stroke-[3]" />}
                        </div>
                        <div className="truncate text-left">
                          <p className="text-xs font-bold text-foreground truncate">
                            {sub.name}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {sub.questionsCount} questions in bank
                          </p>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] uppercase font-mono shrink-0 ml-1">
                        {sub.medium === "GUJARATI" ? "GUJ" : "ENG"}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}

            {config.subjectIds.length === 0 && (
              <p className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-medium pt-1">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>Please select at least one subject to proceed.</span>
              </p>
            )}
          </div>

          {/* Section 4: Duration, Target Marks & Marks per Question */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2 border-t border-purple-500/15">
            {/* Duration */}
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
                <span>Exam Duration</span>
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {DURATION_PRESETS.map((dur) => (
                  <button
                    key={dur}
                    type="button"
                    onClick={() => onChange({ ...config, durationMinutes: dur })}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer border select-none",
                      config.durationMinutes === dur
                        ? "bg-purple-600 text-white border-purple-600"
                        : "bg-background hover:bg-muted text-foreground border-border"
                    )}
                  >
                    {dur >= 60 ? `${dur / 60}h` : `${dur}m`}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Input
                  id="custom-exam-duration-input"
                  type="number"
                  min={10}
                  max={360}
                  value={config.durationMinutes ?? 60}
                  onChange={(e) =>
                    onChange({ ...config, durationMinutes: Number(e.target.value) || 60 })
                  }
                  className="h-8 text-xs w-24"
                />
                <span className="text-xs text-muted-foreground">minutes</span>
              </div>
            </div>

            {/* Target Total Marks */}
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Target className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
                <span>Target Total Marks</span>
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {MARKS_PRESETS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onChange({ ...config, totalMarks: m })}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer border select-none",
                      config.totalMarks === m
                        ? "bg-purple-600 text-white border-purple-600"
                        : "bg-background hover:bg-muted text-foreground border-border"
                    )}
                  >
                    {m}M
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Input
                  id="custom-exam-marks-input"
                  type="number"
                  min={5}
                  max={1000}
                  value={config.totalMarks ?? 50}
                  onChange={(e) =>
                    onChange({ ...config, totalMarks: Number(e.target.value) || 50 })
                  }
                  className="h-8 text-xs w-24"
                />
                <span className="text-xs text-muted-foreground">marks total</span>
              </div>
            </div>

            {/* Marks per Question */}
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Award className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
                <span>Marks Each Question</span>
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {MARKS_EACH_PRESETS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onChange({ ...config, marksPerQuestion: m })}
                    className={cn(
                      "rounded-lg px-3 py-1 text-xs font-medium transition-all cursor-pointer border select-none",
                      (config.marksPerQuestion ?? 1) === m
                        ? "bg-purple-600 text-white border-purple-600"
                        : "bg-background hover:bg-muted text-foreground border-border"
                    )}
                  >
                    +{m} Mark
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground pt-1">
                Default: +{config.marksPerQuestion ?? 1} mark per question (0 negative marking).
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
