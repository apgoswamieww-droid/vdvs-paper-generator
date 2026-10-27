import { NextResponse } from "next/server";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";
import { getPaperForEditForTeacher } from "@/lib/paper-mobile-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: mobileCorsHeaders });
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireMobileTeacher(req);
    if ("error" in auth) return auth.error;

    const { id } = await params;
    if (!id?.trim()) {
      return mobileJson({ code: "NOT_FOUND", error: "Paper not found." }, { status: 404 });
    }

    const paper = await getPaperForEditForTeacher(auth.teacher, id);
    if (!paper) {
      return mobileJson({ code: "NOT_FOUND", error: "Paper not found." }, { status: 404 });
    }

    return mobileJson({ ok: true, paper }, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/papers/[id]/edit] GET failed", error);
    return mobileJson({ error: "Could not load this paper for editing." }, { status: 500 });
  }
}
