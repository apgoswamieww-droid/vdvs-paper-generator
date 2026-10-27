"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { reviewEditsSchema, reviewQuestionCore } from "@/lib/question-review";

// ============================================================
//  TEACHER — AI Question Review Queue
//  A teacher can approve (with optional edits) or reject AI-
//  generated questions that were explicitly assigned to them.
//  Unassigned AI questions are handled by the school admin
//  (assigned to a teacher for review). Approved questions enter
//  the active bank.
// ============================================================

const reviewSchema = z.object({
  id: z.string().min(1),
  action: z.enum(["approve", "reject"]),
  edits: reviewEditsSchema.optional(),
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

  const result = await reviewQuestionCore({
    actor: {
      id: session.id,
      name: session.name ?? null,
      schoolId: session.schoolId,
    },
    questionId: id,
    action,
    edits,
    scope: isAdmin ? "school" : "teacher-or-unassigned",
    notificationLabel: "AI question",
  });
  if (!result.success) {
    return { success: false, error: result.error };
  }

  revalidatePath("/dashboard/teacher/questions/review");
  revalidatePath("/dashboard/questions");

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