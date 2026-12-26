import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  if (session.role !== "SCHOOL_ADMIN" && session.role !== "TEACHER") {
    return NextResponse.json({ ok: false, error: "Forbidden." }, { status: 403 });
  }

  const materials = await prisma.studyMaterial.findMany({
    where: { schoolId: session.schoolId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      medium: true,
      fileName: true,
      mimeType: true,
      fileSize: true,
      status: true,
      errorMessage: true,
      chunkCount: true,
      totalPages: true,
      createdAt: true,
      classLevel: { select: { id: true, name: true } },
      subject: { select: { id: true, name: true, code: true } },
      chapter: { select: { id: true, name: true } },
      uploadedBy: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ ok: true, materials });
}
