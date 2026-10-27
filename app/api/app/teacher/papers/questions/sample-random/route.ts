import { NextResponse } from "next/server";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";
import { sampleRandomQuestionsForTeacher } from "@/lib/paper-mobile-service";
import { sampleRandomQuestionsSchema } from "@/lib/paper-mobile-validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: mobileCorsHeaders });
}

export async function POST(req: Request) {
  try {
    const auth = await requireMobileTeacher(req);
    if ("error" in auth) return auth.error;

    const parsed = sampleRandomQuestionsSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return mobileJson(
        {
          code: "INVALID_REQUEST",
          error: parsed.error.issues[0]?.message ?? "Choose chapters and question counts.",
        },
        { status: 400 }
      );
    }

    const result = await sampleRandomQuestionsForTeacher(auth.teacher, parsed.data);
    if (!result.success) {
      return mobileJson(
        { code: "NO_QUESTIONS", error: result.error ?? "No questions available." },
        { status: 400 }
      );
    }

    return mobileJson({ ok: true, ...result }, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/papers/questions/sample-random] failed", error);
    return mobileJson({ error: "Could not select random questions." }, { status: 500 });
  }
}
