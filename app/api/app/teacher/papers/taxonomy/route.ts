import { NextResponse } from "next/server";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";
import { getPaperTaxonomyForTeacher } from "@/lib/paper-mobile-service";
import { parseJsonQuery, parseLanguages } from "@/lib/paper-mobile-validation";
import type { CustomExamConfig } from "@/lib/paper-page";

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
    const examId = url.searchParams.get("examId") ?? "jee-main";
    const languages = parseLanguages(url.searchParams.get("languages"));
    const customExamConfig = parseJsonQuery<CustomExamConfig>(
      url.searchParams.get("customExamConfig")
    );

    const subjects = await getPaperTaxonomyForTeacher(auth.teacher, {
      examId,
      languages,
      customExamConfig,
    });

    return mobileJson({ ok: true, subjects }, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/papers/taxonomy] failed", error);
    return mobileJson({ error: "Could not load chapters." }, { status: 500 });
  }
}
