import { NextResponse } from "next/server";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileStudent,
} from "@/lib/mobile-api";
import { fetchStudentDashboardData } from "@/app/(dashboard)/dashboard/student/dashboard-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: mobileCorsHeaders });
}

export async function GET(req: Request) {
  try {
    const auth = await requireMobileStudent(req);
    if ("error" in auth) {
      return auth.error;
    }

    const dashboard = await fetchStudentDashboardData(
      auth.student.id,
      auth.student.schoolId,
      auth.student.name,
      auth.student.email
    );
    return mobileJson(dashboard, { status: 200 });
  } catch (error) {
    console.error("[/api/app/student/dashboard] failed", error);
    return mobileJson(
      { error: "Could not load the student dashboard." },
      { status: 500 }
    );
  }
}

