import { NextResponse } from "next/server";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";
import { getPaperQuestionsForTeacher } from "@/lib/paper-mobile-service";
import { paperQuestionQuerySchema } from "@/lib/paper-mobile-validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: mobileCorsHeaders });
}

export async function GET(req: Request) {
  try {
    const auth = await requireMobileTeacher(req);
    if ("error" in auth) return auth.error;

    const url = new URL(req.url);
    const parsed = paperQuestionQuerySchema.safeParse(
      Object.fromEntries(url.searchParams.entries())
    );

    if (!parsed.success) {
      return mobileJson(
        {
          code: "INVALID_FILTERS",
          error: parsed.error.issues[0]?.message ?? "Check the selected chapter and try again.",
        },
        { status: 400 }
      );
    }

    const data = await getPaperQuestionsForTeacher(auth.teacher, parsed.data);
    return mobileJson({ ok: true, ...data }, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/papers/questions] failed", error);
    return mobileJson({ error: "Could not load questions for this chapter." }, { status: 500 });
  }
}
