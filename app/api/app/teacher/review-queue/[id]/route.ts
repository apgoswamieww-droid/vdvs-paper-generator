import { NextResponse } from "next/server";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";
import { getTeacherReviewQuestionById } from "@/lib/teacher-questions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: mobileCorsHeaders });
}

export async function GET(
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

    const question = await getTeacherReviewQuestionById(auth.teacher, id);
    if (!question) {
      return mobileJson(
        {
          code: "NOT_FOUND",
          error: "This question is no longer in your review queue.",
        },
        { status: 404 }
      );
    }

    return mobileJson(question, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/review-queue/[id]] failed", error);
    return mobileJson(
      { error: "Could not load this question." },
      { status: 500 }
    );
  }
}
