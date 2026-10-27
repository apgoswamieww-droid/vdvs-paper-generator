// ============================================================
//  Zod validation schemas — Phase 2 (Question Bank module)
//  zod@4
// ============================================================

import { z } from "zod";
import { parseNumericAnswer } from "@/lib/question-options";
import { MAX_SETS } from "@/lib/paper-sets";

// ------------------------------------------------------------
//  Shared enum values (kept in sync with prisma/schema.prisma)
// ------------------------------------------------------------
export const QUESTION_TYPES = [
  "MCQ",
  "SHORT_ANSWER",
  "LONG_ANSWER",
  "TRUE_FALSE",
  "FILL_IN_THE_BLANK",
  "MATCH_THE_FOLLOWING",
  "CASE_STUDY",
  "NUMERIC",
] as const;
export const DIFFICULTIES = ["EASY", "MEDIUM", "HARD"] as const;
export const BLOOM_LEVELS = ["REMEMBER", "UNDERSTAND", "APPLY", "ANALYZE", "EVALUATE", "CREATE"] as const;
export const CASE_STUDY_FORMATS = ["INLINE", "SHARED_PASSAGE"] as const;
export const MEDIUMS = ["ENGLISH", "GUJARATI", "HINDI"] as const;

export const questionTypeEnum = z.enum(QUESTION_TYPES);
export const difficultyEnum = z.enum(DIFFICULTIES);
export const bloomEnum = z.enum(BLOOM_LEVELS);
export const caseStudyFormatEnum = z.enum(CASE_STUDY_FORMATS);
export const mediumEnum = z.enum(MEDIUMS);

// ------------------------------------------------------------
//  MCQ / matching option shapes (stored as JSON in `options`)
// ------------------------------------------------------------
export const mcqOptionSchema = z.object({
  label: z.string().min(1).max(10),
  text: z.string().min(1, "Option text is required"),
  isCorrect: z.boolean(),
});

export const matchPairSchema = z.object({
  left: z.string().min(1, "Left item is required"),
  right: z.string().min(1, "Right item is required"),
});

// ------------------------------------------------------------
//  Taxonomy
// ------------------------------------------------------------
export const classLevelSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(50),
  order: z.coerce.number().int().min(0).max(20).default(0),
});

export const subjectSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  code: z.string().trim().max(20).optional().or(z.literal("")),
  medium: mediumEnum,
  classLevelId: z.string().min(1, "Class is required"),
});

export const chapterSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(150),
  order: z.coerce.number().int().min(0).max(999).default(0),
});

export const topicSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(150),
  order: z.coerce.number().int().min(0).max(999).default(0),
});

// ------------------------------------------------------------
//  Question
// ------------------------------------------------------------
export const questionBaseSchema = z.object({
  subjectId: z.string().min(1, "Subject is required"),
  chapterId: z.string().min(1, "Chapter is required"),
  topicId: z.string().optional().or(z.literal("")),
  questionType: questionTypeEnum,
  difficulty: difficultyEnum,
  medium: mediumEnum,
  bloomLevel: bloomEnum,
  caseStudyFormat: caseStudyFormatEnum.optional(),
  marks: z.coerce.number().min(0.5).max(100),
  questionText: z.string().trim().min(1, "Question text is required").max(8000),
  answerKey: z.string().trim().max(8000).optional().or(z.literal("")),
  explanation: z.string().trim().max(8000).optional().or(z.literal("")),
  // Accepts an array OR a comma-separated string (UI inputs a string; it is
  // transformed to an array on parse — the parsed output is always string[]).
  tags: z
    .union([z.array(z.string().trim().min(1).max(50)).max(15), z.string().max(800)])
    .transform((v) =>
      Array.isArray(v)
        ? v
        : v
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 15)
    )
    .default([]),
  previousYearTag: z.string().trim().max(60).optional().or(z.literal("")),
  // Bilingual pairing (create-time only): the id of the question to link to,
  // and/or a directly-assigned translation group. Empty string = unlinked.
  linkQuestionId: z.string().trim().max(64).optional().or(z.literal("")),
  translationGroupId: z.string().trim().max(64).optional().or(z.literal("")),
});

