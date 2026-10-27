import { NextResponse } from "next/server";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";
import { convertQuestionTypeForTeacher } from "@/lib/paper-mobile-service";
import { convertQuestionSchema } from "@/lib/paper-mobile-validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: mobileCorsHeaders });
}

export async function POST(req: Request) {
  try {
    const auth = await requireMobileTeacher(req);
    if ("error" in auth) return auth.error;

    const parsed = convertQuestionSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return mobileJson(
        {
          code: "INVALID_REQUEST",
          error: parsed.error.issues[0]?.message ?? "Check the question type.",
        },
        { status: 400 }
      );
    }

    const result = await convertQuestionTypeForTeacher(auth.teacher, parsed.data);
    if (!result.success) {
      return mobileJson(
        { code: "CONVERT_FAILED", error: result.error ?? "Could not convert this question." },
        { status: result.error === "Question not found." ? 404 : 400 }
      );
    }

    return mobileJson({ ok: true, question: result.question }, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/papers/questions/convert] failed", error);
    return mobileJson({ error: "Could not convert this question." }, { status: 500 });
  }
}
