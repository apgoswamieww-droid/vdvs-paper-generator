import { NextResponse } from "next/server";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";
import {
  deletePaperForTeacher,
  getPaperDetailForTeacher,
  savePaperDraftForTeacher,
  type SavePaperDraftInput,
} from "@/lib/paper-mobile-service";
import { savePaperSchema } from "@/lib/paper-mobile-validation";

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

    const paper = await getPaperDetailForTeacher(auth.teacher, id);
    if (!paper) {
      return mobileJson({ code: "NOT_FOUND", error: "Paper not found." }, { status: 404 });
    }

    return mobileJson({ ok: true, paper }, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/papers/[id]] GET failed", error);
    return mobileJson({ error: "Could not load this paper." }, { status: 500 });
  }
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

    const parsed = savePaperSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return mobileJson(
        {
          code: "INVALID_REQUEST",
          error: parsed.error.issues[0]?.message ?? "Check the paper details and try again.",
        },
        { status: 400 }
      );
    }

    const result = await savePaperDraftForTeacher(auth.teacher, {
      ...(parsed.data as unknown as SavePaperDraftInput),
      paperId: id,
    });

    if (!result.success) {
      return mobileJson(
        { code: "SAVE_FAILED", error: result.error ?? "Could not save this paper." },
        { status: 400 }
      );
    }

    return mobileJson({ ok: true, paperId: result.paperId ?? id }, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/papers/[id]] PATCH failed", error);
    return mobileJson({ error: "Could not save this paper." }, { status: 500 });
  }
}

export async function DELETE(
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

    const result = await deletePaperForTeacher(auth.teacher, id);
    if (!result.success) {
      return mobileJson(
        { code: "DELETE_FAILED", error: result.error ?? "Could not delete this paper." },
        { status: result.error === "Paper not found." ? 404 : 400 }
      );
    }

    return mobileJson({ ok: true }, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/papers/[id]] DELETE failed", error);
    return mobileJson({ error: "Could not delete this paper." }, { status: 500 });
  }
}
