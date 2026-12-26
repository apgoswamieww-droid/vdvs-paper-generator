"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { randomQuestionCode } from "@/lib/question-code";
import { BLOOM_LEVELS, MEDIUMS } from "@/lib/validations";
import type { QuestionType } from "@prisma/client";

const itemSchema = z.object({
  questionText: z.string().trim().min(1).max(8000),
  options: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(10),
        text: z.string().trim().min(1).max(2000),
        isCorrect: z.boolean(),
      })
    )
    .optional(),
  answerKey: z.string().trim().max(8000).optional(),
  explanation: z.string().trim().max(8000).optional(),
  tags: z.array(z.string().trim().max(50)).max(8).default([]),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).default("MEDIUM"),
  bloom: z.enum(BLOOM_LEVELS).default("REMEMBER"),
  layout: z.enum(["auto", "one-row", "grid2", "stacked"]).optional().default("auto"),
});

const saveMaterialQuestionsSchema = z.object({
  subjectId: z.string().min(1),
  chapterId: z.string().optional().nullable(),
  medium: z.enum(MEDIUMS),
  questionType: z.enum(["MCQ", "SHORT_ANSWER", "LONG_ANSWER", "TRUE_FALSE"]),
  autoApprove: z.boolean().default(false),
  questions: z.array(itemSchema).min(1).max(20),
});

export async function saveMaterialQuestions(raw: unknown): Promise<{
  success: boolean;
  error?: string;
  created?: number;
}> {
  let session;
  try {
    session = await requireSession();
  } catch {
    return { success: false, error: "Unauthorized." };
  }

  if (session.role !== "SCHOOL_ADMIN" && session.role !== "TEACHER") {
    return { success: false, error: "Forbidden." };
  }

  const parsed = saveMaterialQuestionsSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid question payload.",
    };
  }

  const { subjectId, chapterId, medium, questionType, autoApprove, questions } =
    parsed.data;

  const subject = await prisma.subject.findFirst({
    where: { id: subjectId, schoolId: session.schoolId },
    select: { id: true },
  });
  if (!subject) {
    return { success: false, error: "Subject does not belong to your school." };
  }

  const status =
    session.role === "SCHOOL_ADMIN" && autoApprove ? "APPROVED" : "PENDING";

  let created = 0;
  for (const q of questions) {
    let code = randomQuestionCode();
    for (let attempt = 0; attempt < 5; attempt++) {
      const existing = await prisma.question.findUnique({
        where: { code },
        select: { id: true },
      });
      if (!existing) break;
      code = randomQuestionCode();
    }

    const optionsJson: Prisma.InputJsonValue | undefined =
      questionType === "MCQ" && q.options && q.options.length >= 2
        ? {
            kind: "mcq",
            choices: q.options,
            layout: q.layout ?? "auto",
          }
        : undefined;

    const derivedAnswerKey =
      q.answerKey ||
      (questionType === "MCQ" && q.options
        ? q.options
            .filter((o) => o.isCorrect)
            .map((o) => o.label)
            .join(", ")
        : "");

    await prisma.question.create({
      data: {
        code,
        schoolId: session.schoolId,
        subjectId,
        chapterId: chapterId || null,
        questionText: q.questionText,
        questionType: questionType as QuestionType,
        medium,
        difficulty: q.difficulty,
        bloomLevel: q.bloom,
        marks: questionType === "LONG_ANSWER" ? 4 : questionType === "SHORT_ANSWER" ? 2 : 1,
        options: optionsJson,
        answerKey: derivedAnswerKey || null,
        explanation: q.explanation || null,
        tags: q.tags,
        createdByAi: true,
        status,
        ...(status === "APPROVED" ? { reviewedById: session.id } : {}),
      },
    });
    created += 1;
  }

  revalidatePath("/dashboard/questions");
  revalidatePath("/dashboard/teacher/questions/review");

  return { success: true, created };
}