export const questionFormSchema = z
  .discriminatedUnion("questionType", [
    questionBaseSchema.extend({
      questionType: z.literal("MCQ"),
      options: z.array(mcqOptionSchema).min(2, "At least 2 options").max(6),
      layout: z.enum(["auto", "one-row", "grid2", "stacked"]).optional().default("auto"),
    }),
    questionBaseSchema.extend({
      questionType: z.literal("MATCH_THE_FOLLOWING"),
      matchPairs: z.array(matchPairSchema).min(2, "At least 2 pairs").max(10),
    }),
    questionBaseSchema.extend({ questionType: z.literal("TRUE_FALSE") }),
    questionBaseSchema.extend({ questionType: z.literal("SHORT_ANSWER") }),
    questionBaseSchema.extend({ questionType: z.literal("LONG_ANSWER") }),
    questionBaseSchema.extend({ questionType: z.literal("CASE_STUDY") }),
    questionBaseSchema.extend({ questionType: z.literal("FILL_IN_THE_BLANK") }),
    questionBaseSchema.extend({ questionType: z.literal("NUMERIC") }),
  ])
  .superRefine((val, ctx) => {
    if (val.questionType === "MCQ" && !val.options.some((o) => o.isCorrect)) {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "Mark at least one correct option",
      });
    }
    if (val.questionType === "CASE_STUDY" && !val.caseStudyFormat) {
      ctx.addIssue({
        code: "custom",
        path: ["caseStudyFormat"],
        message: "Choose a case-study format",
      });
    }
    if (val.questionType === "NUMERIC" && parseNumericAnswer(val.answerKey ?? null) === null) {
      ctx.addIssue({
        code: "custom",
        path: ["answerKey"],
        message: "Numeric questions need a numeric answer (e.g. 42, -3.5, 25% or 1/2).",
      });
    }
  });

export type QuestionFormInput = z.input<typeof questionFormSchema>;
export type QuestionFormValue = z.output<typeof questionFormSchema>;

// ------------------------------------------------------------
//  Question filters (list query)
// ------------------------------------------------------------
export const questionFilterSchema = z.object({
  search: z.string().trim().max(200).optional(),
  subjectId: z.string().trim().optional(),
  chapterId: z.string().trim().optional(),
  topicId: z.string().trim().optional(),
  questionType: questionTypeEnum.optional(),
  difficulty: difficultyEnum.optional(),
  medium: mediumEnum.optional(),
  bloomLevel: bloomEnum.optional(),
  previousYearTag: z.string().trim().max(60).optional(),
  /**
   * Restrict to these statuses. Omitted means "any".
   *
   * This exists because `listQuestions` has two callers with opposite
   * needs: the Question Bank listing must show PENDING rows so a teacher
   * can see what they just uploaded, while the paper builder must not
   * offer questions that have not been reviewed yet. Callers state which
   * they want instead of the query picking one default.
   */
  status: z
    .array(z.enum(["PENDING", "APPROVED", "REJECTED"]))
    .max(3)
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(20),
});

export type QuestionFilterInput = z.infer<typeof questionFilterSchema>;

// --- Filter dropdown helpers ---------------------------------------------
// The filter <Select>s use the literal value "all" for their "All …" rows,
// while filter state uses "" / undefined for "no filter". A stray "all"
// must never reach the query: it fails every enum above — questionFilterSchema
// rejects the WHOLE filter object, so listQuestions silently returns an
// empty page — and matches nothing when sent as a subjectId/chapterId.

/** Normalizes a filter <Select> value: "all" (or nothing) → "". */
export function filterSelectValue(v: string | null | undefined): string {
  return v && v !== "all" ? v : "";
}

/** Constrained filter fields a dropdown may have set to the "all" sentinel. */
const FILTER_SENTINEL_FIELDS = [
  "subjectId",
  "chapterId",
  "topicId",
  "questionType",
  "difficulty",
  "medium",
  "bloomLevel",
] as const;

/**
 * Strips the "all" sentinel from the constrained filter fields before
 * validation, so a stray dropdown value can never reject the whole filter
 * object (which would silently return zero results). `search` keeps its
 * literal value — searching for the word "all" is legitimate.
 */
export function stripFilterSentinels(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const out: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
  for (const key of FILTER_SENTINEL_FIELDS) {
    if (out[key] === "all") out[key] = undefined;
  }
  return out;
}

// ------------------------------------------------------------
//  Server Action result wrapper
// ------------------------------------------------------------
export type ActionState =
  | {
      success: true;
      message?: string;
      id?: string;
      /** Edit saved text whose linked counterpart now holds older wording. */
      translationOutdated?: boolean;
    }
  | { success: false; error: string; fieldErrors?: Record<string, string> };

// ============================================================
//  Paper Builder — Phase 3
// ============================================================

export const PAPER_GENERATION_MODES = ["MANUAL", "BLUEPRINT"] as const;
export const paperGenerationModeEnum = z.enum(PAPER_GENERATION_MODES);

