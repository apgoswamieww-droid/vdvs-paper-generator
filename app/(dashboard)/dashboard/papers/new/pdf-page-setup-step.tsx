"use client";

import { useState } from "react";
import {
  FileText,
  Sliders,
  Check,
  RotateCcw,
  Eye,
  Columns,
  Square,
  Sparkles,
  Maximize2,
  ZoomIn,
  ZoomOut,
  ArrowRight,
  ArrowLeft,
  School,
  AlignLeft,
  Layers,
  Heading,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  type PageConfig,
  type PageColumns,
  type CustomExamConfig,
  formatDurationLabel,
} from "@/lib/paper-page";

export interface BrandingHeaderState {
  instituteName: string;
  examSubtitle: string;
  showStudentName: boolean;
  showRollNo: boolean;
  showBatch: boolean;
  showDate: boolean;
  showTime: boolean;
  showTotalMarks: boolean;
  examDate: string;
  examDuration: string;
}

export interface VidyadhishTableHeaderState {
  schoolName: string;
  examType: string;
  session: string;
  batch: string;
  className: string;
  testType: string;
  medium: string;
}

export function formatBrandingHeader(
  branding: BrandingHeaderState,
  totalMarks = 300
): string {
  const parts: string[] = [];
  if (branding.instituteName.trim()) {
    parts.push(branding.instituteName.trim());
  }
  if (branding.examSubtitle.trim()) {
    parts.push(branding.examSubtitle.trim());
  }

  const studentFields: string[] = [];
  if (branding.showStudentName) studentFields.push("Name: _______________________________");
  if (branding.showRollNo) studentFields.push("Roll No: ____________");
  if (branding.showBatch) studentFields.push("Batch: ____________");

  if (studentFields.length > 0) {
    parts.push(studentFields.join("   |   "));
  }

  const examFields: string[] = [];
  if (branding.showDate) examFields.push(`Date: ${branding.examDate || new Date().toLocaleDateString("en-GB")}`);
  if (branding.showTime) examFields.push(`Time: ${branding.examDuration || "3 Hours"}`);
  if (branding.showTotalMarks) examFields.push(`Total Marks: ${totalMarks}`);

  if (examFields.length > 0) {
    parts.push(examFields.join("   |   "));
  }

  return parts.join("\n");
}

export function getDefaultInstructions(examId: string, isGujarati: boolean): string {
  if (isGujarati) {
    switch (examId) {
      case "neet":
        return `૧. પરીક્ષાનો સમય ૩ કલાક અને ૨૦ મિનિટનો છે અને તેમાં ૨૦૦ પ્રશ્નો (ભૌતિકવિજ્ઞાન, રસાયણવિજ્ઞાન, વનસ્પતિશાસ્ત્ર, પ્રાણીશાસ્ત્ર) રહેશે.
૨. ઉમેદવારે ૧૮૦ પ્રશ્નોના ઉત્તર આપવાના રહેશે.
૩. ગુણાંક પદ્ધતિ: દરેક સાચા ઉત્તર માટે +૪ ગુણ, ખોટા ઉત્તર માટે -૧ ગુણ, ન આપેલ પ્રશ્ન માટે ૦ ગુણ.
૪. ઓ.એમ.આર. શીટમાં ફક્ત વાદળી અથવા કાળી બોલપેન વડે જ યોગ્ય વર્તુળ ઘાટું કરવું.
૫. પ્રશ્નપત્ર શરૂ કરતા પહેલાં તમારો રોલ નંબર અને વિગતો યોગ્ય રીતે ચકાસી લેવી.`;
      case "gujcet":
        return `૧. આ પ્રશ્નપત્રમાં વિષયવાર બહુવિકલ્પ (MCQ) પ્રશ્નો પૂછવામાં આવ્યા છે.
૨. દરેક પ્રશ્નનો ૧ ગુણ રહેશે. ખોટા ઉત્તર માટે ૦.૨૫ ગુણ કાપવામાં આવશે (-૦.૨૫ નેગેટિવ માર્કિંગ).
૩. બોર્ડના નિયમોનુસાર સાદા સાયન્ટિફિક કેલ્ક્યુલેટરનો ઉપયોગ માન્ય રહેશે.
૪. ઓ.એમ.આર. ઉત્તરવહીને વાળવી કે કોઈપણ પ્રકારનું નુકસાન કરવું નહીં.
૫. પરીક્ષા ખંડમાં નિરીક્ષકની તમામ સૂચનાઓનું ચુસ્તપણે પાલન કરવું.`;
      case "jee-advanced":
        return `૧. આ પ્રશ્નપત્રમાં ત્રણ ભાગ છે: ભૌતિકવિજ્ઞાન, રસાયણવિજ્ઞાન અને ગણિતશાસ્ત્ર.
૨. પ્રત્યેક ભાગમાં એક કરતાં વધુ સાચા વિકલ્પ, સંખ્યાત્મક મૂલ્ય આધારિત પ્રશ્નો સમાવિષ્ટ છે.
૩. પ્રશ્નપત્રના દરેક વિભાગની વિશેષ માર્કિંગ સ્કીમ ધ્યાનમાં રાખીને જ ઉત્તર આપવા.
૪. કોઈપણ પ્રકારના ઇલેક્ટ્રોનિક ગેજેટ્સ, કેલ્ક્યુલેટર કે સ્માર્ટવોચ માન્ય નથી.
૫. રફ વર્ક ફક્ત પ્રશ્નપત્રમાં ફાળવેલ પેજ પર જ કરવું.`;
      case "custom":
        return `૧. બધા પ્રશ્નો ફરજિયાત છે.
૨. પ્રશ્નપત્ર શરૂ કરતા પહેલાં તમારો રોલ નંબર અને વિગતો યોગ્ય રીતે ચકાસી લેવી.
૩. ગુણાંક પદ્ધતિ: દરેક પ્રશ્ન સામે દર્શાવ્યા મુજબ રહેશે.
૪. પરીક્ષા ખંડમાં કેલ્ક્યુલેટર અથવા મોબાઇલ ફોનનો ઉપયોગ સખત મનાઈ છે.
૫. ઉત્તરો આપેલ સૂચનાઓ મુજબ જ નોંધવા.`;
      case "jee-main":
      default:
        return `૧. આ પ્રશ્નપત્રમાં ૩ વિષયો છે: ભૌતિકવિજ્ઞાન, રસાયણવિજ્ઞાન અને ગણિતશાસ્ત્ર.
૨. પ્રત્યેક વિષયમાં ૨૫ પ્રશ્નો છે: ૨૦ બહુવિકલ્પ (MCQ) અને ૫ સંખ્યાત્મક મૂલ્ય આધારિત પ્રશ્નો.
૩. ગુણાંક પદ્ધતિ: દરેક સાચા જવાબ માટે +૪ ગુણ, ખોટા જવાબ માટે -૧ ગુણ, ન આપેલ જવાબ માટે ૦ ગુણ.
૪. પરીક્ષા ખંડમાં કેલ્ક્યુલેટર, લોગ ટેબલ અથવા મોબાઇલ ફોનનો ઉપયોગ સખત મનાઈ છે.
૫. પરીક્ષાર્થીએ પ્રશ્નપત્ર પર પોતાનો રોલ નંબર અને પૂરું નામ સ્પષ્ટ અક્ષરે લખવું.`;
    }
  } else {
    switch (examId) {
      case "neet":
        return `1. The exam duration is 3 hours 20 minutes with 200 questions across Physics, Chemistry, Botany, and Zoology.
2. Candidates must attempt 180 questions out of the given 200 questions.
3. Marking Scheme: +4 marks for each correct response, -1 mark for each incorrect response, 0 for unattempted.
4. Darken the appropriate circles on the OMR sheet using blue/black ballpoint pen only.
5. Rough work must be done only in the designated space provided in the test booklet.`;
      case "gujcet":
        return `1. The question paper consists of multiple-choice questions from Physics, Chemistry, and Mathematics/Biology.
2. Each question carries 1 mark. A deduction of 0.25 marks (-0.25) will be made for every incorrect response.
3. Non-programmable scientific calculators are permitted as per board guidelines.
4. Handle the OMR sheet carefully. Do not fold, wrinkle, or tear any part of the answer sheet.
5. Strictly adhere to all instructions given by the invigilator throughout the examination.`;
      case "jee-advanced":
        return `1. The question paper consists of 3 parts: Physics, Chemistry, and Mathematics.
2. Sections contain Single Choice, Multiple Correct Choices, and Numerical Value Questions.
3. Pay close attention to partial marking and negative marking rules specified for each section.
4. Use of calculators, logarithmic tables, and electronic equipment is strictly forbidden.
5. Write your Roll Number and test center code clearly in the space provided.`;
      case "custom":
        return `1. All questions are compulsory.
2. Write your Roll Number and details clearly in the space provided.
3. Marks are as indicated against each question.
4. Use of mobile phones, smartwatches, and programmable devices is strictly prohibited.
5. Verify the question paper thoroughly before beginning to write.`;
      case "jee-main":
      default:
        return `1. The question paper consists of 3 subjects: Physics, Chemistry, and Mathematics.
2. Each subject contains 25 questions: 20 Multiple Choice Questions (MCQs) and 5 Numerical Value Questions.
3. Marking Scheme: +4 for each correct response, -1 for each incorrect response, 0 for unattempted questions.
4. Use of calculators, logarithmic tables, and electronic devices is strictly prohibited.
5. Candidates must write their Roll Number clearly on the top of the test booklet.`;
    }
  }
}

