import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";
import {
  reviewEditsSchema,
  reviewQuestionCore,
} from "@/lib/question-review";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const decisionSchema = z.object({
  action: z.enum(["approve", "reject"]),
  edits: reviewEditsSchema.optional(),
});

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: mobileCorsHeaders });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireMobileTeacher(req);
    if ("error" in auth) {
      return auth.error;
    }

    const { id } = await params;
    if (!id?.trim()) {
      return mobileJson(
        { code: "NOT_FOUND", error: "Question not found." },
        { status: 404 }
      );
    }

    const parsed = decisionSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return mobileJson(
        {
          code: "INVALID_REQUEST",
          error: parsed.error.issues[0]?.message ?? "Invalid request.",
        },
        { status: 400 }
      );
    }

    const { action, edits } = parsed.data;
    if (action === "approve" && edits?.options !== undefined) {
      if (edits.options.length < 2) {
        return mobileJson(
          {
            code: "INVALID_EDITS",
            error: "MCQ questions need at least 2 options.",
          },
          { status: 400 }
        );
      }
      if (!edits.options.some((option) => option.isCorrect)) {
        return mobileJson(
          {
            code: "INVALID_EDITS",
            error: "Mark at least one correct option.",
          },
          { status: 400 }
        );
      }
    }

    const result = await reviewQuestionCore({
      actor: {
        id: auth.teacher.id,
        name: auth.teacher.name,
        schoolId: auth.teacher.schoolId,
      },
      questionId: id,
      action,
      edits,
      scope: "teacher-or-unassigned",
    });

    if (!result.success) {
      const status =
        result.code === "NOT_FOUND"
          ? 404
          : result.code === "ALREADY_REVIEWED"
            ? 409
            : 400;
      return mobileJson(
        { code: result.code ?? "REVIEW_FAILED", error: result.error },
        { status }
      );
    }

    revalidatePath("/dashboard/teacher/questions/review");
    revalidatePath("/dashboard/questions");

    return mobileJson(result, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/review-queue/[id]/decision] failed", error);
    return mobileJson(
      { error: "Could not save this review." },
      { status: 500 }
    );
  }
}
