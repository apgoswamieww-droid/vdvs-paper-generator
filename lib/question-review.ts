import type { Prisma } from "@prisma/client";
import { z } from "zod";

import { notifyMany } from "@/lib/notifications";
import prisma from "@/lib/prisma";
import { parseMcqLayout } from "@/lib/question-options";
import { BLOOM_LEVELS } from "@/lib/validations";

export const reviewEditsSchema = z.object({
  questionText: z.string().trim().min(1, "Question text is required.").max(8000).optional(),
  answerKey: z.string().trim().max(8000).optional(),
  explanation: z.string().trim().max(8000).optional(),
  tags: z.array(z.string().trim().max(50)).max(8).optional(),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).optional(),
  bloom: z.enum(BLOOM_LEVELS).optional(),
  options: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(10),
        text: z.string().trim().min(1).max(2000),
        isCorrect: z.boolean(),
      })
    )
    .optional(),
});

export type ReviewEdits = z.infer<typeof reviewEditsSchema>;
export type ReviewAction = "approve" | "reject";
export type ReviewScope = "assigned" | "teacher-or-unassigned" | "school";

export type ReviewActor = {
  id: string;
  name?: string | null;
  schoolId: string;
};

export type ReviewQuestionInput = {
  actor: ReviewActor;
  questionId: string;
  action: ReviewAction;
  edits?: ReviewEdits;
  scope: ReviewScope;
  notificationLabel?: string;
};

export type ReviewQuestionResult =
  | { success: true; status: "APPROVED" | "REJECTED" }
  | {
      success: false;
      error: string;
      code?: "NOT_FOUND" | "ALREADY_REVIEWED";
    };

function scopeWhere(actor: ReviewActor, scope: ReviewScope): Prisma.QuestionWhereInput {
  if (scope === "assigned") {
    return { assignedTeacherId: actor.id };
  }
  if (scope === "teacher-or-unassigned") {
    return { OR: [{ assignedTeacherId: actor.id }, { assignedTeacherId: null }] };
  }
  return {};
}

export async function reviewQuestionCore(
  input: ReviewQuestionInput
): Promise<ReviewQuestionResult> {
  const { actor, questionId, action, edits, scope, notificationLabel = "question" } = input;
  const where: Prisma.QuestionWhereInput = {
    id: questionId,
    schoolId: actor.schoolId,
    status: "PENDING",
    ...scopeWhere(actor, scope),
  };

  const question = await prisma.question.findFirst({
    where,
    select: {
      id: true,
      questionType: true,
      options: true,
      questionText: true,
    },
  });
  if (!question) {
    return {
      success: false,
      error: "This question is not in your review queue.",
      code: "NOT_FOUND",
    };
  }

  const status = action === "approve" ? "APPROVED" : "REJECTED";
  const data: Prisma.QuestionUncheckedUpdateManyInput = {
    status,
    reviewedById: actor.id,
  };

  if (action === "approve" && edits) {
    if (edits.questionText !== undefined) data.questionText = edits.questionText;
    if (edits.difficulty !== undefined) data.difficulty = edits.difficulty;
    if (edits.bloom !== undefined) data.bloomLevel = edits.bloom;
    if (edits.answerKey !== undefined) data.answerKey = edits.answerKey;
    if (edits.explanation !== undefined) data.explanation = edits.explanation;
    if (edits.tags !== undefined) data.tags = edits.tags;
    if (
      question.questionType === "MCQ" &&
      edits.options !== undefined &&
      edits.options.some((option) => option.isCorrect)
    ) {
      data.options = {
        kind: "mcq",
        choices: edits.options,
        layout: parseMcqLayout(question.options),
      } as Prisma.InputJsonValue;
      if (edits.answerKey === undefined) {
        data.answerKey = edits.options
          .filter((option) => option.isCorrect)
          .map((option) => option.label)
          .join(", ");
      }
    }
  }

  const updated = await prisma.question.updateMany({ where, data });
  if (updated.count === 0) {
    return {
      success: false,
      error: "This question was already reviewed.",
      code: "ALREADY_REVIEWED",
    };
  }

  await notifyReviewOutcome({
    actor,
    schoolId: actor.schoolId,
    questionId: question.id,
    questionText: question.questionText,
    action,
    notificationLabel,
  });

  return { success: true, status };
}

async function notifyReviewOutcome(input: {
  actor: ReviewActor;
  schoolId: string;
  questionId: string;
  questionText: string;
  action: ReviewAction;
  notificationLabel: string;
}) {
  try {
    const admins = await prisma.user.findMany({
      where: { schoolId: input.schoolId, role: "SCHOOL_ADMIN", isActive: true },
      select: { id: true },
    });
    if (admins.length === 0) return;

    const snippet =
      input.questionText.length > 90
        ? `${input.questionText.slice(0, 90)}…`
        : input.questionText;
    const article = /^[aeiou]/i.test(input.notificationLabel) ? "an" : "a";
    const decision = input.action === "approve" ? "approved" : "rejected";

    await notifyMany(
      admins.map((admin) => ({
        userId: admin.id,
        schoolId: input.schoolId,
        type: "QUESTION_REVIEWED" as const,
        title: `A teacher ${decision} ${article} ${input.notificationLabel}`,
        body: `${input.action === "approve" ? "Approved" : "Rejected"} by ${
          input.actor.name ?? "a teacher"
        }: "${snippet}"`,
        data: { url: "/dashboard/questions", questionIds: [input.questionId] },
      }))
    );
  } catch {
    return;
  }
}
