// ============================================================
//  Paper Page Setup — shared types, defaults & helpers
//
//  Single source of truth for how a paper is laid out on a
//  physical page. Consumed by the PDF engine (Puppeteer) and the
//  Word import/export engines so a paper looks the same in both.
// ============================================================

export type PageSize = "A4" | "A3" | "Letter" | "Legal";
export type PageOrientation = "portrait" | "landscape";
export type PageColumns = 1 | 2;

export type PageMargins = {
  top: number; // mm
  right: number; // mm
  bottom: number; // mm
  left: number; // mm
};

export type VidyadhishTableHeaderState = {
  schoolName: string;
  examType: string;
  session: string;
  batch: string;
  className: string;
  testType: string;
  medium: string;
};

export type CustomExamConfig = {
  testType: string;
  classLevelId?: string;
  classLevelName?: string;
  subjectIds: string[];
  durationMinutes?: number;
  totalMarks?: number;
  marksPerQuestion?: number;
  negativeMarks?: number;
};

export function formatDurationLabel(minutes?: number): string {
  if (!minutes || minutes <= 0) return "3 Hours";
  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    return hours === 1 ? "1 Hour" : `${hours} Hours`;
  }
  const hours = Math.floor(minutes / 60);
  const remMinutes = minutes % 60;
  if (hours === 0) {
    return `${remMinutes} Minutes`;
  }
  return `${hours} hr ${remMinutes} min`;
}

export type PaperWizardState = {
  examId?: "jee-main" | "jee-advanced" | "neet" | "gujcet" | "custom";
  languages?: string[];
  mode?: "manual" | "random" | "expert";
  customExamConfig?: CustomExamConfig;
  randomChapters?: string[];
  randomTopics?: string[];
  randomQuestionsCountMap?: Record<string, number>;
  selectedQuestionsMap?: Record<string, string[]>;
  setCount?: number;
  headerStyle?: "vidyadhish" | "simple";
  vidyadhishHeader?: VidyadhishTableHeaderState;
  branding?: {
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
  };
  headerTemplateId?: string | null;
  examInstructions?: string;
};

export type PageConfig = {
  size: PageSize;
  orientation: PageOrientation;
  margins: PageMargins;
  fontScale: number; // multiplier on the 11pt base size
  lineHeight: number;
  showPageNumbers: boolean;
  answerKeyOnNewPage: boolean;
  /** Question layout: 1 = single column, 2 = two columns (PDF engine). */
  columns: PageColumns;
  /** Framing: 1px solid rounded border on paper pages. */
  showBorder?: boolean;
  /** Inner content padding in px when border is enabled. */
  contentPadding?: number;
  /** Custom footer text on the bottom left opposite the page number. */
  customFooter?: string;
  /** Separator line below the header. */
  headerSeparator?: boolean;
  /** Separator line between exam sections. */
  sectionSeparator?: boolean;
  /** Persisted step history for edit mode */
  wizardState?: PaperWizardState;
};

export const PAGE_SIZES: {
  value: PageSize;
  label: string;
  widthMm: number;
  heightMm: number;
}[] = [
  { value: "A4", label: "A4 — 210 × 297 mm", widthMm: 210, heightMm: 297 },
  { value: "A3", label: "A3 — 297 × 420 mm", widthMm: 297, heightMm: 420 },
  { value: "Letter", label: "Letter — 8.5 × 11 in", widthMm: 215.9, heightMm: 279.4 },
  { value: "Legal", label: "Legal — 8.5 × 14 in", widthMm: 215.9, heightMm: 355.6 },
];

export const PAGE_ORIENTATIONS: { value: PageOrientation; label: string }[] = [
  { value: "portrait", label: "Portrait" },
  { value: "landscape", label: "Landscape" },
];

export const PAGE_COLUMNS: { value: PageColumns; label: string }[] = [
  { value: 1, label: "Single column" },
  { value: 2, label: "Two columns" },
];

/** Authoring limits. Kept in sync with `pageConfigSchema` in lib/validations.ts. */
export const PAGE_LIMITS = {
  marginMin: 5,
  marginMax: 40,
  fontScaleMin: 0.8,
  fontScaleMax: 1.4,
  lineHeightMin: 1.1,
  lineHeightMax: 2.2,
} as const;

export const BASE_FONT_PT = 11;

export const DEFAULT_PAGE_CONFIG: PageConfig = {
  size: "A4",
  orientation: "portrait",
  margins: { top: 15, right: 12, bottom: 15, left: 12 },
  fontScale: 1,
  lineHeight: 1.5,
  showPageNumbers: true,
  answerKeyOnNewPage: false,
  columns: 1,
  showBorder: true,
  contentPadding: 12,
  customFooter: "*** ALL THE BEST ***",
  headerSeparator: true,
  sectionSeparator: true,
};

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function num(value: unknown, fallback: number): number {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? n : fallback;
}

/**
 * Coerces a value read from the `pageConfig` JSON column into a complete,
 * in-range PageConfig. Anything missing or malformed falls back to the default,
 * so older papers (and hand-edited JSON) can never break rendering.
 */
