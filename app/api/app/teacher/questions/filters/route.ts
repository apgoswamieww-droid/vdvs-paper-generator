import { NextResponse } from "next/server";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";
import { getTeacherQuestionFilters } from "@/lib/teacher-questions";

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

    const filters = await getTeacherQuestionFilters(auth.teacher);
    return mobileJson(filters, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/questions/filters] failed", error);
    return mobileJson(
      { error: "Could not load the question filters." },
      { status: 500 }
    );
  }
}
