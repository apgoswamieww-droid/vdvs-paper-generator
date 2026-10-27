import { NextResponse } from "next/server";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";
import { getSelectedQuestionDetailsForTeacher } from "@/lib/paper-mobile-service";
import { questionIdsSchema } from "@/lib/paper-mobile-validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: mobileCorsHeaders });
}

export async function POST(req: Request) {
  try {
    const auth = await requireMobileTeacher(req);
    if ("error" in auth) return auth.error;

    const parsed = questionIdsSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return mobileJson(
        {
          code: "INVALID_REQUEST",
          error: parsed.error.issues[0]?.message ?? "Select questions to preview.",
        },
        { status: 400 }
      );
    }

    const questions = await getSelectedQuestionDetailsForTeacher(
      auth.teacher,
      parsed.data.questionIds,
      parsed.data.currentPaperId
    );

    return mobileJson({ ok: true, questions }, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/papers/questions/details] failed", error);
    return mobileJson({ error: "Could not load the selected questions." }, { status: 500 });
  }
}
