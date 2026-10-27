import { NextResponse } from "next/server";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";
import {
  listPapersForTeacher,
  savePaperDraftForTeacher,
  type SavePaperDraftInput,
} from "@/lib/paper-mobile-service";
import { savePaperSchema } from "@/lib/paper-mobile-validation";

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
    const data = await listPapersForTeacher(auth.teacher, {
      search: url.searchParams.get("search") ?? undefined,
      subjectId: url.searchParams.get("subjectId") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      page: Number(url.searchParams.get("page") ?? "1"),
      pageSize: Number(url.searchParams.get("pageSize") ?? "20"),
    });

    return mobileJson({ ok: true, ...data }, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/papers] GET failed", error);
    return mobileJson({ error: "Could not load papers." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const auth = await requireMobileTeacher(req);
    if ("error" in auth) return auth.error;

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

    const result = await savePaperDraftForTeacher(
      auth.teacher,
      parsed.data as unknown as SavePaperDraftInput
    );

    if (!result.success) {
      return mobileJson(
        { code: "SAVE_FAILED", error: result.error ?? "Could not save this paper." },
        { status: 400 }
      );
    }

    return mobileJson(
      { ok: true, paperId: result.paperId },
      { status: parsed.data.paperId ? 200 : 201 }
    );
  } catch (error) {
    console.error("[/api/app/teacher/papers] POST failed", error);
    return mobileJson({ error: "Could not save this paper." }, { status: 500 });
  }
}
