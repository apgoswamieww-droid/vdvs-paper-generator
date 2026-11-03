import { NextResponse } from "next/server";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";
import { updatePaperStatusForTeacher } from "@/lib/paper-mobile-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: mobileCorsHeaders });
}

export async function PATCH(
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

    const body = await req.json().catch(() => null);
    const status = body?.status;
    if (typeof status !== "string") {
      return mobileJson(
        { code: "INVALID_REQUEST", error: "A valid status (DRAFT, PUBLISHED, or ARCHIVED) is required." },
        { status: 400 }
      );
    }

    const result = await updatePaperStatusForTeacher(auth.teacher, id, status);
    if (!result.success) {
      return mobileJson(
        { code: "STATUS_UPDATE_FAILED", error: result.error ?? "Failed to update paper status." },
        { status: 400 }
      );
    }

    return mobileJson({ ok: true, status: result.status }, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/papers/[id]/status] PATCH failed", error);
    return mobileJson({ error: "Could not update paper status." }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  return PATCH(req, { params });
}

