import { NextResponse } from "next/server";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";
import { getTeacherDashboard } from "@/lib/teacher-dashboard";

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

    const dashboard = await getTeacherDashboard(auth.teacher);
    return mobileJson(dashboard, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/dashboard] failed", error);
    return mobileJson(
      { error: "Could not load the teacher dashboard." },
      { status: 500 }
    );
  }
}