export function normalizePageConfig(raw: unknown): PageConfig {
  const d = DEFAULT_PAGE_CONFIG;
  if (!raw || typeof raw !== "object") return { ...d, margins: { ...d.margins } };

  const o = raw as Record<string, unknown>;
  const margins = (o.margins ?? {}) as Record<string, unknown>;

  const size = PAGE_SIZES.some((s) => s.value === o.size) ? (o.size as PageSize) : d.size;
  const orientation =
    o.orientation === "landscape" || o.orientation === "portrait" ? o.orientation : d.orientation;
  const columns = o.columns === 1 || o.columns === 2 ? (o.columns as PageColumns) : d.columns;

  const showBorder = typeof o.showBorder === "boolean" ? o.showBorder : (d.showBorder ?? true);
  const contentPadding = typeof o.contentPadding === "number" ? o.contentPadding : (d.contentPadding ?? 12);
  const customFooter = typeof o.customFooter === "string" ? o.customFooter : (d.customFooter ?? "");
  const headerSeparator = typeof o.headerSeparator === "boolean" ? o.headerSeparator : true;
  const sectionSeparator = typeof o.sectionSeparator === "boolean" ? o.sectionSeparator : true;
  const wizardState =
    o.wizardState && typeof o.wizardState === "object"
      ? (o.wizardState as PaperWizardState)
      : undefined;

  return {
    size,
    orientation,
    columns,
    margins: {
      top: clamp(num(margins.top, d.margins.top), PAGE_LIMITS.marginMin, PAGE_LIMITS.marginMax),
      right: clamp(num(margins.right, d.margins.right), PAGE_LIMITS.marginMin, PAGE_LIMITS.marginMax),
      bottom: clamp(num(margins.bottom, d.margins.bottom), PAGE_LIMITS.marginMin, PAGE_LIMITS.marginMax),
      left: clamp(num(margins.left, d.margins.left), PAGE_LIMITS.marginMin, PAGE_LIMITS.marginMax),
    },
    fontScale: clamp(num(o.fontScale, d.fontScale), PAGE_LIMITS.fontScaleMin, PAGE_LIMITS.fontScaleMax),
    lineHeight: clamp(num(o.lineHeight, d.lineHeight), PAGE_LIMITS.lineHeightMin, PAGE_LIMITS.lineHeightMax),
    showPageNumbers: typeof o.showPageNumbers === "boolean" ? o.showPageNumbers : d.showPageNumbers,
    answerKeyOnNewPage:
      typeof o.answerKeyOnNewPage === "boolean" ? o.answerKeyOnNewPage : d.answerKeyOnNewPage,
    showBorder,
    contentPadding,
    customFooter,
    headerSeparator,
    sectionSeparator,
    ...(wizardState ? { wizardState } : {}),
  };
}

/** Puppeteer's `format` option accepts exactly these names. */
export function pdfFormat(size: PageSize): PageSize {
  return size;
}

export function isLandscape(config: PageConfig): boolean {
  return config.orientation === "landscape";
}

/** Physical size with the orientation applied — used by the Word engine. */
export function pageDimensions(config: PageConfig): { widthMm: number; heightMm: number } {
  const base = PAGE_SIZES.find((s) => s.value === config.size) ?? PAGE_SIZES[0];
  return config.orientation === "landscape"
    ? { widthMm: base.heightMm, heightMm: base.widthMm }
    : { widthMm: base.widthMm, heightMm: base.heightMm };
}

export function mmToTwips(mm: number): number {
  // 1 inch = 1440 twips = 25.4 mm
  return Math.round((mm / 25.4) * 1440);
}

export const MM_TO_PT = 72 / 25.4;

/**
 * Body/`.page` CSS for the shared HTML renderer (PDF export + print preview).
 * Page margins themselves are applied by Puppeteer's `margin` option, so the
 * `.page` wrapper carries no padding of its own — only the content width.
 */
export function pageSetupCss(config: PageConfig): string {
  const headerSepRule =
    config.headerSeparator === false
      ? `.divider, .paper-header-divider { display: none !important; }`
      : `.divider { border: none; border-top: 1px solid #1a1a1a; margin: 10px 0; }`;

  const sectionSepRule =
    config.sectionSeparator === false
      ? `.section-header { border-bottom: none !important; }`
      : `.section-header { border-bottom: 1px solid #1a1a1a; }`;

  return `
    body {
      font-size: ${(BASE_FONT_PT * config.fontScale).toFixed(2)}pt;
      line-height: ${config.lineHeight.toFixed(2)};
    }

    ${
      config.showBorder
        ? `
    /* Repeating 4-sided page border on EVERY printed page without getting cut off */
    .page-border {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      border: 1.5px solid #1a1a1a;
      border-radius: 6px;
      pointer-events: none;
      box-sizing: border-box;
      z-index: 9999;
    }
    `
        : ""
    }

    .page {
      width: 100%;
      max-width: 100%;
      padding: ${config.showBorder ? `${config.contentPadding ?? 12}px` : "0"};
      margin: 0 auto;
      position: relative;
      box-sizing: border-box;
    }

    ${headerSepRule}
    ${sectionSepRule}
  `;
}
