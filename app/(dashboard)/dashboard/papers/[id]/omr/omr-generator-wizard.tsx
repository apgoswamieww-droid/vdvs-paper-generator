"use client";

import React, { useState, useMemo, useRef } from "react";
import Link from "next/link";
import {
  Building2,
  UserCheck,
  Grid,
  Printer,
  Download,
  ScanLine,
  Check,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Eye,
  Sliders,
  Sparkles,
  HelpCircle,
  FileText,
  ChevronRight,
  ChevronLeft,
  KeyRound,
  Layers,
  Scissors,
  CheckCircle2,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { correctMcqLabels } from "@/lib/question-options";
import type { PaperOmrDetailDTO } from "../../actions";
import { toast } from "sonner";

// ---------------------------------------------------------------------------
//  Types & Configurations
// ---------------------------------------------------------------------------

export type OmrHeaderStyle = "standard" | "vidyadhish" | "minimal";
export type OmrBubbleStyle = "letters" | "numbers";
export type OmrLayoutFormat = "full-page" | "two-per-page";
export type OmrSheetType = "blank" | "master";

export interface OmrConfig {
  // Step 1: Header & Institute details
  headerStyle: OmrHeaderStyle;
  schoolName: string;
  examTitle: string;
  examSubtitle: string;
  examDate: string;
  duration: string;
  totalMarks: number;
  subjectName: string;
  className: string;

  // Vidyadhish table details
  session: string;
  batch: string;
  testType: string;
  medium: string;

  // Student Identity Fields
  showStudentName: boolean;
  showRollNoGrid: boolean;
  rollNoDigits: number; // 3 to 10
  showClassField: boolean;
  showBatchField: boolean;
  showSetCode: boolean;
  selectedSet: string; // "A" | "B" | "C" | "D"
  showSignatures: boolean;
  showInstructionsBox: boolean;
  instructionsText: string;

  // Step 2: Bubble Geometry & Options
  totalQuestions: number;
  optionsPerQuestion: number; // 4 or 5
  bubbleStyle: OmrBubbleStyle;
  columnsCount: number; // 2, 3, or 4
  layoutFormat: OmrLayoutFormat;
  showRegistrationMarks: boolean;
  bubbleSize: "compact" | "normal" | "spacious";
}

interface OmrGeneratorWizardProps {
  paper: PaperOmrDetailDTO;
}

export function OmrGeneratorWizard({ paper }: OmrGeneratorWizardProps) {
  // Step management (1: Header & Identity, 2: Bubble Layout, 3: Preview & Print)
  const [currentStep, setCurrentStep] = useState<number>(1);

  // Preview zoom level in step 3
  const [zoomLevel, setZoomLevel] = useState<number>(100);

  // Copy type: "blank" for student exam sheet, "master" for teacher answer key scoring template
  const [sheetType, setSheetType] = useState<OmrSheetType>("blank");

  // Selected Set: "A", "B", "C", "D"
  const [activeSet, setActiveSet] = useState<string>("A");

  // Format initial date nicely (YYYY-MM-DD)
  const todayFormatted = useMemo(() => {
    const d = new Date();
    return d.toISOString().split("T")[0];
  }, []);

  // Format paper duration as string (e.g., "3 Hours" or "180 min")
  const defaultDurationStr = useMemo(() => {
    if (paper.branding?.examDuration) return paper.branding.examDuration;
    if (paper.duration) {
      if (paper.duration >= 60 && paper.duration % 60 === 0) {
        return `${paper.duration / 60} Hour${paper.duration / 60 > 1 ? "s" : ""}`;
      }
      return `${paper.duration} Minutes`;
    }
    return "3 Hours";
  }, [paper.branding?.examDuration, paper.duration]);

  // Determine smart default columns count based on question count
  const initialColumns = useMemo(() => {
    const qCount = paper.totalQuestions || 50;
    if (qCount <= 30) return 2;
    if (qCount <= 75) return 3;
    return 4;
  }, [paper.totalQuestions]);

  // Default Vidyadhish header details if present on paper
  const vHeader = paper.vidyadhishHeader;

  // Master Configuration State
  const [config, setConfig] = useState<OmrConfig>({
    headerStyle: vHeader ? "vidyadhish" : "standard",
    schoolName: paper.schoolName || "VIDYADHISH VIDYASANKUL",
    examTitle: paper.title || "EXAMINATION",
    examSubtitle: paper.branding?.examSubtitle || "Board Pattern Practice Test",
    examDate: paper.branding?.examDate || todayFormatted,
    duration: defaultDurationStr,
    totalMarks: paper.totalMarks || 100,
    subjectName: paper.subjectName || "All Subjects",
    className: paper.className || "Standard 12",

    // Vidyadhish fields
    session: vHeader?.session || "(Academic Session : 2026 - 2027)",
    batch: vHeader?.batch || "RAGHAV",
    testType: vHeader?.testType || "MINOR-6",
    medium: vHeader?.medium || "GUJARATI MEDIUM",

    // Student fields
    showStudentName: true,
    showRollNoGrid: true,
    rollNoDigits: 4,
    showClassField: true,
    showBatchField: true,
    showSetCode: (paper.setCount || 1) > 1,
    selectedSet: "A",
    showSignatures: true,
    showInstructionsBox: true,
    instructionsText:
      "1. Use blue or black ball point pen only. Do not use gel pen or pencil.\n" +
      "2. Darken only one circle completely for each question.\n" +
      "3. Do not make any stray marks, fold, or wrinkle the OMR sheet.",

    // Bubbles
    totalQuestions: paper.totalQuestions > 0 ? paper.totalQuestions : 50,
    optionsPerQuestion: 4,
    bubbleStyle: "letters",
    columnsCount: initialColumns,
    layoutFormat: "full-page",
    showRegistrationMarks: true,
    bubbleSize: paper.totalQuestions > 90 ? "compact" : "normal",
  });

  // Map paper questions to answer keys for Master Key Copy
  const answerKeyMap = useMemo(() => {
    const map = new Map<number, string>();
    paper.questions.forEach((q) => {
      if (q.questionType === "MCQ" && q.options.length > 0) {
        const correctLabels = correctMcqLabels(
          q.options.map((opt) => ({ label: opt.label, text: opt.text })),
          q.answerKey
        );
        if (correctLabels.length > 0) {
          map.set(q.number, correctLabels[0]);
        }
      } else if (q.questionType === "TRUE_FALSE") {
        const rawKey = (q.answerKey ?? "").trim().toUpperCase();
        if (rawKey.startsWith("T")) map.set(q.number, "T");
        else if (rawKey.startsWith("F")) map.set(q.number, "F");
      }
    });
    return map;
  }, [paper.questions]);

  // Handler for printing
  const handlePrint = () => {
    window.print();
  };

  // Handler to reset config to default
  const handleReset = () => {
    setConfig((prev) => ({
      ...prev,
      schoolName: paper.schoolName || "VIDYADHISH VIDYASANKUL",
      examTitle: paper.title || "EXAMINATION",
      examSubtitle: paper.branding?.examSubtitle || "Board Pattern Practice Test",
      examDate: todayFormatted,
      duration: defaultDurationStr,
      totalMarks: paper.totalMarks || 100,
      subjectName: paper.subjectName || "All Subjects",
      className: paper.className || "Standard 12",
      totalQuestions: paper.totalQuestions || 50,
      optionsPerQuestion: 4,
      bubbleStyle: "letters",
      columnsCount: initialColumns,
      rollNoDigits: 4,
      headerStyle: vHeader ? "vidyadhish" : "standard",
    }));
    toast.info("Reset OMR configuration to paper defaults");
  };

  return (
    <div className="space-y-6">
      {/* ===================================================================
          Scoped Print Styles
          =================================================================== */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 6mm 6mm 6mm 6mm;
          }
          body {
            background: #ffffff !important;
            color: #000000 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          /* Hide sidebar, dashboard header, wizard panels, buttons */
          header,
          nav,
          aside,
          .no-print,
          [data-no-print="true"] {
            display: none !important;
          }
          /* Force printable OMR sheet to full view */
          .omr-print-target {
            display: block !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
            background: #ffffff !important;
          }
          .omr-sheet-page {
            box-shadow: none !important;
            border: none !important;
            margin: 0 auto !important;
            padding: 0 !important;
          }
        }
      `}</style>

      {/* ===================================================================
          Step Wizard Navigation Header (No-Print)
          =================================================================== */}
      <div className="no-print bg-card/90 backdrop-blur-md rounded-2xl border border-border/80 shadow-xs p-4 sm:p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400">
                <ScanLine className="h-5 w-5" />
              </span>
              <h2 className="text-lg font-bold tracking-tight text-foreground">
                Custom OMR Sheet Designer
              </h2>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Customize institutional branding, student roll-number bubble grids, choices, and export print-ready sheets.
            </p>
          </div>

          {/* Stepper Buttons */}
          <div className="flex items-center gap-2 self-start md:self-auto">
            <button
              type="button"
              onClick={() => setCurrentStep(1)}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                currentStep === 1
                  ? "bg-purple-600 text-white shadow-sm ring-2 ring-purple-500/30"
                  : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-white/20 text-current text-[11px] font-bold">
                1
              </span>
              <span>Header & Student Info</span>
            </button>

            <ChevronRight className="h-4 w-4 text-muted-foreground/50 hidden sm:inline" />

            <button
              type="button"
              onClick={() => setCurrentStep(2)}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                currentStep === 2
                  ? "bg-purple-600 text-white shadow-sm ring-2 ring-purple-500/30"
                  : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-white/20 text-current text-[11px] font-bold">
                2
              </span>
              <span>Grid & Bubbles</span>
            </button>

            <ChevronRight className="h-4 w-4 text-muted-foreground/50 hidden sm:inline" />

            <button
              type="button"
              onClick={() => setCurrentStep(3)}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                currentStep === 3
                  ? "bg-purple-600 text-white shadow-sm ring-2 ring-purple-500/30"
                  : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-white/20 text-current text-[11px] font-bold">
                3
              </span>
              <span>Preview & Print</span>
            </button>
          </div>
        </div>
      </div>

      {/* ===================================================================
          STEP 1: Header Branding & Student Details
          =================================================================== */}
      {currentStep === 1 && (
        <div className="no-print space-y-6 animate-in fade-in duration-200">
          {/* Header Template Selector */}
          <Card className="border-border/80 shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Building2 className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                <span>1. Header Style & Branding Layout</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Select how the institute and exam information should be presented at the top of the OMR sheet.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {/* Standard Banner */}
                <div
                  onClick={() => setConfig({ ...config, headerStyle: "standard" })}
                  className={`p-4 rounded-xl border-2 transition-all cursor-pointer text-left ${
                    config.headerStyle === "standard"
                      ? "border-purple-600 bg-purple-50/50 dark:bg-purple-950/20 shadow-xs"
                      : "border-border/70 hover:border-purple-400/50 bg-card"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-foreground">Standard Banner</span>
                    {config.headerStyle === "standard" && (
                      <CheckCircle2 className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    Centered school title with classical subtitle, date, duration & total marks dividers.
                  </p>
                </div>

                {/* Vidyadhish Grid Table */}
                <div
                  onClick={() => setConfig({ ...config, headerStyle: "vidyadhish" })}
                  className={`p-4 rounded-xl border-2 transition-all cursor-pointer text-left ${
                    config.headerStyle === "vidyadhish"
                      ? "border-purple-600 bg-purple-50/50 dark:bg-purple-950/20 shadow-xs"
                      : "border-border/70 hover:border-purple-400/50 bg-card"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-foreground">Vidyadhish Grid Table</span>
                    {config.headerStyle === "vidyadhish" && (
                      <CheckCircle2 className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    Official boxed institutional header table with batch, session, medium & test type badges.
                  </p>
                </div>

                {/* Minimal Scanner Header */}
                <div
                  onClick={() => setConfig({ ...config, headerStyle: "minimal" })}
                  className={`p-4 rounded-xl border-2 transition-all cursor-pointer text-left ${
                    config.headerStyle === "minimal"
                      ? "border-purple-600 bg-purple-50/50 dark:bg-purple-950/20 shadow-xs"
                      : "border-border/70 hover:border-purple-400/50 bg-card"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-foreground">Minimal Scanner Header</span>
                    {config.headerStyle === "minimal" && (
                      <CheckCircle2 className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    Compact 2-line header that saves vertical space to accommodate up to 180 questions on 1 sheet.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Header Details Form */}
          <Card className="border-border/80 shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Sliders className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                <span>2. Institute & Examination Details</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="omr-school" className="text-xs font-medium">
                    Institute / School Name
                  </Label>
                  <Input
                    id="omr-school"
                    value={config.schoolName}
                    onChange={(e) => setConfig({ ...config, schoolName: e.target.value })}
                    placeholder="VIDYADHISH VIDYASANKUL"
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="omr-title" className="text-xs font-medium">
                    Exam Title
                  </Label>
                  <Input
                    id="omr-title"
                    value={config.examTitle}
                    onChange={(e) => setConfig({ ...config, examTitle: e.target.value })}
                    placeholder="NEET MOCK TEST - 01"
                    className="h-9 text-xs font-semibold"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="omr-sub" className="text-xs font-medium">
                    Exam Subtitle / Type
                  </Label>
                  <Input
                    id="omr-sub"
                    value={config.examSubtitle}
                    onChange={(e) => setConfig({ ...config, examSubtitle: e.target.value })}
                    placeholder="Weekly Evaluation Test"
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="omr-subject" className="text-xs font-medium">
                    Subject Name
                  </Label>
                  <Input
                    id="omr-subject"
                    value={config.subjectName}
                    onChange={(e) => setConfig({ ...config, subjectName: e.target.value })}
                    placeholder="Physics & Chemistry"
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="omr-class" className="text-xs font-medium">
                    Class / Standard
                  </Label>
                  <Input
                    id="omr-class"
                    value={config.className}
                    onChange={(e) => setConfig({ ...config, className: e.target.value })}
                    placeholder="Std 12 (Science)"
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="omr-date" className="text-xs font-medium">
                    Exam Date
                  </Label>
                  <Input
                    id="omr-date"
                    value={config.examDate}
                    onChange={(e) => setConfig({ ...config, examDate: e.target.value })}
                    placeholder="YYYY-MM-DD"
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="omr-duration" className="text-xs font-medium">
                    Duration
                  </Label>
                  <Input
                    id="omr-duration"
                    value={config.duration}
                    onChange={(e) => setConfig({ ...config, duration: e.target.value })}
                    placeholder="3 Hours"
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="omr-marks" className="text-xs font-medium">
                    Total Marks
                  </Label>
                  <Input
                    id="omr-marks"
                    type="number"
                    value={config.totalMarks}
                    onChange={(e) => setConfig({ ...config, totalMarks: Number(e.target.value) || 0 })}
                    placeholder="100"
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              {/* Vidyadhish Specific Fields */}
              {config.headerStyle === "vidyadhish" && (
                <div className="p-4 rounded-xl bg-purple-500/5 border border-purple-500/20 space-y-3 mt-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-purple-700 dark:text-purple-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Vidyadhish Institutional Grid Table Fields</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <Label className="text-[11px] font-medium">Academic Session</Label>
                      <Input
                        value={config.session}
                        onChange={(e) => setConfig({ ...config, session: e.target.value })}
                        className="h-8 text-xs bg-background"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] font-medium">Batch Name</Label>
                      <Input
                        value={config.batch}
                        onChange={(e) => setConfig({ ...config, batch: e.target.value })}
                        className="h-8 text-xs bg-background"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] font-medium">Test Type</Label>
                      <Input
                        value={config.testType}
                        onChange={(e) => setConfig({ ...config, testType: e.target.value })}
                        className="h-8 text-xs bg-background"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] font-medium">Medium</Label>
                      <Input
                        value={config.medium}
                        onChange={(e) => setConfig({ ...config, medium: e.target.value })}
                        className="h-8 text-xs bg-background"
                      />
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Student Identification Configuration */}
          <Card className="border-border/80 shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                <span>3. Candidate Identity Fields & Bubble Grid</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Configure student name, digit-wise roll number bubble grid (0-9), set codes, and signature boxes.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {/* Roll No. Grid Switch & Digits Count */}
                <div className="p-3.5 rounded-xl border border-border/80 bg-card space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-xs font-bold text-foreground">Roll No. Bubble Grid</Label>
                      <p className="text-[11px] text-muted-foreground">0-9 bubble grid per digit</p>
                    </div>
                    <Switch
                      checked={config.showRollNoGrid}
                      onCheckedChange={(checked) => setConfig({ ...config, showRollNoGrid: checked })}
                    />
                  </div>
                  {config.showRollNoGrid && (
                    <div className="flex items-center gap-2 pt-1 border-t border-border/50">
                      <span className="text-[11px] text-muted-foreground font-medium">Digits count:</span>
                      <Select
                        value={String(config.rollNoDigits)}
                        onValueChange={(val) => {
                          if (val) setConfig({ ...config, rollNoDigits: Number(val) });
                        }}
                      >
                        <SelectTrigger className="h-7 text-xs w-24">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[3, 4, 5, 6, 7, 8, 10].map((d) => (
                            <SelectItem key={d} value={String(d)}>
                              {d} Digits
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>

                {/* Student Name Box */}
                <div className="p-3.5 rounded-xl border border-border/80 bg-card flex items-center justify-between">
                  <div>
                    <Label className="text-xs font-bold text-foreground">Student Name Box</Label>
                    <p className="text-[11px] text-muted-foreground">Capital letters write-in box</p>
                  </div>
                  <Switch
                    checked={config.showStudentName}
                    onCheckedChange={(checked) => setConfig({ ...config, showStudentName: checked })}
                  />
                </div>

                {/* Class & Batch */}
                <div className="p-3.5 rounded-xl border border-border/80 bg-card flex items-center justify-between">
                  <div>
                    <Label className="text-xs font-bold text-foreground">Class & Batch Field</Label>
                    <p className="text-[11px] text-muted-foreground">Print student class/division box</p>
                  </div>
                  <Switch
                    checked={config.showClassField}
                    onCheckedChange={(checked) => setConfig({ ...config, showClassField: checked })}
                  />
                </div>

                {/* Paper Set Code */}
                <div className="p-3.5 rounded-xl border border-border/80 bg-card space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-xs font-bold text-foreground">Paper Set Selector</Label>
                      <p className="text-[11px] text-muted-foreground">Set A, B, C, D bubble box</p>
                    </div>
                    <Switch
                      checked={config.showSetCode}
                      onCheckedChange={(checked) => setConfig({ ...config, showSetCode: checked })}
                    />
                  </div>
                  {config.showSetCode && (
                    <div className="flex items-center gap-2 pt-1 border-t border-border/50">
                      <span className="text-[11px] text-muted-foreground font-medium">Default Set:</span>
                      <div className="flex items-center gap-1">
                        {["A", "B", "C", "D"].map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setConfig({ ...config, selectedSet: s })}
                            className={`w-6 h-6 rounded-md text-xs font-bold transition-all cursor-pointer ${
                              config.selectedSet === s
                                ? "bg-purple-600 text-white shadow-xs"
                                : "bg-muted text-muted-foreground hover:bg-muted/80"
                            }`}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Candidate & Invigilator Signatures */}
                <div className="p-3.5 rounded-xl border border-border/80 bg-card flex items-center justify-between">
                  <div>
                    <Label className="text-xs font-bold text-foreground">Signature Verification</Label>
                    <p className="text-[11px] text-muted-foreground">Candidate & Invigilator boxes</p>
                  </div>
                  <Switch
                    checked={config.showSignatures}
                    onCheckedChange={(checked) => setConfig({ ...config, showSignatures: checked })}
                  />
                </div>

                {/* Instructions Box */}
                <div className="p-3.5 rounded-xl border border-border/80 bg-card flex items-center justify-between">
                  <div>
                    <Label className="text-xs font-bold text-foreground">Filling Rules Box</Label>
                    <p className="text-[11px] text-muted-foreground">Instructions & bubble examples</p>
                  </div>
                  <Switch
                    checked={config.showInstructionsBox}
                    onCheckedChange={(checked) => setConfig({ ...config, showInstructionsBox: checked })}
                  />
                </div>
              </div>

              {/* Editable Instructions text */}
              {config.showInstructionsBox && (
                <div className="space-y-1.5 pt-2">
                  <Label htmlFor="omr-instructions" className="text-xs font-medium">
                    Instructions & Filling Guidelines Text
                  </Label>
                  <Textarea
                    id="omr-instructions"
                    rows={2}
                    value={config.instructionsText}
                    onChange={(e) => setConfig({ ...config, instructionsText: e.target.value })}
                    className="text-xs leading-relaxed"
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Step 1 Actions Footer */}
          <div className="flex items-center justify-between pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleReset}
              className="text-xs gap-1.5 text-muted-foreground cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Defaults</span>
            </Button>

            <Button
              size="sm"
              onClick={() => setCurrentStep(2)}
              className="bg-purple-600 hover:bg-purple-700 text-white text-xs gap-1.5 font-bold px-4 shadow-sm cursor-pointer"
            >
              <span>Next: Bubble & Grid Geometry</span>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* ===================================================================
          STEP 2: Bubble Geometry & Options Setup
          =================================================================== */}
      {currentStep === 2 && (
        <div className="no-print space-y-6 animate-in fade-in duration-200">
          <Card className="border-border/80 shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Grid className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                <span>1. Question Count & Options Geometry</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Configure total questions, choices per question (4 vs 5), bubble labels and columns layout.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {/* Total Questions */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="omr-total-q" className="text-xs font-medium">
                      Total Questions
                    </Label>
                    <Badge variant="outline" className="text-[10px] font-mono">
                      Paper has {paper.totalQuestions} Qs
                    </Badge>
                  </div>
                  <Input
                    id="omr-total-q"
                    type="number"
                    min={1}
                    max={200}
                    value={config.totalQuestions}
                    onChange={(e) =>
                      setConfig({ ...config, totalQuestions: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="h-9 text-xs font-bold"
                  />
                </div>

                {/* Options Per Question */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Options Per Question</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfig({ ...config, optionsPerQuestion: 4 })}
                      className={`h-9 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        config.optionsPerQuestion === 4
                          ? "border-purple-600 bg-purple-500/10 text-purple-600 dark:text-purple-400"
                          : "border-border/80 bg-card hover:bg-muted text-muted-foreground"
                      }`}
                    >
                      <span>4 Choices (A - D)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfig({ ...config, optionsPerQuestion: 5 })}
                      className={`h-9 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        config.optionsPerQuestion === 5
                          ? "border-purple-600 bg-purple-500/10 text-purple-600 dark:text-purple-400"
                          : "border-border/80 bg-card hover:bg-muted text-muted-foreground"
                      }`}
                    >
                      <span>5 Choices (A - E)</span>
                    </button>
                  </div>
                </div>

                {/* Bubble Label Style */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Bubble Lettering Style</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfig({ ...config, bubbleStyle: "letters" })}
                      className={`h-9 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        config.bubbleStyle === "letters"
                          ? "border-purple-600 bg-purple-500/10 text-purple-600 dark:text-purple-400"
                          : "border-border/80 bg-card hover:bg-muted text-muted-foreground"
                      }`}
                    >
                      <span>Letters (A, B, C, D)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfig({ ...config, bubbleStyle: "numbers" })}
                      className={`h-9 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        config.bubbleStyle === "numbers"
                          ? "border-purple-600 bg-purple-500/10 text-purple-600 dark:text-purple-400"
                          : "border-border/80 bg-card hover:bg-muted text-muted-foreground"
                      }`}
                    >
                      <span>Numbers (1, 2, 3, 4)</span>
                    </button>
                  </div>
                </div>

                {/* Column Layout */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-medium">Grid Columns</Label>
                    <span className="text-[10px] text-muted-foreground font-mono">
                      Recommended: {config.totalQuestions <= 30 ? "2" : config.totalQuestions <= 75 ? "3" : "4"}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[2, 3, 4].map((cols) => (
                      <button
                        key={cols}
                        type="button"
                        onClick={() => setConfig({ ...config, columnsCount: cols })}
                        className={`h-9 rounded-lg border text-xs font-bold flex items-center justify-center transition-all cursor-pointer ${
                          config.columnsCount === cols
                            ? "border-purple-600 bg-purple-500/10 text-purple-600 dark:text-purple-400"
                            : "border-border/80 bg-card hover:bg-muted text-muted-foreground"
                        }`}
                      >
                        <span>{cols} Columns</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Bubble Size / Spacing */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Bubble Spacing</Label>
                  <Select
                    value={config.bubbleSize}
                    onValueChange={(val) => {
                      if (val) {
                        setConfig({ ...config, bubbleSize: val as "compact" | "normal" | "spacious" });
                      }
                    }}
                  >
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="compact">Compact (For 90–200 Qs)</SelectItem>
                      <SelectItem value="normal">Normal Standard (4.4mm)</SelectItem>
                      <SelectItem value="spacious">Spacious (Primary / Junior)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Paper Layout: Single vs Two-Per-Page */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Print Layout Format</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfig({ ...config, layoutFormat: "full-page" })}
                      className={`h-9 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        config.layoutFormat === "full-page"
                          ? "border-purple-600 bg-purple-500/10 text-purple-600 dark:text-purple-400"
                          : "border-border/80 bg-card hover:bg-muted text-muted-foreground"
                      }`}
                    >
                      <span>1 Sheet / Page</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfig({ ...config, layoutFormat: "two-per-page" })}
                      className={`h-9 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        config.layoutFormat === "two-per-page"
                          ? "border-purple-600 bg-purple-500/10 text-purple-600 dark:text-purple-400"
                          : "border-border/80 bg-card hover:bg-muted text-muted-foreground"
                      }`}
                    >
                      <Scissors className="h-3.5 w-3.5" />
                      <span>2 Sheets / Page</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Scanner Registration Marks Card */}
              <div className="p-4 rounded-xl bg-card border border-border/80 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5">
                    <Label className="text-xs font-bold text-foreground">
                      Optical Scanner Registration Marks
                    </Label>
                    <Badge variant="outline" className="text-[10px] font-medium bg-emerald-500/10 text-emerald-600 border-emerald-500/30">
                      Standard
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Prints 4 corner black alignment squares & timing bar. Required by automated OMR scanners & phone apps.
                  </p>
                </div>
                <Switch
                  checked={config.showRegistrationMarks}
                  onCheckedChange={(checked) => setConfig({ ...config, showRegistrationMarks: checked })}
                />
              </div>
            </CardContent>
          </Card>

          {/* Step 2 Actions Footer */}
          <div className="flex items-center justify-between pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentStep(1)}
              className="text-xs gap-1.5 text-muted-foreground cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Back: Header & Student Info</span>
            </Button>

            <Button
              size="sm"
              onClick={() => setCurrentStep(3)}
              className="bg-purple-600 hover:bg-purple-700 text-white text-xs gap-1.5 font-bold px-4 shadow-sm cursor-pointer"
            >
              <span>Next: Live Preview & Print</span>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* ===================================================================
          STEP 3: Live Preview, Teacher Master Key & Export Controls
          =================================================================== */}
      {currentStep === 3 && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Top Control Bar for Step 3 (No-Print) */}
          <div className="no-print bg-card rounded-2xl border border-border/80 shadow-xs p-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Left: Copy Type Toggle (Blank Student Copy vs Master Key) */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center p-1 bg-muted rounded-xl border border-border/60">
                  <button
                    type="button"
                    onClick={() => setSheetType("blank")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      sheetType === "blank"
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
                    <span>Student Blank Sheet</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSheetType("master")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      sheetType === "master"
                        ? "bg-purple-600 text-white shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>Teacher Master Answer Key</span>
                  </button>
                </div>

                {/* Set Code Switcher (if Set Code is enabled) */}
                {config.showSetCode && (
                  <div className="flex items-center gap-1.5 pl-2 border-l border-border/60">
                    <span className="text-xs font-semibold text-muted-foreground">Set:</span>
                    <div className="flex items-center gap-1">
                      {["A", "B", "C", "D"].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            setActiveSet(s);
                            setConfig({ ...config, selectedSet: s });
                          }}
                          className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            (config.selectedSet || activeSet) === s
                              ? "bg-foreground text-background shadow-xs"
                              : "bg-muted text-muted-foreground hover:bg-muted/80"
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right: Zoom & Print/Download Buttons */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Zoom Controls */}
                <div className="hidden sm:flex items-center gap-1 bg-muted/60 p-1 rounded-xl border border-border/60">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 cursor-pointer"
                    onClick={() => setZoomLevel((z) => Math.max(50, z - 15))}
                    title="Zoom Out"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </Button>
                  <span className="text-xs font-mono font-medium px-1.5 min-w-[42px] text-center">
                    {zoomLevel}%
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 cursor-pointer"
                    onClick={() => setZoomLevel((z) => Math.min(130, z + 15))}
                    title="Zoom In"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </Button>
                </div>

                {/* Back to Step 2 */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentStep(2)}
                  className="h-9 text-xs gap-1.5 cursor-pointer"
                >
                  <Sliders className="h-3.5 w-3.5" />
                  <span>Adjust Config</span>
                </Button>

                {/* Direct Print Button */}
                <Button
                  size="sm"
                  onClick={handlePrint}
                  className="h-9 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold gap-1.5 px-4 shadow-sm cursor-pointer"
                >
                  <Printer className="h-4 w-4" />
                  <span>Print OMR Sheet</span>
                </Button>

                {/* Save/Download PDF */}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    toast.success("Opening Print dialog: select 'Save as PDF' to save high-resolution vector PDF.");
                    window.print();
                  }}
                  className="h-9 text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Save as PDF</span>
                </Button>
              </div>
            </div>

            {/* Notification when in Master Key Mode */}
            {sheetType === "master" && (
              <div className="mt-3 p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-between text-xs text-purple-700 dark:text-purple-300">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 flex-shrink-0" />
                  <span>
                    <strong>Teacher Master Answer Key Active:</strong> Correct answers extracted from paper questions are pre-darkened in solid black bubbles for evaluation.
                  </span>
                </div>
                <Badge variant="outline" className="text-[10px] bg-purple-500/20 border-purple-500/40 text-purple-800 dark:text-purple-200">
                  {answerKeyMap.size} Keys Loaded
                </Badge>
              </div>
            )}
          </div>

          {/* =================================================================
              OMR Printable Paper Canvas Mockup
              ================================================================= */}
          <div className="flex justify-center overflow-x-auto pb-10">
            <div
              style={{
                transform: `scale(${zoomLevel / 100})`,
                transformOrigin: "top center",
                transition: "transform 0.15s ease",
              }}
              className="omr-print-target"
            >
              {config.layoutFormat === "full-page" ? (
                <OmrSheetSingle
                  config={config}
                  sheetType={sheetType}
                  answerKeyMap={answerKeyMap}
                  paperId={paper.id}
                />
              ) : (
                <OmrSheetTwoPerPage
                  config={config}
                  sheetType={sheetType}
                  answerKeyMap={answerKeyMap}
                  paperId={paper.id}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
//  Single A4 Full-Page Sheet Component
// ---------------------------------------------------------------------------

interface SheetProps {
  config: OmrConfig;
  sheetType: OmrSheetType;
  answerKeyMap: Map<number, string>;
  paperId: string;
}

function OmrSheetSingle({ config, sheetType, answerKeyMap, paperId }: SheetProps) {
  return (
    <div
      className="omr-sheet-page relative bg-white text-black font-sans box-border select-none border border-neutral-300 shadow-xl"
      style={{
        width: "210mm",
        minHeight: "297mm",
        padding: "8mm 9mm 6mm 9mm",
        margin: "0 auto",
      }}
    >
      {/* 4 Corner Registration Marks */}
      {config.showRegistrationMarks && <OmrCornerMarks />}

      {/* Sheet Content Wrapper */}
      <div className="flex flex-col justify-between h-full space-y-2.5">
        <div>
          {/* Header Section */}
          <OmrHeaderSection config={config} sheetType={sheetType} />

          {/* Student Identification & Roll Number Grid Block */}
          <OmrStudentIdSection config={config} />

          {/* Filling Rules Box */}
          {config.showInstructionsBox && (
            <OmrInstructionsBox instructionsText={config.instructionsText} />
          )}

          {/* Questions & Bubble Grid */}
          <OmrQuestionsGrid
            totalQuestions={config.totalQuestions}
            optionsPerQuestion={config.optionsPerQuestion}
            bubbleStyle={config.bubbleStyle}
            columnsCount={config.columnsCount}
            bubbleSize={config.bubbleSize}
            sheetType={sheetType}
            answerKeyMap={answerKeyMap}
          />
        </div>

        {/* Bottom Footer Verification Bar */}
        <OmrFooterSection paperId={paperId} sheetType={sheetType} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
//  Two-Per-Page (Eco / Quiz) Layout Component
// ---------------------------------------------------------------------------

function OmrSheetTwoPerPage({ config, sheetType, answerKeyMap, paperId }: SheetProps) {
  return (
    <div
      className="omr-sheet-page relative bg-white text-black font-sans box-border select-none border border-neutral-300 shadow-xl flex flex-col justify-between"
      style={{
        width: "210mm",
        minHeight: "297mm",
        padding: "6mm 8mm",
        margin: "0 auto",
      }}
    >
      {/* Top Half Sheet */}
      <div className="relative p-3 border border-dashed border-neutral-400 rounded-lg flex-1 flex flex-col justify-between">
        {config.showRegistrationMarks && <OmrCornerMarks />}
        <div>
          <OmrHeaderSection config={config} sheetType={sheetType} isCompact />
          <OmrStudentIdSection config={{ ...config, rollNoDigits: Math.min(config.rollNoDigits, 5) }} isCompact />
          <OmrQuestionsGrid
            totalQuestions={Math.min(config.totalQuestions, 40)}
            optionsPerQuestion={config.optionsPerQuestion}
            bubbleStyle={config.bubbleStyle}
            columnsCount={Math.max(config.columnsCount, 3)}
            bubbleSize="compact"
            sheetType={sheetType}
            answerKeyMap={answerKeyMap}
          />
        </div>
        <OmrFooterSection paperId={paperId} sheetType={sheetType} />
      </div>

      {/* Central Cut Line */}
      <div className="my-2 flex items-center justify-center gap-2 text-[10px] text-neutral-500 font-mono tracking-widest border-t-2 border-b-2 border-dashed border-neutral-300 py-1">
        <Scissors className="h-3 w-3" />
        <span>CUT ALONG THIS LINE — 2 OMR SHEETS PER PAGE</span>
        <Scissors className="h-3 w-3 rotate-180" />
      </div>

      {/* Bottom Half Sheet */}
      <div className="relative p-3 border border-dashed border-neutral-400 rounded-lg flex-1 flex flex-col justify-between">
        {config.showRegistrationMarks && <OmrCornerMarks />}
        <div>
          <OmrHeaderSection config={config} sheetType={sheetType} isCompact />
          <OmrStudentIdSection config={{ ...config, rollNoDigits: Math.min(config.rollNoDigits, 5) }} isCompact />
          <OmrQuestionsGrid
            totalQuestions={Math.min(config.totalQuestions, 40)}
            optionsPerQuestion={config.optionsPerQuestion}
            bubbleStyle={config.bubbleStyle}
            columnsCount={Math.max(config.columnsCount, 3)}
            bubbleSize="compact"
            sheetType={sheetType}
            answerKeyMap={answerKeyMap}
          />
        </div>
        <OmrFooterSection paperId={paperId} sheetType={sheetType} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
//  Corner Registration Marks for Optical Calibration
// ---------------------------------------------------------------------------

function OmrCornerMarks() {
  return (
    <>
      {/* Top Left */}
      <div
        className="absolute top-2 left-2 bg-black"
        style={{ width: "5mm", height: "5mm" }}
      />
      {/* Top Right */}
      <div
        className="absolute top-2 right-2 bg-black"
        style={{ width: "5mm", height: "5mm" }}
      />
      {/* Bottom Left */}
      <div
        className="absolute bottom-2 left-2 bg-black"
        style={{ width: "5mm", height: "5mm" }}
      />
      {/* Bottom Right */}
      <div
        className="absolute bottom-2 right-2 bg-black"
        style={{ width: "5mm", height: "5mm" }}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
//  Header Component (Standard, Vidyadhish, Minimal)
// ---------------------------------------------------------------------------

function OmrHeaderSection({
  config,
  sheetType,
  isCompact = false,
}: {
  config: OmrConfig;
  sheetType: OmrSheetType;
  isCompact?: boolean;
}) {
  const isMaster = sheetType === "master";

  // Master Key Top Banner
  const masterBadge = isMaster && (
    <div className="bg-black text-white text-center py-0.5 px-3 text-[10px] font-black tracking-widest uppercase mb-1.5 rounded-xs">
      *** TEACHER MASTER ANSWER KEY — EVALUATION COPY ***
    </div>
  );

  if (config.headerStyle === "vidyadhish" && !isCompact) {
    return (
      <div className="mb-2">
        {masterBadge}
        <table
          className="w-full border-collapse text-center"
          style={{
            border: "1.8px solid #000",
            fontFamily: "Arial, sans-serif",
            fontSize: "11px",
          }}
        >
          <tbody>
            <tr>
              <td style={{ border: "1.2px solid #000", width: "22%", padding: "3px 4px", fontWeight: "bold" }}>
                Time: {config.duration || "3 hrs"}
              </td>
              <td
                style={{
                  border: "1.2px solid #000",
                  width: "56%",
                  padding: "4px 6px",
                  color: "#3d1443",
                  fontSize: "16px",
                  fontWeight: "900",
                  fontFamily: "'Times New Roman', serif",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                }}
              >
                {config.schoolName}
              </td>
              <td style={{ border: "1.2px solid #000", width: "22%", padding: "3px 4px", fontWeight: "bold" }}>
                {config.testType || "TEST"}
              </td>
            </tr>
            <tr>
              <td style={{ border: "1.2px solid #000", background: "#000", color: "#fff", padding: "2px 4px", fontWeight: "bold" }}>
                Max. Marks: {config.totalMarks}
              </td>
              <td style={{ border: "1.2px solid #000", padding: "2px 4px", fontWeight: "bold", fontSize: "12px" }}>
                {config.session}
              </td>
              <td style={{ border: "1.2px solid #000", background: "#000", color: "#fff", padding: "2px 4px", fontWeight: "bold" }}>
                Date: {config.examDate}
              </td>
            </tr>
            <tr>
              <td colSpan={3} style={{ border: "1.2px solid #000", padding: "3px 8px", background: "#fff" }}>
                <div className="flex justify-between items-center text-[11px] font-bold">
                  <span className="bg-neutral-300 text-black px-3 py-0.5 border border-black">
                    BATCH: {config.batch}
                  </span>
                  <span className="bg-black text-white px-4 py-0.5 border border-black">
                    CLASS: {config.className}
                  </span>
                  <span className="bg-neutral-300 text-black px-3 py-0.5 border border-black">
                    SUBJECT: {config.subjectName}
                  </span>
                </div>
              </td>
            </tr>
            <tr>
              <td
                colSpan={3}
                style={{
                  border: "1.2px solid #000",
                  padding: "3px",
                  fontWeight: "900",
                  fontSize: "13px",
                  letterSpacing: "1px",
                  textTransform: "uppercase",
                }}
              >
                OMR ANSWER SHEET &bull; {config.medium}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    );
  }

  if (config.headerStyle === "minimal" || isCompact) {
    return (
      <div className="mb-2 pb-1.5 border-b-2 border-black text-center">
        {masterBadge}
        <div className="flex items-center justify-between text-[11px] font-bold">
          <span className="uppercase text-left truncate max-w-[45%] font-black">{config.schoolName}</span>
          <span className="uppercase text-right truncate max-w-[45%]">OMR ANSWER SHEET</span>
        </div>
        <div className="flex items-center justify-between text-[10px] text-neutral-800 mt-0.5">
          <span>{config.examTitle}</span>
          <span>{config.subjectName} &bull; {config.className}</span>
          <span>Date: {config.examDate} | Marks: {config.totalMarks}</span>
        </div>
      </div>
    );
  }

  // Standard Banner Header
  return (
    <div className="mb-2 pb-1.5 border-b-2 border-black text-center">
      {masterBadge}
      <h1 className="text-[17px] font-black uppercase tracking-wider text-black font-serif leading-tight">
        {config.schoolName}
      </h1>
      <h2 className="text-[13px] font-bold text-neutral-800 uppercase mt-0.5">
        {config.examTitle}
      </h2>
      <div className="flex items-center justify-center gap-3 text-[10px] font-bold text-neutral-700 mt-1">
        <span>SUBJECT: {config.subjectName}</span>
        <span>&bull;</span>
        <span>CLASS: {config.className}</span>
        <span>&bull;</span>
        <span>DURATION: {config.duration}</span>
        <span>&bull;</span>
        <span>MAX MARKS: {config.totalMarks}</span>
        <span>&bull;</span>
        <span>DATE: {config.examDate}</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
//  Student Identification Section
// ---------------------------------------------------------------------------

function OmrStudentIdSection({ config, isCompact = false }: { config: OmrConfig; isCompact?: boolean }) {
  const digits = config.rollNoDigits || 4;

  return (
    <div className="mb-2 p-2 border border-black rounded-xs bg-neutral-50/40 text-black text-[10.5px]">
      <div className="flex flex-col md:flex-row gap-3 items-start justify-between">
        {/* Left Side: Student Info Boxes */}
        <div className="flex-1 space-y-2 w-full">
          {config.showStudentName && (
            <div className="flex items-center gap-2">
              <span className="font-bold whitespace-nowrap text-[10px]">CANDIDATE NAME:</span>
              <div className="flex-1 border-b-2 border-neutral-700 h-5" />
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {config.showClassField && (
              <div className="flex items-center gap-1.5">
                <span className="font-bold whitespace-nowrap text-[10px]">CLASS:</span>
                <div className="flex-1 border border-black h-5 px-1.5 text-[10px] flex items-center font-bold">
                  {config.className}
                </div>
              </div>
            )}

            {config.showBatchField && (
              <div className="flex items-center gap-1.5">
                <span className="font-bold whitespace-nowrap text-[10px]">BATCH:</span>
                <div className="flex-1 border border-black h-5 px-1.5 text-[10px] flex items-center font-bold">
                  {config.batch || "-"}
                </div>
              </div>
            )}

            {config.showSetCode && (
              <div className="flex items-center gap-1.5">
                <span className="font-bold whitespace-nowrap text-[10px]">SET:</span>
                <div className="flex items-center gap-1">
                  {["A", "B", "C", "D"].map((s) => (
                    <span
                      key={s}
                      className={`inline-flex items-center justify-center w-5 h-5 rounded-full border border-black text-[10px] font-bold ${
                        config.selectedSet === s ? "bg-black text-white" : "bg-white text-black"
                      }`}
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Signature Boxes */}
          {config.showSignatures && !isCompact && (
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="border border-black p-1 text-center h-11 flex flex-col justify-between">
                <div className="flex-1" />
                <span className="text-[9px] font-bold border-t border-dotted border-neutral-400 pt-0.5">
                  CANDIDATE SIGNATURE
                </span>
              </div>
              <div className="border border-black p-1 text-center h-11 flex flex-col justify-between">
                <div className="flex-1" />
                <span className="text-[9px] font-bold border-t border-dotted border-neutral-400 pt-0.5">
                  INVIGILATOR SIGNATURE
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Roll Number Digit-wise Bubble Grid (0-9) */}
        {config.showRollNoGrid && (
          <div className="border-2 border-black p-1.5 bg-white rounded-xs self-center md:self-auto">
            <div className="text-center font-black text-[10px] uppercase border-b border-black pb-0.5 mb-1">
              ROLL NUMBER
            </div>
            {/* Top row write-in boxes */}
            <div className="flex gap-1 justify-center mb-1">
              {Array.from({ length: digits }).map((_, i) => (
                <div
                  key={i}
                  className="w-4 h-4 border border-black text-center text-[10px] font-bold bg-neutral-100 flex items-center justify-center"
                />
              ))}
            </div>
            {/* 0-9 Bubbles per digit */}
            <div className="space-y-0.5">
              {Array.from({ length: 10 }).map((_, digit) => (
                <div key={digit} className="flex gap-1 justify-center items-center">
                  {Array.from({ length: digits }).map((_, col) => (
                    <div
                      key={col}
                      className="w-3.5 h-3.5 rounded-full border border-black flex items-center justify-center text-[8px] font-bold bg-white text-black leading-none"
                    >
                      {digit}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
//  Filling Guidelines / Instructions Box
// ---------------------------------------------------------------------------

function OmrInstructionsBox({ instructionsText }: { instructionsText: string }) {
  return (
    <div className="mb-2 p-1.5 border border-black bg-neutral-50/80 rounded-xs text-[9.5px] leading-tight">
      <div className="flex items-center justify-between gap-2">
        <div className="flex-1">
          <span className="font-bold underline mr-1">IMPORTANT INSTRUCTIONS:</span>
          <span>{instructionsText}</span>
        </div>
        {/* Visual Example: Correct vs Wrong */}
        <div className="flex items-center gap-2 border-l border-neutral-400 pl-2 flex-shrink-0">
          <div className="flex items-center gap-1">
            <span className="text-[9px] font-bold text-emerald-800">CORRECT:</span>
            <span className="w-3.5 h-3.5 rounded-full bg-black text-white text-[8px] flex items-center justify-center font-bold">
              &bull;
            </span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-[9px] font-bold text-red-800">WRONG:</span>
            <span className="text-[9px] font-mono font-bold text-red-700">✕ ✔ ◐</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
//  Questions & Bubble Grid Component
// ---------------------------------------------------------------------------

interface QuestionsGridProps {
  totalQuestions: number;
  optionsPerQuestion: number;
  bubbleStyle: OmrBubbleStyle;
  columnsCount: number;
  bubbleSize: "compact" | "normal" | "spacious";
  sheetType: OmrSheetType;
  answerKeyMap: Map<number, string>;
}

function OmrQuestionsGrid({
  totalQuestions,
  optionsPerQuestion,
  bubbleStyle,
  columnsCount,
  bubbleSize,
  sheetType,
  answerKeyMap,
}: QuestionsGridProps) {
  const isMaster = sheetType === "master";

  // Labels for options
  const optionLabels = useMemo(() => {
    if (bubbleStyle === "numbers") {
      return Array.from({ length: optionsPerQuestion }, (_, i) => String(i + 1));
    }
    return ["A", "B", "C", "D", "E"].slice(0, optionsPerQuestion);
  }, [bubbleStyle, optionsPerQuestion]);

  // Divide questions evenly into columns
  const questionsPerColumn = Math.ceil(totalQuestions / columnsCount);

  // Styling based on bubbleSize
  const bubbleStyles = useMemo(() => {
    switch (bubbleSize) {
      case "compact":
        return {
          rowPadding: "py-0.5",
          numWidth: "w-6",
          numFontSize: "text-[9.5px]",
          bubbleSize: "w-3.5 h-3.5",
          bubbleFontSize: "text-[8px]",
          gap: "gap-1",
        };
      case "spacious":
        return {
          rowPadding: "py-1",
          numWidth: "w-8",
          numFontSize: "text-[11px]",
          bubbleSize: "w-5 h-5",
          bubbleFontSize: "text-[9.5px]",
          gap: "gap-2",
        };
      case "normal":
      default:
        return {
          rowPadding: "py-0.5 sm:py-[2.5px]",
          numWidth: "w-7",
          numFontSize: "text-[10px]",
          bubbleSize: "w-4 h-4",
          bubbleFontSize: "text-[8.5px]",
          gap: "gap-1.5",
        };
    }
  }, [bubbleSize]);

  return (
    <div
      className="grid gap-2 border-2 border-black p-1.5 bg-white rounded-xs"
      style={{
        gridTemplateColumns: `repeat(${columnsCount}, minmax(0, 1fr))`,
      }}
    >
      {Array.from({ length: columnsCount }).map((_, colIndex) => {
        const startQ = colIndex * questionsPerColumn + 1;
        const endQ = Math.min(startQ + questionsPerColumn - 1, totalQuestions);

        if (startQ > totalQuestions) return null;

        const columnQuestions = Array.from(
          { length: endQ - startQ + 1 },
          (_, idx) => startQ + idx
        );

        return (
          <div
            key={colIndex}
            className={`flex flex-col ${
              colIndex < columnsCount - 1 ? "border-r border-black pr-1.5" : ""
            }`}
          >
            {/* Column Header: Q.No and Option headers */}
            <div className="flex items-center justify-between border-b border-black pb-0.5 mb-0.5 font-bold text-[9px] text-neutral-800">
              <span className={bubbleStyles.numWidth}>Q.NO</span>
              <div className={`flex items-center ${bubbleStyles.gap}`}>
                {optionLabels.map((lbl) => (
                  <span
                    key={lbl}
                    className={`${bubbleStyles.bubbleSize} flex items-center justify-center text-center`}
                  >
                    {lbl}
                  </span>
                ))}
              </div>
            </div>

            {/* Question Rows */}
            <div className="space-y-0">
              {columnQuestions.map((qNum) => {
                const correctLabel = answerKeyMap.get(qNum);
                const isFifth = qNum % 5 === 0;

                return (
                  <div
                    key={qNum}
                    className={`flex items-center justify-between ${bubbleStyles.rowPadding} ${
                      isFifth ? "border-b border-neutral-300" : ""
                    }`}
                  >
                    {/* Question Number */}
                    <span
                      className={`${bubbleStyles.numWidth} ${bubbleStyles.numFontSize} font-bold text-black font-mono`}
                    >
                      {String(qNum).padStart(2, "0")}.
                    </span>

                    {/* Option Bubbles */}
                    <div className={`flex items-center ${bubbleStyles.gap}`}>
                      {optionLabels.map((label) => {
                        // In Master Copy: fill bubble if it matches the answer key
                        const isFilled =
                          isMaster &&
                          correctLabel &&
                          correctLabel.toUpperCase() === label.toUpperCase();

                        return (
                          <div
                            key={label}
                            className={`${bubbleStyles.bubbleSize} rounded-full border border-black flex items-center justify-center ${
                              bubbleStyles.bubbleFontSize
                            } font-bold select-none leading-none transition-colors ${
                              isFilled
                                ? "bg-black text-white ring-1 ring-black"
                                : "bg-white text-black"
                            }`}
                          >
                            {label}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
//  Bottom Footer Bar
// ---------------------------------------------------------------------------

function OmrFooterSection({ paperId, sheetType }: { paperId: string; sheetType: OmrSheetType }) {
  const code = `OMR-VDVS-${paperId.slice(-6).toUpperCase()}`;

  return (
    <div className="pt-2 border-t border-black flex items-center justify-between text-[8.5px] font-mono text-neutral-800">
      <div className="flex items-center gap-2">
        <span className="font-bold">SHEET REF: {code}</span>
        <span>&bull;</span>
        <span>VERIFIED OMR SCANNABLE TEMPLATE</span>
      </div>

      <div className="flex items-center gap-1.5">
        {sheetType === "master" && (
          <span className="font-bold text-black bg-neutral-200 px-1.5 py-0.5 rounded-xs">
            MASTER SCORING KEY
          </span>
        )}
        <span>PAGE 1 OF 1</span>
      </div>
    </div>
  );
}
