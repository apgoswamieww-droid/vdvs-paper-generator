import { NextResponse } from "next/server";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";
import { listTeacherQuestions } from "@/lib/teacher-questions";
import { questionFilterSchema, stripFilterSentinels } from "@/lib/validations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: mobileCorsHeaders });
}

export async function GET(req: Request) {
  try {
    const auth = await requireMobileTeacher(req);
    if ("error" in auth) {
      return auth.error;
    }

    const url = new URL(req.url);
    const rawFilters = Object.fromEntries(url.searchParams.entries());
    const filters = questionFilterSchema.safeParse(stripFilterSentinels(rawFilters));

    if (!filters.success) {
      return mobileJson(
        {
          code: "INVALID_FILTERS",
          error: "Check the selected filters and try again.",
        },
        { status: 400 }
      );
    }

    const data = await listTeacherQuestions(auth.teacher, filters.data);
    return mobileJson(data, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/questions] failed", error);
    return mobileJson(
      { error: "Could not load the question bank." },
      { status: 500 }
    );
  }
}