// --- Blueprint rule: what to pick for a single chapter ---
export const blueprintRuleSchema = z.object({
  chapterId: z.string().min(1, "Chapter is required"),
  chapterName: z.string().optional(), // display only, not saved
  questionType: questionTypeEnum,
  count: z.coerce.number().int().min(1, "At least 1 question").max(50),
  marksEach: z.coerce.number().min(0.5, "Minimum 0.5 marks").max(100),
  // Marks deducted for a wrong answer (0/omitted = no negative marking).
  negativeMarks: z.coerce.number().min(0).max(100).optional(),
  difficultyDistribution: z.object({
    easy: z.coerce.number().min(0).max(100).default(0),
    medium: z.coerce.number().min(0).max(100).default(0),
    hard: z.coerce.number().min(0).max(100).default(0),
  }).refine(
    (d) => d.easy + d.medium + d.hard === 100,
    { message: "Difficulty percentages must sum to 100%" }
  ),
});

export type BlueprintRuleInput = z.input<typeof blueprintRuleSchema>;
export type BlueprintRuleValue = z.output<typeof blueprintRuleSchema>;

// --- Structured paper header ---
// A header is rows; a row is either side-by-side "cells" or a "divider".
// Ranges mirror HEADER_LIMITS in lib/paper-header.ts — keep them in sync.
const headerColorSchema = z.string().regex(/^#[0-9a-fA-F]{3,8}$/, "Invalid color");
const headerAlignSchema = z.enum(["left", "center", "right"]);

export const headerTextContentSchema = z.object({
  type: z.literal("text"),
  text: z.string().max(500),
  fontSize: z.number().min(6).max(48),
  fontFamily: z.enum(["Nunito", "Rasa", "Noto Serif Gujarati"]),
  bold: z.boolean(),
  italic: z.boolean(),
  color: headerColorSchema,
});

export const headerLogoContentSchema = z.object({
  type: z.literal("logo"),
  height: z.number().min(16).max(200),
});

export const headerContentSchema = z.discriminatedUnion("type", [
  headerTextContentSchema,
  headerLogoContentSchema,
]);

export const headerCellSchema = z.object({
  id: z.string().min(1),
  // Mirrors HeaderCellWidth in lib/paper-header.ts — a weighted number, or a
  // keyword that hugs the content / absorbs the leftover row space.
  width: z.union([z.number().min(1).max(8), z.literal("auto"), z.literal("fill")]),
  align: headerAlignSchema,
  content: headerContentSchema,
});

export const headerCellsRowSchema = z.object({
  id: z.string().min(1),
  type: z.literal("cells"),
  vAlign: z.enum(["top", "center", "bottom"]),
  gap: z.number().min(0).max(48),
  cells: z.array(headerCellSchema).min(1).max(4),
});

export const headerDividerRowSchema = z.object({
  id: z.string().min(1),
  type: z.literal("divider"),
  style: z.enum(["single", "double", "dashed"]),
  color: headerColorSchema,
});

export const headerMetaGridRowSchema = z.object({
  id: z.string().min(1),
  type: z.literal("metaGrid"),
  section: z.string().max(80),
  showSection: z.boolean(),
  showClass: z.boolean(),
  showDate: z.boolean(),
  showDuration: z.boolean(),
  showTotalMarks: z.boolean(),
  showSubject: z.boolean(),
  color: headerColorSchema,
});

export const paperHeaderRowSchema = z.discriminatedUnion("type", [
  headerCellsRowSchema,
  headerDividerRowSchema,
  headerMetaGridRowSchema,
]);

// --- Canvas header (v2) — the visual designer layout ---
// Mirrors HeaderBlock / HeaderCanvasLayout / CANVAS_LIMITS in lib/paper-header.ts.
export const headerBlockBaseSchema = z.object({
  id: z.string().min(1),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  w: z.number().min(5).max(100),
  align: headerAlignSchema,
  visible: z.boolean(),
});

export const headerBrandingBlockSchema = headerBlockBaseSchema.extend({
  kind: z.literal("branding"),
  logoHeight: z.number().min(16).max(200),
  showContact: z.boolean(),
});

export const headerIdentityBlockSchema = headerBlockBaseSchema.extend({
  kind: z.literal("identity"),
  nameText: z.string().max(300),
  addressText: z.string().max(500),
  fontSize: z.number().min(6).max(48),
  color: headerColorSchema,
});

export const headerMetaGridBlockSchema = headerBlockBaseSchema.extend({
  kind: z.literal("metaGrid"),
  section: z.string().max(80),
  showSection: z.boolean(),
  showClass: z.boolean(),
  showDate: z.boolean(),
  showDuration: z.boolean(),
  showTotalMarks: z.boolean(),
  showSubject: z.boolean(),
  color: headerColorSchema,
});

export const headerBlockSchema = z.discriminatedUnion("kind", [
  headerBrandingBlockSchema,
  headerIdentityBlockSchema,
  headerMetaGridBlockSchema,
]);

export const headerCanvasSchema = z.object({
  version: z.literal(2),
  height: z.number().min(80).max(480),
  blocks: z.array(headerBlockSchema).max(8),
});

export const headerConfigSchema = z.object({
  rows: z.array(paperHeaderRowSchema).max(14),
  canvas: headerCanvasSchema.optional(),
});

export type HeaderConfigValue = z.output<typeof headerConfigSchema>;

// --- Paper page setup (size / orientation / margins / density) ---
// Ranges mirror PAGE_LIMITS in lib/paper-page.ts — keep the two in sync.
export const pageMarginsSchema = z.object({
  top: z.coerce.number().min(5).max(40),
  right: z.coerce.number().min(5).max(40),
  bottom: z.coerce.number().min(5).max(40),
  left: z.coerce.number().min(5).max(40),
});

export const pageConfigSchema = z.object({
  size: z.enum(["A4", "A3", "Letter", "Legal"]),
  orientation: z.enum(["portrait", "landscape"]),
  margins: pageMarginsSchema,
  fontScale: z.coerce.number().min(0.8).max(1.4),
  lineHeight: z.coerce.number().min(1.1).max(2.2),
  showPageNumbers: z.boolean(),
  answerKeyOnNewPage: z.boolean(),
  columns: z.union([z.literal(1), z.literal(2)]).optional(),
});

export type PageConfigValue = z.output<typeof pageConfigSchema>;

// --- Paper creation (manual mode) ---
export const createManualPaperSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  subjectId: z.string().optional().or(z.literal("")),
  duration: z.coerce.number().int().min(1, "Duration is required").max(600).optional(),
  totalMarks: z.coerce.number().min(1, "Total marks is required").max(10000),
  passingMarks: z.coerce.number().min(0).max(10000).optional().or(z.literal("")),
  instructions: z.string().trim().max(5000).optional().or(z.literal("")),
  schoolHeader: z.string().trim().max(500).optional().or(z.literal("")),
  pageConfig: pageConfigSchema.optional(),
  watermarkText: z.string().trim().max(100).optional().or(z.literal("")),
  generationMode: z.literal("MANUAL"),
  // How many sets (A/B/C…) this paper exports as — reshuffled per set.
  setCount: z.coerce.number().int().min(1).max(MAX_SETS).optional(),
  // Reusable heading template this paper prints with.
  headerTemplateId: z.string().optional().or(z.literal("")),
  sections: z.array(z.object({
    title: z.string().trim().min(1, "Section title is required").max(100),
    instructions: z.string().trim().max(500).optional().or(z.literal("")),
    negativeMarks: z.coerce.number().min(0).max(100).optional(),
    questionIds: z.array(z.string().min(1)).min(1, "Select at least one question"),
  })).min(1, "Add at least one section"),
});

