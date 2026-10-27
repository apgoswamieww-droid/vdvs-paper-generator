import { NextResponse } from "next/server";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";
import { getReplacementQuestionsForTeacher } from "@/lib/paper-mobile-service";
import { replacementQuestionsSchema } from "@/lib/paper-mobile-validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: mobileCorsHeaders });
}

export async function POST(req: Request) {
  try {
    const auth = await requireMobileTeacher(req);
    if ("error" in auth) return auth.error;

    const parsed = replacementQuestionsSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return mobileJson(
        {
          code: "INVALID_REQUEST",
          error: parsed.error.issues[0]?.message ?? "Choose a question to replace.",
        },
        { status: 400 }
      );
    }

    const result = await getReplacementQuestionsForTeacher(auth.teacher, parsed.data);
    if (!result.success) {
      return mobileJson(
        { code: "NOT_FOUND", error: result.error ?? "Question not found." },
        { status: 404 }
      );
    }

    return mobileJson({ ok: true, ...result }, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/papers/questions/replacements] failed", error);
    return mobileJson({ error: "Could not load replacement questions." }, { status: 500 });
  }
}
