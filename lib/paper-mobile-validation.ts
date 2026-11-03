import { z } from "zod";

import { MAX_SETS } from "@/lib/paper-sets";

export const paperExamIdSchema = z.enum([
  "jee-main",
  "jee-advanced",
  "neet",
  "gujcet",
  "custom",
]);

export const paperLanguageSchema = z.enum(["ENGLISH", "GUJARATI"]);

export const savePaperSchema = z.object({
  paperId: z.string().trim().optional(),
  title: z.string().trim().min(1, "Paper title is required.").max(200),
  examId: paperExamIdSchema,
  languages: z.array(paperLanguageSchema).min(1, "Choose at least one language."),
  mode: z.enum(["manual", "random", "expert"]).optional(),
  totalMarks: z.coerce.number().min(0).max(10000).optional(),
  instructions: z.string().trim().max(5000).optional(),
  schoolHeader: z.string().trim().max(500).optional(),
  headerTemplateId: z.string().trim().nullable().optional(),
  headerConfig: z.unknown().optional(),
  pageConfig: z.unknown().optional(),
  setCount: z.coerce.number().int().min(1).max(MAX_SETS).optional(),
  wizardState: z.unknown().optional(),
  sections: z
    .array(
      z.object({
        title: z.string().trim().min(1, "Section title is required.").max(100),
        subjectCode: z.string().trim().max(40).optional(),
        questionIds: z.array(z.string().trim().min(1)).min(1, "Select at least one question."),
      })
    )
    .min(1, "Add at least one section."),
});

export type SavePaperRequest = z.infer<typeof savePaperSchema>;

export const paperQuestionQuerySchema = z.object({
  chapterId: z.string().trim().min(1, "Chapter is required."),
  topicId: z.string().trim().optional(),
  topicIds: z.string().trim().optional(),
  medium: z.enum(["ENGLISH", "GUJARATI", "HINDI"]).optional(),
  questionType: z
    .enum([
      "MCQ",
      "SHORT_ANSWER",
      "LONG_ANSWER",
      "TRUE_FALSE",
      "FILL_IN_THE_BLANK",
      "MATCH_THE_FOLLOWING",
      "CASE_STUDY",
      "NUMERIC",
    ])
    .optional(),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).optional(),
  search: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

export const questionIdsSchema = z.object({
  questionIds: z.array(z.string().trim().min(1)).min(1).max(500),
  currentPaperId: z.string().trim().optional(),
});

export const replacementQuestionsSchema = z.object({
  questionId: z.string().trim().min(1),
  excludeQuestionIds: z.array(z.string().trim().min(1)).max(500).default([]),
  currentPaperId: z.string().trim().optional(),
});

export const convertQuestionSchema = z.object({
  questionId: z.string().trim().min(1),
  targetType: z.enum(["NUMERIC", "MCQ"]),
  customAnswerKey: z.string().trim().max(8000).optional(),
});

export const sampleRandomQuestionsSchema = z.object({
  languages: z.array(paperLanguageSchema).min(1),
  subjectSelections: z.record(
    z.string(),
    z.object({
      chapterIds: z.array(z.string().trim().min(1)).default([]),
      topicIds: z.array(z.string().trim().min(1)).default([]),
      questionCount: z.coerce.number().int().min(0).max(200),
    })
  ),
});

export const exportPaperSchema = z.object({
  documentType: z.enum(["paper", "answer-key", "solution", "omr"]).default("paper"),
  format: z.enum(["pdf", "docx"]).default("pdf"),
  setCount: z.coerce.number().int().min(1).max(MAX_SETS).optional(),
  setIndex: z
    .union([z.coerce.number().int().min(0).max(MAX_SETS - 1), z.null()])
    .optional(),
  includeAnswerKey: z.boolean().optional().default(false),
});

export function parseLanguages(raw: string | null): ("ENGLISH" | "GUJARATI")[] {
  const values = String(raw ?? "")
    .split(",")
    .map((value) => value.trim().toUpperCase())
    .filter(Boolean);
  const languages = values.filter(
    (value): value is "ENGLISH" | "GUJARATI" => value === "ENGLISH" || value === "GUJARATI"
  );
  return languages.length > 0 ? [...new Set(languages)] : ["ENGLISH"];
}

export function parseJsonQuery<T>(raw: string | null): T | undefined {
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}