interface PdfPageSetupStepProps {
  examId: string;
  selectedExamName: string;
  selectedLanguages: string[];
  selectedLanguagesSummary: string;
  totalQuestionsCount: number;
  totalMarks?: number;
  customExamConfig?: CustomExamConfig;
  initialPageConfig: PageConfig;
  initialInstructions: string;
  initialBranding: BrandingHeaderState;
  initialHeaderTemplateId?: string | null;
  initialHeaderStyle?: "vidyadhish" | "simple";
  initialVidyadhishHeader?: Partial<VidyadhishTableHeaderState>;
  onBack: () => void;
  onProceed: (
    config: PageConfig,
    instructions: string,
    branding: BrandingHeaderState,
    headerTemplateId?: string | null,
    vidyadhishHeader?: VidyadhishTableHeaderState,
    headerStyle?: "vidyadhish" | "simple"
  ) => void;
}

export function PdfPageSetupStep({
  examId,
  selectedExamName,
  selectedLanguages,
  selectedLanguagesSummary,
  totalQuestionsCount,
  totalMarks = 300,
  customExamConfig,
  initialPageConfig,
  initialInstructions,
  initialBranding,
  initialHeaderTemplateId,
  initialHeaderStyle,
  initialVidyadhishHeader,
  onBack,
  onProceed,
}: PdfPageSetupStepProps) {
  const isGujarati = selectedLanguages.includes("GUJARATI");

  // PageConfig State
  const [pageConfig, setPageConfig] = useState<PageConfig>({
    ...initialPageConfig,
    showBorder: initialPageConfig.showBorder ?? true,
    contentPadding: initialPageConfig.contentPadding ?? 12,
    customFooter: initialPageConfig.customFooter ?? "*** ALL THE BEST ***",
    headerSeparator: initialPageConfig.headerSeparator ?? true,
    sectionSeparator: initialPageConfig.sectionSeparator ?? true,
  });

  // Header Format State (Vidyadhish Official Table vs Standard Text Header)
  const [headerStyle, setHeaderStyle] = useState<"vidyadhish" | "simple">(
    initialHeaderStyle ?? "vidyadhish"
  );

  const defaultExamType =
    initialVidyadhishHeader?.examType ||
    (examId === "custom"
      ? (customExamConfig?.testType || "UNIT TEST 1")
      : examId === "neet"
        ? "NEET"
        : examId === "gujcet"
          ? "GUJCET"
          : selectedExamName?.toUpperCase() || "JEE-MAINS");

  const defaultClassName =
    initialVidyadhishHeader?.className ||
    (examId === "custom"
      ? (customExamConfig?.classLevelName || "11-TH")
      : "B1, B2");

  const defaultTestType =
    initialVidyadhishHeader?.testType ||
    (examId === "custom"
      ? (customExamConfig?.testType || "UNIT TEST 1")
      : "MINOR-6");

  const [vidyadhishHeader, setVidyadhishHeader] = useState<VidyadhishTableHeaderState>({
    schoolName: initialVidyadhishHeader?.schoolName || "VIDYADHISH VIDYASANKUL",
    examType: defaultExamType,
    session: initialVidyadhishHeader?.session || "(Academic Session : 2026 - 2027)",
    batch: initialVidyadhishHeader?.batch || "RAGHAV",
    className: defaultClassName,
    testType: defaultTestType,
    medium: initialVidyadhishHeader?.medium || (isGujarati ? "GUJARATI MEDIUM" : "ENGLISH MEDIUM"),
  });

  // Branding Header State: ensure custom exam duration is populated if available
  const [branding, setBranding] = useState<BrandingHeaderState>(() => {
    if (examId === "custom" && customExamConfig?.durationMinutes) {
      const customDur = formatDurationLabel(customExamConfig.durationMinutes);
      if (!initialBranding.examDuration || initialBranding.examDuration === "3 Hours") {
        return {
          ...initialBranding,
          examDuration: customDur,
        };
      }
    }
    return initialBranding;
  });

  // Instructions State
  const [showInstructions, setShowInstructions] = useState(true);
  const [instructions, setInstructions] = useState<string>(
    initialInstructions || getDefaultInstructions(examId, isGujarati)
  );

  // Active Settings Tab for Left Control Panel
  const [activeTab, setActiveTab] = useState<"branding" | "layout" | "instructions" | "margins">("branding");

  // Preview Zoom State (scale factor)
  const [previewZoom, setPreviewZoom] = useState<number>(1);

  // Helpers to update pageConfig fields
  function updateConfig<K extends keyof PageConfig>(key: K, value: PageConfig[K]) {
    setPageConfig((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  function updateMargin(side: "top" | "bottom" | "left" | "right", value: number) {
    setPageConfig((prev) => ({
      ...prev,
      margins: {
        ...prev.margins,
        [side]: Math.max(5, Math.min(30, value)),
      },
    }));
  }

  // Margin Presets
  function applyMarginPreset(preset: "compact" | "normal" | "relaxed") {
    if (preset === "compact") {
      setPageConfig((prev) => ({
        ...prev,
        margins: { top: 8, bottom: 8, left: 10, right: 10 },
        contentPadding: 8,
      }));
    } else if (preset === "normal") {
      setPageConfig((prev) => ({
        ...prev,
        margins: { top: 12, bottom: 12, left: 12, right: 12 },
        contentPadding: 12,
      }));
    } else {
      setPageConfig((prev) => ({
        ...prev,
        margins: { top: 16, bottom: 16, left: 16, right: 16 },
        contentPadding: 16,
      }));
    }
  }

  function handleResetInstructions() {
    setInstructions(getDefaultInstructions(examId, isGujarati));
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Step Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-border/60">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
              5
            </span>
            <span className="text-xs font-semibold text-primary uppercase tracking-wider">
              Step 5: PDF Layout & Branding Setup
            </span>
          </div>
          <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground">
            Exam Branding & Paper Layout
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Set your institute header, exam instructions, 1px solid rounded border, single/two column format, margins & custom footer.
          </p>
        </div>

        {/* Quick Badges */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Badge variant="outline" className="text-xs py-1 px-3 bg-primary/10 text-primary border-primary/20 font-bold">
            {pageConfig.columns === 2 ? "Two Columns" : "Single Column"}
          </Badge>
          <Badge variant="outline" className="text-xs py-1 px-3 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 font-bold">
            {pageConfig.showBorder ? "1px Rounded Border" : "No Border"}
          </Badge>
        </div>
      </div>

      {/* Main Grid: Left Controls (55%) + Right Live A4 Sheet Preview (45%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Controls & Configurations */}
        <div className="lg:col-span-7 space-y-5">
          {/* Section Navigation Tabs */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-muted/60 border border-border/60 overflow-x-auto text-xs font-semibold">
            <button
              type="button"
              id="tab-branding"
              onClick={() => setActiveTab("branding")}
              className={cn(
                "flex items-center gap-2 px-3.5 py-2 rounded-lg transition-all cursor-pointer shrink-0",
                activeTab === "branding"
                  ? "bg-card text-foreground shadow-xs font-bold border border-border/80"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <School className="h-4 w-4 text-primary" />
              <span>Branding Header</span>
            </button>

            <button
              type="button"
              id="tab-layout"
              onClick={() => setActiveTab("layout")}
              className={cn(
                "flex items-center gap-2 px-3.5 py-2 rounded-lg transition-all cursor-pointer shrink-0",
                activeTab === "layout"
                  ? "bg-card text-foreground shadow-xs font-bold border border-border/80"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Columns className="h-4 w-4 text-primary" />
              <span>Columns & Border</span>
            </button>

            <button
              type="button"
              id="tab-instructions"
              onClick={() => setActiveTab("instructions")}
              className={cn(
                "flex items-center gap-2 px-3.5 py-2 rounded-lg transition-all cursor-pointer shrink-0",
                activeTab === "instructions"
                  ? "bg-card text-foreground shadow-xs font-bold border border-border/80"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <FileText className="h-4 w-4 text-primary" />
              <span>Exam Instructions</span>
            </button>

            <button
              type="button"
              id="tab-margins"
              onClick={() => setActiveTab("margins")}
              className={cn(
                "flex items-center gap-2 px-3.5 py-2 rounded-lg transition-all cursor-pointer shrink-0",
                activeTab === "margins"
                  ? "bg-card text-foreground shadow-xs font-bold border border-border/80"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Sliders className="h-4 w-4 text-primary" />
              <span>Margins & Footer</span>
            </button>
          </div>

          {/* TAB 1: BRANDING HEADER */}
          {activeTab === "branding" && (
            <div className="space-y-4 rounded-2xl border border-border/70 bg-card/70 p-5 shadow-xs animate-in fade-in duration-200">
              <div className="border-b border-border/50 pb-3">
                <h3 className="font-heading text-base font-bold text-foreground">
                  Branding Header & Student Details
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Configure your question paper header layout, school name, batch metadata, and exam fields.
                </p>
              </div>

              {/* Header Design Format Cards */}
              <div className="space-y-2 pb-2 border-b border-border/50">
                <Label className="text-xs font-bold text-foreground block">
                  Header Design Format
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div
                    id="opt-header-vidyadhish"
                    role="button"
                    tabIndex={0}
                    onClick={() => setHeaderStyle("vidyadhish")}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setHeaderStyle("vidyadhish")}
                    className={cn(
                      "p-3.5 rounded-xl border-2 cursor-pointer transition-all space-y-1.5",
                      headerStyle === "vidyadhish"
                        ? "border-primary bg-primary/5 shadow-xs"
                        : "border-border/70 bg-card hover:border-primary/40"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <School className="h-4 w-4 text-primary" />
                        <span className="font-bold text-xs text-foreground">Vidyadhish Grid Table</span>
                      </div>
                      {headerStyle === "vidyadhish" && (
                        <Check className="h-4 w-4 text-primary stroke-[3]" />
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      Structured 4-row grid table with session, batch badge, class, test type & medium banner.
                    </p>
                  </div>

                  <div
                    id="opt-header-simple"
                    role="button"
                    tabIndex={0}
                    onClick={() => setHeaderStyle("simple")}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setHeaderStyle("simple")}
                    className={cn(
                      "p-3.5 rounded-xl border-2 cursor-pointer transition-all space-y-1.5",
                      headerStyle === "simple"
                        ? "border-primary bg-primary/5 shadow-xs"
                        : "border-border/70 bg-card hover:border-primary/40"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <AlignLeft className="h-4 w-4 text-primary" />
                        <span className="font-bold text-xs text-foreground">Standard Text Header</span>
                      </div>
                      {headerStyle === "simple" && (
                        <Check className="h-4 w-4 text-primary stroke-[3]" />
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      Simple text title, subtitle, and student verification fields.
                    </p>
                  </div>
                </div>
              </div>

              {headerStyle === "vidyadhish" ? (
                /* VIDYADHISH STRUCTURED TABLE HEADER INPUTS */
                <div className="space-y-3 pt-1">
                  <div className="space-y-1.5">
                    <Label htmlFor="vidyadhish-school-name" className="text-xs font-bold text-foreground">
                      Institute / School Name
                    </Label>
                    <Input
                      id="vidyadhish-school-name"
                      value={vidyadhishHeader.schoolName}
                      onChange={(e) => setVidyadhishHeader({ ...vidyadhishHeader, schoolName: e.target.value })}
                      placeholder="e.g. VIDYADHISH VIDYASANKUL"
                      className="font-bold text-xs uppercase"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="vidyadhish-exam-type" className="text-xs font-semibold text-muted-foreground">
                        Exam Type (Top Right)
                      </Label>
                      <Input
                        id="vidyadhish-exam-type"
                        value={vidyadhishHeader.examType}
                        onChange={(e) => setVidyadhishHeader({ ...vidyadhishHeader, examType: e.target.value })}
                        placeholder="e.g. NEET"
                        className="text-xs font-bold"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="vidyadhish-session" className="text-xs font-semibold text-muted-foreground">
                        Session Text (Row 2 Center)
                      </Label>
                      <Input
                        id="vidyadhish-session"
                        value={vidyadhishHeader.session}
                        onChange={(e) => setVidyadhishHeader({ ...vidyadhishHeader, session: e.target.value })}
                        placeholder="e.g. (Academic Session : 2026 - 2027)"
                        className="text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div className="space-y-1.5">
                      <Label htmlFor="vidyadhish-batch" className="text-xs font-semibold text-muted-foreground">
                        Batch Name
                      </Label>
                      <Input
                        id="vidyadhish-batch"
                        value={vidyadhishHeader.batch}
                        onChange={(e) => setVidyadhishHeader({ ...vidyadhishHeader, batch: e.target.value })}
                        placeholder="e.g. RAGHAV"
                        className="text-xs"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="vidyadhish-class" className="text-xs font-semibold text-muted-foreground">
                        Class / Division
                      </Label>
                      <Input
                        id="vidyadhish-class"
                        value={vidyadhishHeader.className}
                        onChange={(e) => setVidyadhishHeader({ ...vidyadhishHeader, className: e.target.value })}
                        placeholder="e.g. B1, B2"
                        className="text-xs"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="vidyadhish-test-type" className="text-xs font-semibold text-muted-foreground">
                        Test Type
                      </Label>
                      <Input
                        id="vidyadhish-test-type"
                        value={vidyadhishHeader.testType}
                        onChange={(e) => setVidyadhishHeader({ ...vidyadhishHeader, testType: e.target.value })}
                        placeholder="e.g. MINOR-6"
                        className="text-xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <Label htmlFor="vidyadhish-medium" className="text-xs font-semibold text-muted-foreground">
                      Medium Banner (Bottom Row)
                    </Label>
                    <Input
                      id="vidyadhish-medium"
                      value={vidyadhishHeader.medium}
                      onChange={(e) => setVidyadhishHeader({ ...vidyadhishHeader, medium: e.target.value })}
                      placeholder="e.g. GUJARATI MEDIUM"
                      className="text-xs font-bold uppercase"
                    />
                  </div>

                  {/* Date & Duration values */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1.5">
                      <Label htmlFor="exam-date" className="text-xs font-semibold text-muted-foreground">
                        Exam Date
                      </Label>
                      <Input
                        id="exam-date"
                        value={branding.examDate}
                        onChange={(e) => setBranding({ ...branding, examDate: e.target.value })}
                        placeholder="e.g. 09-08-2026"
                        className="text-xs"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="exam-duration" className="text-xs font-semibold text-muted-foreground">
                        Exam Duration
                      </Label>
                      <Input
                        id="exam-duration"
                        value={branding.examDuration}
                        onChange={(e) => setBranding({ ...branding, examDuration: e.target.value })}
                        placeholder="e.g. 3 hrs."
                        className="text-xs"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                /* STANDARD TEXT BRANDING INPUTS */
                <div className="space-y-4 pt-1">
                  {/* Institute Name */}
                  <div className="space-y-1.5">
                    <Label htmlFor="institute-name" className="text-xs font-bold text-foreground">
                      Institute / School Name
                    </Label>
                    <Input
                      id="institute-name"
                      value={branding.instituteName}
                      onChange={(e) => setBranding({ ...branding, instituteName: e.target.value })}
                      placeholder="e.g. V.D.V.S. SCIENCE & COMMERCE ACADEMY"
                      className="font-semibold text-sm"
                    />
                  </div>

                  {/* Exam Subtitle */}
                  <div className="space-y-1.5">
                    <Label htmlFor="exam-subtitle" className="text-xs font-bold text-foreground">
                      Exam Subtitle / Assessment Title
                    </Label>
                    <Input
                      id="exam-subtitle"
                      value={branding.examSubtitle}
                      onChange={(e) => setBranding({ ...branding, examSubtitle: e.target.value })}
                      placeholder="e.g. PRE-BOARD ALL INDIA PRACTICE TEST SERIES"
                      className="text-sm"
                    />
                  </div>

                  {/* Student Metadata Information Fields */}
                  <div className="space-y-2 pt-2">
                    <span className="text-xs font-bold text-foreground block">
                      Include Student Information Fields in Header
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <label className="flex items-center gap-2 p-2.5 rounded-xl border border-border/60 bg-muted/20 hover:bg-muted/40 cursor-pointer text-xs font-medium">
                        <Checkbox
                          id="chk-student-name"
                          checked={branding.showStudentName}
                          onCheckedChange={(c) => setBranding({ ...branding, showStudentName: Boolean(c) })}
                        />
                        <span>Student Name</span>
                      </label>

                      <label className="flex items-center gap-2 p-2.5 rounded-xl border border-border/60 bg-muted/20 hover:bg-muted/40 cursor-pointer text-xs font-medium">
                        <Checkbox
                          id="chk-roll-no"
                          checked={branding.showRollNo}
                          onCheckedChange={(c) => setBranding({ ...branding, showRollNo: Boolean(c) })}
                        />
                        <span>Roll Number</span>
                      </label>

                      <label className="flex items-center gap-2 p-2.5 rounded-xl border border-border/60 bg-muted/20 hover:bg-muted/40 cursor-pointer text-xs font-medium">
                        <Checkbox
                          id="chk-batch"
                          checked={branding.showBatch}
                          onCheckedChange={(c) => setBranding({ ...branding, showBatch: Boolean(c) })}
                        />
                        <span>Batch / Class</span>
                      </label>

                      <label className="flex items-center gap-2 p-2.5 rounded-xl border border-border/60 bg-muted/20 hover:bg-muted/40 cursor-pointer text-xs font-medium">
                        <Checkbox
                          id="chk-date"
                          checked={branding.showDate}
                          onCheckedChange={(c) => setBranding({ ...branding, showDate: Boolean(c) })}
                        />
                        <span>Exam Date</span>
                      </label>

                      <label className="flex items-center gap-2 p-2.5 rounded-xl border border-border/60 bg-muted/20 hover:bg-muted/40 cursor-pointer text-xs font-medium">
                        <Checkbox
                          id="chk-time"
                          checked={branding.showTime}
                          onCheckedChange={(c) => setBranding({ ...branding, showTime: Boolean(c) })}
                        />
                        <span>Duration / Time</span>
                      </label>

                      <label className="flex items-center gap-2 p-2.5 rounded-xl border border-border/60 bg-muted/20 hover:bg-muted/40 cursor-pointer text-xs font-medium">
                        <Checkbox
                          id="chk-total-marks"
                          checked={branding.showTotalMarks}
                          onCheckedChange={(c) => setBranding({ ...branding, showTotalMarks: Boolean(c) })}
                        />
                        <span>Total Marks ({totalMarks})</span>
                      </label>
                    </div>
                  </div>

                  {/* Date & Duration values */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="exam-date" className="text-xs font-semibold text-muted-foreground">
                        Exam Date Label
                      </Label>
                      <Input
                        id="exam-date"
                        value={branding.examDate}
                        onChange={(e) => setBranding({ ...branding, examDate: e.target.value })}
                        placeholder="e.g. 21/10/2026"
                        className="text-xs"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="exam-duration" className="text-xs font-semibold text-muted-foreground">
                        Exam Duration Label
                      </Label>
                      <Input
                        id="exam-duration"
                        value={branding.examDuration}
                        onChange={(e) => setBranding({ ...branding, examDuration: e.target.value })}
                        placeholder="e.g. 3 Hours (180 Minutes)"
                        className="text-xs"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: COLUMNS & BORDER */}
          {activeTab === "layout" && (
            <div className="space-y-5 rounded-2xl border border-border/70 bg-card/70 p-5 shadow-xs animate-in fade-in duration-200">
              <div className="border-b border-border/50 pb-3">
                <h3 className="font-heading text-base font-bold text-foreground">
                  Question Columns & Page Border Settings
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Choose between single column and two column layouts with vertical separator line.
                </p>
              </div>

              {/* Single Column vs Two Column Cards */}
              <div className="space-y-2">
                <Label className="text-xs font-bold text-foreground block">
                  Question Layout Mode
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Single Column Option */}
                  <div
                    id="opt-single-column"
                    role="button"
                    tabIndex={0}
                    onClick={() => updateConfig("columns", 1)}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && updateConfig("columns", 1)}
                    className={cn(
                      "p-4 rounded-xl border-2 cursor-pointer transition-all space-y-2.5",
                      pageConfig.columns === 1
                        ? "border-primary bg-primary/5 shadow-xs"
                        : "border-border/70 bg-card hover:border-primary/40"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="h-6 w-6 rounded-md bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                          1
                        </div>
                        <span className="font-bold text-sm text-foreground">Single Column</span>
                      </div>
                      {pageConfig.columns === 1 && (
                        <Check className="h-4 w-4 text-primary stroke-[3]" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Full-width question layout. Ideal for complex equations, diagrams, and generous reading space.
                    </p>
                    {/* Visual mini depiction */}
                    <div className="p-2 rounded border border-border/50 bg-background/60 space-y-1">
                      <div className="h-1.5 w-full bg-muted-foreground/30 rounded" />
                      <div className="h-1.5 w-4/5 bg-muted-foreground/20 rounded" />
                      <div className="h-1.5 w-2/3 bg-muted-foreground/20 rounded" />
                    </div>
                  </div>

                  {/* Two Column Option with Vertical Divider */}
                  <div
                    id="opt-two-column"
                    role="button"
                    tabIndex={0}
                    onClick={() => updateConfig("columns", 2)}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && updateConfig("columns", 2)}
                    className={cn(
                      "p-4 rounded-xl border-2 cursor-pointer transition-all space-y-2.5",
                      pageConfig.columns === 2
                        ? "border-primary bg-primary/5 shadow-xs"
                        : "border-border/70 bg-card hover:border-primary/40"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="h-6 w-6 rounded-md bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                          2
                        </div>
                        <span className="font-bold text-sm text-foreground">Two Columns</span>
                      </div>
                      {pageConfig.columns === 2 && (
                        <Check className="h-4 w-4 text-primary stroke-[3]" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Newspaper exam format with <strong>vertical line divider</strong> down the middle. Saves paper!
                    </p>
                    {/* Visual mini depiction showing 2 columns + vertical divider */}
                    <div className="p-2 rounded border border-border/50 bg-background/60 grid grid-cols-2 gap-2 relative">
                      <div className="space-y-1 pr-1 border-r border-[#1a1a1a]">
                        <div className="h-1.5 w-full bg-muted-foreground/30 rounded" />
                        <div className="h-1.5 w-4/5 bg-muted-foreground/20 rounded" />
                      </div>
                      <div className="space-y-1 pl-1">
                        <div className="h-1.5 w-full bg-muted-foreground/30 rounded" />
                        <div className="h-1.5 w-4/5 bg-muted-foreground/20 rounded" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 1px Solid Rounded Border Settings */}
              <div className="space-y-3 pt-2 border-t border-border/50">
                <div className="flex items-center justify-between p-3.5 rounded-xl border border-border/60 bg-muted/20">
                  <div className="space-y-0.5 pr-2">
                    <span className="text-xs font-bold text-foreground block">
                      1px Solid Rounded Page Border
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      Framing border with 8px rounded corners encompassing the entire exam content.
                    </span>
                  </div>
                  <Switch
                    id="switch-page-border"
                    checked={pageConfig.showBorder ?? true}
                    onCheckedChange={(c) => updateConfig("showBorder", Boolean(c))}
                  />
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl border border-border/60 bg-muted/20">
                  <div className="space-y-0.5 pr-2">
                    <span className="text-xs font-bold text-foreground block">
                      Header Separator Line
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      1px solid horizontal separator between institute header and exam content.
                    </span>
                  </div>
                  <Switch
                    id="switch-header-separator"
                    checked={pageConfig.headerSeparator ?? true}
                    onCheckedChange={(c) => updateConfig("headerSeparator", Boolean(c))}
                  />
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl border border-border/60 bg-muted/20">
                  <div className="space-y-0.5 pr-2">
                    <span className="text-xs font-bold text-foreground block">
                      Section Separator Lines
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      Distinct horizontal separator divider between subject sections (Physics, Chem, Math).
                    </span>
                  </div>
                  <Switch
                    id="switch-section-separator"
                    checked={pageConfig.sectionSeparator ?? true}
                    onCheckedChange={(c) => updateConfig("sectionSeparator", Boolean(c))}
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: EXAM INSTRUCTIONS */}
          {activeTab === "instructions" && (
            <div className="space-y-4 rounded-2xl border border-border/70 bg-card/70 p-5 shadow-xs animate-in fade-in duration-200">
              <div className="flex items-center justify-between border-b border-border/50 pb-3">
                <div>
                  <h3 className="font-heading text-base font-bold text-foreground">
                    Exam Related Instructions
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Prefilled with official {selectedExamName} ({selectedLanguagesSummary}) instructions.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Label htmlFor="toggle-instructions" className="text-xs font-semibold text-muted-foreground">
                    Include
                  </Label>
                  <Switch
                    id="toggle-instructions"
                    checked={showInstructions}
                    onCheckedChange={setShowInstructions}
                  />
                </div>
              </div>

              {showInstructions ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground">
                      Instructions Text (Numbered lines)
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleResetInstructions}
                      className="h-7 text-xs gap-1.5 text-primary hover:text-primary cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset to Standard</span>
                    </Button>
                  </div>

                  <Textarea
                    id="instructions-textarea"
                    rows={6}
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="Enter exam instructions..."
                    className="font-mono text-xs leading-relaxed"
                  />

                  <div className="p-3 rounded-xl bg-muted/40 border border-border/40 text-[11px] text-muted-foreground">
                    <span className="font-bold text-foreground">Tip:</span> Each new line will be presented with clear spacing in the PDF instructions box right under the header.
                  </div>
                </div>
              ) : (
                <div className="p-6 text-center text-xs text-muted-foreground rounded-xl border border-dashed border-border/80">
                  Exam instructions will be omitted from the printed paper.
                </div>
              )}
            </div>
          )}

          {/* TAB 4: MARGINS & FOOTER */}
          {activeTab === "margins" && (
            <div className="space-y-5 rounded-2xl border border-border/70 bg-card/70 p-5 shadow-xs animate-in fade-in duration-200">
              <div className="border-b border-border/50 pb-3">
                <h3 className="font-heading text-base font-bold text-foreground">
                  Margins, Density & Custom Footer
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Fine-tune paper boundaries, inner border padding, and bottom footer notes.
                </p>
              </div>

              {/* Presets */}
              <div className="space-y-2">
                <Label className="text-xs font-bold text-foreground block">
                  Margin Presets
                </Label>
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => applyMarginPreset("compact")}
                    className={cn(
                      "cursor-pointer text-xs font-semibold",
                      pageConfig.margins.top === 8 && "border-primary bg-primary/10 text-primary"
                    )}
                  >
                    Compact (8mm)
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => applyMarginPreset("normal")}
                    className={cn(
                      "cursor-pointer text-xs font-semibold",
                      pageConfig.margins.top === 12 && "border-primary bg-primary/10 text-primary"
                    )}
                  >
                    Normal (12mm)
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => applyMarginPreset("relaxed")}
                    className={cn(
                      "cursor-pointer text-xs font-semibold",
                      pageConfig.margins.top === 16 && "border-primary bg-primary/10 text-primary"
                    )}
                  >
                    Relaxed (16mm)
                  </Button>
                </div>
              </div>

              {/* Margins Inputs Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <div className="space-y-1">
                  <Label className="text-[11px] font-semibold text-muted-foreground">Top (mm)</Label>
                  <Input
                    type="number"
                    min={5}
                    max={30}
                    value={pageConfig.margins.top}
                    onChange={(e) => updateMargin("top", Number(e.target.value))}
                    className="h-8 text-xs font-semibold"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] font-semibold text-muted-foreground">Bottom (mm)</Label>
                  <Input
                    type="number"
                    min={5}
                    max={30}
                    value={pageConfig.margins.bottom}
                    onChange={(e) => updateMargin("bottom", Number(e.target.value))}
                    className="h-8 text-xs font-semibold"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] font-semibold text-muted-foreground">Left (mm)</Label>
                  <Input
                    type="number"
                    min={5}
                    max={30}
                    value={pageConfig.margins.left}
                    onChange={(e) => updateMargin("left", Number(e.target.value))}
                    className="h-8 text-xs font-semibold"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] font-semibold text-muted-foreground">Right (mm)</Label>
                  <Input
                    type="number"
                    min={5}
                    max={30}
                    value={pageConfig.margins.right}
                    onChange={(e) => updateMargin("right", Number(e.target.value))}
                    className="h-8 text-xs font-semibold"
                  />
                </div>
              </div>

              {/* Content Padding */}
              <div className="space-y-1.5 pt-2 border-t border-border/50">
                <div className="flex items-center justify-between">
                  <Label htmlFor="content-padding" className="text-xs font-bold text-foreground">
                    Content Padding inside 1px Border: {pageConfig.contentPadding ?? 12}px
                  </Label>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    id="content-padding"
                    type="range"
                    min={6}
                    max={24}
                    step={2}
                    value={pageConfig.contentPadding ?? 12}
                    onChange={(e) => updateConfig("contentPadding", Number(e.target.value))}
                    className="w-full accent-primary cursor-pointer"
                  />
                </div>
              </div>

              {/* Custom Footer */}
              <div className="space-y-3 pt-2 border-t border-border/50">
                <div className="space-y-1.5">
                  <Label htmlFor="custom-footer" className="text-xs font-bold text-foreground">
                    Custom Footer Note (Printed on bottom-left)
                  </Label>
                  <Input
                    id="custom-footer"
                    value={pageConfig.customFooter ?? ""}
                    onChange={(e) => updateConfig("customFooter", e.target.value)}
                    placeholder="e.g. *** ALL THE BEST ***"
                    className="text-xs font-medium"
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl border border-border/60 bg-muted/20">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-foreground block">
                      Show Page Numbers
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      Display "Page X of Y" on the bottom-right of every sheet.
                    </span>
                  </div>
                  <Switch
                    id="switch-page-numbers"
                    checked={pageConfig.showPageNumbers}
                    onCheckedChange={(c) => updateConfig("showPageNumbers", Boolean(c))}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Interactive Live A4 Sheet Preview */}
        <div className="lg:col-span-5 space-y-3 sticky top-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-primary" />
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                Live A4 Sheet Preview
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setPreviewZoom((z) => Math.max(0.85, z - 0.1))}
                className="h-7 w-7 p-0 cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>
              <span className="text-[10px] font-mono text-muted-foreground">
                {Math.round(previewZoom * 100)}%
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setPreviewZoom((z) => Math.min(1.25, z + 0.1))}
                className="h-7 w-7 p-0 cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {/* Scaled A4 Simulation Container */}
          <div className="relative rounded-2xl border border-border/80 bg-muted/30 p-4 flex justify-center overflow-hidden shadow-inner">
            <div
              style={{
                transform: `scale(${previewZoom})`,
                transformOrigin: "top center",
                transition: "transform 0.2s ease",
              }}
              className="w-full max-w-[420px] bg-white text-zinc-900 shadow-xl rounded-md transition-all select-none p-4"
            >
              {/* The 1px Solid Rounded Border wrapper */}
              <div
                style={{
                  border: pageConfig.showBorder ? "1px solid #1a1a1a" : "1px dashed transparent",
                  borderRadius: pageConfig.showBorder ? "8px" : "0px",
                  padding: `${pageConfig.contentPadding ?? 12}px`,
                }}
                className="h-full flex flex-col justify-between min-h-[580px] text-[11px] leading-tight"
              >
                {/* Content Top */}
                <div className="space-y-3">
                  {/* Branding Header — Vidyadhish Official Table vs Standard Text */}
                  {headerStyle === "vidyadhish" ? (
                    <div className="w-full my-1">
                      <table className="w-full border-collapse border-2 border-black text-center font-sans font-bold leading-tight text-black box-border">
                        <tbody>
                          <tr>
                            <td className="w-[22%] border border-black p-1 text-[9px]">
                              Time: {branding.examDuration || "3 hrs."}
                            </td>
                            <td className="w-[56%] border border-black p-1 font-serif text-[14px] font-black uppercase tracking-wide text-[#3d1443]">
                              {vidyadhishHeader.schoolName}
                            </td>
                            <td className="w-[22%] border border-black p-1 text-[10px] font-bold">
                              {vidyadhishHeader.examType}
                            </td>
                          </tr>
                          <tr>
                            <td className="border border-black bg-black p-1 text-[9px] text-white">
                              Max. Marks : {totalMarks}
                            </td>
                            <td className="border border-black p-1 text-[11px] font-bold">
                              {vidyadhishHeader.session}
                            </td>
                            <td className="border border-black bg-black p-1 text-[9px] text-white">
                              {branding.examDate || new Date().toLocaleDateString("en-GB")}
                            </td>
                          </tr>
                          <tr>
                            <td colSpan={3} className="border border-black bg-white p-1">
                              <div className="flex items-center justify-between px-1">
                                <span className="border border-black bg-[#a8a8a8] px-2 py-0.5 text-[8.5px] font-bold text-black tracking-wide">
                                  BATCH : {vidyadhishHeader.batch}
                                </span>
                                <span className="border border-black bg-black px-2.5 py-0.5 text-[8.5px] font-bold text-white tracking-wide">
                                  CLASS : {vidyadhishHeader.className}
                                </span>
                                <span className="border border-black bg-[#a8a8a8] px-2 py-0.5 text-[8.5px] font-bold text-black tracking-wide">
                                  TEST TYPE : {vidyadhishHeader.testType}
                                </span>
                              </div>
                            </td>
                          </tr>
                          <tr>
                            <td colSpan={3} className="border border-black p-1 text-[12.5px] font-black tracking-wider uppercase">
                              {vidyadhishHeader.medium}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="text-center space-y-1">
                      <h4 className="font-extrabold text-[13px] tracking-tight text-zinc-950 uppercase">
                        {branding.instituteName || "V.D.V.S. SCIENCE ACADEMY"}
                      </h4>
                      <p className="text-[10px] font-semibold text-zinc-600">
                        {branding.examSubtitle || `${selectedExamName} Examination Paper`}
                      </p>

                      {/* Student Info Metadata Grid */}
                      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[9px] text-zinc-700 pt-1 text-left border-t border-zinc-200 mt-1">
                        {branding.showStudentName && (
                          <div className="col-span-2 truncate">
                            <span className="font-bold">Name:</span> ____________________________________
                          </div>
                        )}
                        {branding.showRollNo && (
                          <div>
                            <span className="font-bold">Roll No:</span> ____________
                          </div>
                        )}
                        {branding.showBatch && (
                          <div>
                            <span className="font-bold">Batch:</span> ____________
                          </div>
                        )}
                        {branding.showDate && (
                          <div>
                            <span className="font-bold">Date:</span> {branding.examDate || new Date().toLocaleDateString("en-GB")}
                          </div>
                        )}
                        {branding.showTime && (
                          <div>
                            <span className="font-bold">Time:</span> {branding.examDuration || "3 Hours"}
                          </div>
                        )}
                        {branding.showTotalMarks && (
                          <div className="col-span-2 font-bold text-zinc-900 pt-0.5">
                            Total Marks: {totalMarks} ({totalQuestionsCount} Questions)
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Header Separator Line (Only for simple header) */}
                  {headerStyle === "simple" && pageConfig.headerSeparator !== false && (
                    <div className="border-b border-[#1a1a1a] w-full my-1.5" />
                  )}

                  {/* Instructions Box (if enabled) */}
                  {showInstructions && instructions.trim() && (
                    <div className="rounded border border-zinc-300 bg-zinc-50 p-2 text-[8.5px] leading-snug space-y-0.5 text-zinc-800">
                      <div className="font-bold text-[9px] text-zinc-900">
                        General Instructions:
                      </div>
                      <div className="whitespace-pre-line text-zinc-700 line-clamp-4">
                        {instructions}
                      </div>
                    </div>
                  )}

                  {/* Section Title */}
                  <div className="flex items-center justify-between text-[10px] font-bold text-zinc-900 pt-1">
                    <span>SECTION A — PHYSICS</span>
                    <span className="text-[9px] font-normal text-zinc-600">
                      [25 Questions • 100 Marks]
                    </span>
                  </div>

                  {/* Section Separator Line */}
                  {pageConfig.sectionSeparator !== false && (
                    <div className="border-b border-[#1a1a1a] w-full" />
                  )}

                  {/* Questions Layout: Single Column vs Two Columns */}
                  {pageConfig.columns === 1 ? (
                    // SINGLE COLUMN PREVIEW
                    <div className="space-y-3 pt-1 text-[9.5px]">
                      <div className="space-y-1">
                        <div className="font-bold text-zinc-900 flex gap-1.5">
                          <span>Q1.</span>
                          <span>A particle moves along a straight line with uniform acceleration. If its velocity changes from 10 m/s to 30 m/s...</span>
                        </div>
                        <div className="grid grid-cols-2 gap-1 pl-4 text-[8.5px] text-zinc-700">
                          <div>(A) 2.5 m/s²</div>
                          <div>(B) 4.0 m/s²</div>
                          <div>(C) 5.0 m/s²</div>
                          <div>(D) 10.0 m/s²</div>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="font-bold text-zinc-900 flex gap-1.5">
                          <span>Q2.</span>
                          <span>The dimension of Planck's constant (h) is equivalent to that of:</span>
                        </div>
                        <div className="grid grid-cols-2 gap-1 pl-4 text-[8.5px] text-zinc-700">
                          <div>(A) Energy</div>
                          <div>(B) Linear Momentum</div>
                          <div>(C) Angular Momentum</div>
                          <div>(D) Power</div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    // TWO COLUMNS PREVIEW WITH VERTICAL DIVIDING LINE
                    <div className="grid grid-cols-2 gap-2 pt-1 text-[8.5px] relative">
                      {/* Column 1 with vertical divider */}
                      <div className="space-y-2.5 pr-2 border-r border-[#1a1a1a]">
                        <div className="space-y-0.5">
                          <div className="font-bold text-zinc-900">
                            Q1. Particle with uniform acceleration...
                          </div>
                          <div className="space-y-0.5 text-[8px] text-zinc-700 pl-1">
                            <div>(A) 2.5 m/s²</div>
                            <div>(B) 4.0 m/s²</div>
                            <div>(C) 5.0 m/s²</div>
                            <div>(D) 10.0 m/s²</div>
                          </div>
                        </div>

                        <div className="space-y-0.5">
                          <div className="font-bold text-zinc-900">
                            Q2. Dimension of Planck's const:
                          </div>
                          <div className="space-y-0.5 text-[8px] text-zinc-700 pl-1">
                            <div>(A) Energy</div>
                            <div>(B) Angular Momentum</div>
                          </div>
                        </div>
                      </div>

                      {/* Column 2 */}
                      <div className="space-y-2.5 pl-1">
                        <div className="space-y-0.5">
                          <div className="font-bold text-zinc-900">
                            Q3. Work done by a conservative force...
                          </div>
                          <div className="space-y-0.5 text-[8px] text-zinc-700 pl-1">
                            <div>(A) Path dependent</div>
                            <div>(B) Zero in closed loop</div>
                            <div>(C) Infinite</div>
                            <div>(D) Non-zero always</div>
                          </div>
                        </div>

                        <div className="space-y-0.5">
                          <div className="font-bold text-zinc-900">
                            Q4. Unit vector perpendicular to...
                          </div>
                          <div className="space-y-0.5 text-[8px] text-zinc-700 pl-1">
                            <div>(A) i + j</div>
                            <div>(B) (i - j)/√2</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer at bottom of sheet */}
                <div className="pt-3 border-t border-zinc-300 flex items-center justify-between text-[8px] font-semibold text-zinc-600">
                  <span>{pageConfig.customFooter || "*** ALL THE BEST ***"}</span>
                  {pageConfig.showPageNumbers && <span>Page 1 of 4</span>}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Action Footer */}
      <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-4 pt-6 border-t border-border/60">
        <Button
          id="btn-back-to-step4"
          variant="outline"
          size="lg"
          onClick={onBack}
          className="w-full sm:w-auto gap-2 cursor-pointer font-medium"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Question Selection</span>
        </Button>

        <Button
          id="btn-proceed-to-step6"
          size="lg"
          onClick={() => {
            onProceed(
              pageConfig,
              showInstructions ? instructions : "",
              branding,
              headerStyle === "vidyadhish" ? (initialHeaderTemplateId || "vidyadhish") : null,
              vidyadhishHeader,
              headerStyle
            );
          }}
          className="w-full sm:w-auto gap-2 cursor-pointer font-bold shadow-md hover:shadow-lg transition-all"
        >
          <span>Save & Continue to Final Step</span>
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
