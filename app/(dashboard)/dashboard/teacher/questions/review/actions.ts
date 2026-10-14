"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { BLOOM_LEVELS } from "@/lib/validations";
import { parseMcqLayout } from "@/lib/question-options";
import { notifyMany } from "@/lib/notifications";

// ============================================================
//  TEACHER — AI Question Review Queue
//  A teacher can approve (with optional edits) or reject AI-
//  generated questions that were explicitly assigned to them.
//  Unassigned AI questions are handled by the school admin
//  (assigned to a teacher for review). Approved questions enter
//  the active bank.
// ============================================================

const editSchema = z.object({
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

const reviewSchema = z.object({
  id: z.string().min(1),
  action: z.enum(["approve", "reject"]),
  edits: editSchema.optional(),
});

export type ReviewActionResult = { success: boolean; error?: string };

export async function reviewQuestion(raw: unknown): Promise<ReviewActionResult> {
  const parsed = reviewSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid request." };
  }
  const { id, action, edits } = parsed.data;

  const session = await requireSession();
  const isTeacher = session.role === "TEACHER";
  const isAdmin = session.role === "SCHOOL_ADMIN" || session.role === "SUPER_ADMIN";
  if (!isTeacher && !isAdmin) {
    return { success: false, error: "Only teachers or school admins can review questions." };
  }

  const question = await prisma.question.findFirst({
    where: {
      id,
      schoolId: session.schoolId,
      status: "PENDING",
      ...(isAdmin ? {} : { OR: [{ assignedTeacherId: session.id }, { assignedTeacherId: null }] }),
    },
    select: { id: true, questionType: true, options: true, questionText: true },
  });
  if (!question) {
    return { success: false, error: "This question is not in your review queue." };
  }

  if (action === "approve") {
    const data: Prisma.QuestionUpdateInput = {
      status: "APPROVED",
      reviewedBy: { connect: { id: session.id } },
    };

    if (edits) {
      if (edits.questionText !== undefined) data.questionText = edits.questionText;
      if (edits.difficulty !== undefined) data.difficulty = edits.difficulty;
      if (edits.bloom !== undefined) data.bloomLevel = edits.bloom;
      if (edits.answerKey !== undefined) data.answerKey = edits.answerKey;
      if (edits.explanation !== undefined) data.explanation = edits.explanation;
      if (edits.tags !== undefined) data.tags = edits.tags;
      if (
        question.questionType === "MCQ" &&
        edits.options !== undefined &&
        edits.options.some((o) => o.isCorrect)
      ) {
        data.options = {
          kind: "mcq",
          choices: edits.options,
          layout: parseMcqLayout(question.options),
        };
        if (edits.answerKey === undefined) {
          data.answerKey = edits.options
            .filter((o) => o.isCorrect)
            .map((o) => o.label)
            .join(", ");
        }
      }
    }

    await prisma.question.update({ where: { id }, data });
  } else {
    await prisma.question.update({
      where: { id },
      data: { status: "REJECTED", reviewedById: session.id },
    });
  }

  revalidatePath("/dashboard/teacher/questions/review");
  revalidatePath("/dashboard/questions");

  // The admins who routed this question find out the moment it is decided.
  try {
    const admins = await prisma.user.findMany({
      where: { schoolId: session.schoolId, role: "SCHOOL_ADMIN", isActive: true },
      select: { id: true },
    });
    if (admins.length > 0) {
      const snippet =
        question.questionText.length > 90
          ? `${question.questionText.slice(0, 90)}…`
          : question.questionText;
      await notifyMany(
        admins.map((admin) => ({
          userId: admin.id,
          schoolId: session.schoolId,
          type: "QUESTION_REVIEWED",
          title:
            action === "approve"
              ? "A teacher approved an AI question"
              : "A teacher rejected an AI question",
          body:
            action === "approve"
              ? `Approved by ${session.name ?? "a teacher"}: "${snippet}"`
              : `Rejected by ${session.name ?? "a teacher"}: "${snippet}"`,
          data: { url: "/dashboard/questions", questionIds: [id] },
        }))
      );
    }
  } catch {
    // never fail the review itself because a notification could not be sent
  }

  return { success: true };
}

const bulkReviewSchema = z.object({
  ids: z.array(z.string().min(1)).min(1),
  action: z.enum(["approve", "reject"]),
});

export async function bulkReviewQuestions(raw: unknown): Promise<ReviewActionResult> {
  const parsed = bulkReviewSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: "Invalid request." };
  }
  const { ids, action } = parsed.data;

  const session = await requireSession();
  const isTeacher = session.role === "TEACHER";
  const isAdmin = session.role === "SCHOOL_ADMIN" || session.role === "SUPER_ADMIN";
  if (!isTeacher && !isAdmin) {
    return { success: false, error: "Only teachers or school admins can review questions." };
  }

  const questions = await prisma.question.findMany({
    where: {
      id: { in: ids },
      schoolId: session.schoolId,
      status: "PENDING",
      ...(isAdmin ? {} : { OR: [{ assignedTeacherId: session.id }, { assignedTeacherId: null }] }),
    },
    select: { id: true },
  });

  if (questions.length === 0) {
    return { success: false, error: "No matching questions found in your review queue." };
  }

  const validIds = questions.map((q) => q.id);

  if (action === "approve") {
    await prisma.question.updateMany({
      where: { id: { in: validIds } },
      data: { status: "APPROVED", reviewedById: session.id },
    });
  } else {
    await prisma.question.updateMany({
      where: { id: { in: validIds } },
      data: { status: "REJECTED", reviewedById: session.id },
    });
  }

  revalidatePath("/dashboard/teacher/questions/review");
  revalidatePath("/dashboard/questions");

  return { success: true };
}