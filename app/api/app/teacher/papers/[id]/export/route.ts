import { NextResponse } from "next/server";

import {
  mobileCorsHeaders,
  mobileJson,
  requireMobileTeacher,
} from "@/lib/mobile-api";
import { signMobileExportToken } from "@/lib/mobile-export-token";
import { exportPaperSchema } from "@/lib/paper-mobile-validation";
import { normalizeSetCount } from "@/lib/paper-sets";
import prisma from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function requestOrigin(req: Request): string {
  const explicit = process.env.MOBILE_EXPORT_BASE_URL;
  if (explicit) return explicit.replace(/\/$/, "");

  const url = new URL(req.url);
  const proto = req.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? url.host;

  if (process.env.NODE_ENV !== "production") {
    return `${proto}://${host}`;
  }

  const configured = process.env.NEXTAUTH_URL || process.env.APP_URL;
  if (configured) return configured.replace(/\/$/, "");

  return `${proto}://${host}`;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: mobileCorsHeaders });
}

export async function POST(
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

    const parsed = exportPaperSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return mobileJson(
        {
          code: "INVALID_REQUEST",
          error: parsed.error.issues[0]?.message ?? "Check the export options.",
        },
        { status: 400 }
      );
    }

    const { documentType, format, includeAnswerKey } = parsed.data;
    if (documentType === "omr" && format !== "pdf") {
      return mobileJson(
        { code: "INVALID_FORMAT", error: "OMR sheets export as PDF only." },
        { status: 400 }
      );
    }

    const paper = await prisma.paper.findFirst({
      where: { id, schoolId: auth.teacher.schoolId },
      select: { id: true, setCount: true },
    });
    if (!paper) {
      return mobileJson({ code: "NOT_FOUND", error: "Paper not found." }, { status: 404 });
    }

    const setCount = normalizeSetCount(parsed.data.setCount ?? paper.setCount);
    const setIndex =
      parsed.data.setIndex === null || parsed.data.setIndex === undefined
        ? null
        : Math.min(setCount - 1, Math.max(0, parsed.data.setIndex));

    const token = signMobileExportToken({
      paperId: paper.id,
      schoolId: auth.teacher.schoolId,
      teacherId: auth.teacher.id,
      documentType,
      format,
      setCount,
      setIndex,
      includeAnswerKey,
    });

    const path = format === "pdf" ? "/api/export-pdf" : "/api/export-docx";
    const url = `${requestOrigin(req)}${path}?token=${encodeURIComponent(token)}`;

    return mobileJson({ ok: true, url, expiresIn: 300 }, { status: 200 });
  } catch (error) {
    console.error("[/api/app/teacher/papers/[id]/export] failed", error);
    return mobileJson(
      {
        code: "EXPORT_UNAVAILABLE",
        error:
          error instanceof Error && error.message.includes("MOBILE_EXPORT_SECRET")
            ? "Paper downloads are not configured on this server."
            : "Could not prepare this download.",
      },
      { status: 500 }
    );
  }
}
