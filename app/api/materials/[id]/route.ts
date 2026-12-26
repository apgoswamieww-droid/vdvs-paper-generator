import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  if (session.role !== "SCHOOL_ADMIN" && session.role !== "TEACHER") {
    return NextResponse.json({ ok: false, error: "Forbidden." }, { status: 403 });
  }

  const { id } = await params;
  const material = await prisma.studyMaterial.findFirst({
    where: { id, schoolId: session.schoolId },
    select: {
      id: true,
      title: true,
      medium: true,
      fileName: true,
      status: true,
      chunkCount: true,
      totalPages: true,
      classLevel: { select: { id: true, name: true } },
      subject: { select: { id: true, name: true } },
      chapter: { select: { id: true, name: true } },
      chunks: {
        orderBy: { chunkIndex: "asc" },
        select: {
          id: true,
          chunkIndex: true,
          pageNumber: true,
          heading: true,
          content: true,
          tokenEstimate: true,
          keywords: true,
        },
      },
    },
  });

  if (!material) {
    return NextResponse.json({ ok: false, error: "Material not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, material });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  if (session.role !== "SCHOOL_ADMIN" && session.role !== "TEACHER") {
    return NextResponse.json({ ok: false, error: "Forbidden." }, { status: 403 });
  }

  const { id } = await params;
  const deleted = await prisma.studyMaterial.deleteMany({
    where: { id, schoolId: session.schoolId },
  });

  if (deleted.count === 0) {
    return NextResponse.json({ ok: false, error: "Material not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