export type CreateManualPaperInput = z.input<typeof createManualPaperSchema>;
export type CreateManualPaperValue = z.output<typeof createManualPaperSchema>;

// --- Paper creation (blueprint / auto mode) ---
export const createBlueprintPaperSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  subjectId: z.string().min(1, "Subject is required for blueprint mode"),
  classLevelId: z.string().min(1, "Class is required for blueprint mode"),
  duration: z.coerce.number().int().min(1, "Duration is required").max(600).optional(),
  totalMarks: z.coerce.number().min(1, "Total marks is required").max(10000),
  passingMarks: z.coerce.number().min(0).max(10000).optional().or(z.literal("")),
  instructions: z.string().trim().max(5000).optional().or(z.literal("")),
  schoolHeader: z.string().trim().max(500).optional().or(z.literal("")),
  pageConfig: pageConfigSchema.optional(),
  watermarkText: z.string().trim().max(100).optional().or(z.literal("")),
  generationMode: z.literal("BLUEPRINT"),
  setCount: z.coerce.number().int().min(1).max(MAX_SETS).optional(),
  headerTemplateId: z.string().optional().or(z.literal("")),
  rules: z.array(blueprintRuleSchema).min(1, "Add at least one blueprint rule"),
});

export type CreateBlueprintPaperInput = z.input<typeof createBlueprintPaperSchema>;
export type CreateBlueprintPaperValue = z.output<typeof createBlueprintPaperSchema>;

// --- Paper update (customization fields) ---
export const updatePaperSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  duration: z.coerce.number().int().min(1).max(600).optional(),
  totalMarks: z.coerce.number().min(0).max(10000).optional(),
  passingMarks: z.coerce.number().min(0).max(10000).optional().or(z.literal("")),
  instructions: z.string().trim().max(5000).optional().or(z.literal("")),
  schoolHeader: z.string().trim().max(500).optional().or(z.literal("")),
  pageConfig: pageConfigSchema.optional(),
  watermarkText: z.string().trim().max(100).optional().or(z.literal("")),
  setCount: z.coerce.number().int().min(1).max(MAX_SETS).optional(),
  headerTemplateId: z.string().optional().or(z.literal("")),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
});

export type UpdatePaperInput = z.input<typeof updatePaperSchema>;
