import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { extractMaterialPages } from "@/lib/rag/extractor";
import { chunkMaterialPages } from "@/lib/rag/chunker";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const MAX_FILE_BYTES = 300 * 1024 * 1024; // 300 MB

const metaSchema = z.object({
  title: z.string().trim().min(2, "Title is required.").max(160),
  classLevelId: z.string().min(1, "Standard is required."),
  subjectId: z.string().min(1, "Subject is required."),
  chapterId: z.string().optional().nullable(),
  medium: z.enum(["ENGLISH", "GUJARATI", "HINDI"]).default("ENGLISH"),
  pageFrom: z.coerce.number().int().min(1).optional().nullable(),
  pageTo: z.coerce.number().int().min(1).optional().nullable(),
});

export async function POST(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  if (session.role !== "SCHOOL_ADMIN" && session.role !== "TEACHER") {
    return NextResponse.json({ ok: false, error: "Forbidden." }, { status: 403 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch (err) {
    console.error("[/api/materials/upload] formData parse error:", err);
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? `Could not read uploaded form data: ${err.message}`
            : "Invalid multipart form data.",
      },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: "Please attach a PDF, DOCX, or TXT file." }, { status: 400 });
  }

  if (file.size === 0 || file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { ok: false, error: "File must be non-empty and under 300 MB." },
      { status: 400 }
    );
  }

  const parsedMeta = metaSchema.safeParse({
    title: formData.get("title"),
    classLevelId: formData.get("classLevelId"),
    subjectId: formData.get("subjectId"),
    chapterId: formData.get("chapterId") || null,
    medium: formData.get("medium") || "ENGLISH",
    pageFrom: formData.get("pageFrom") || null,
    pageTo: formData.get("pageTo") || null,
  });

  if (!parsedMeta.success) {
    return NextResponse.json(
      { ok: false, error: parsedMeta.error.issues[0]?.message ?? "Invalid metadata." },
      { status: 400 }
    );
  }

  const { title, classLevelId, subjectId, chapterId, medium, pageFrom, pageTo } = parsedMeta.data;

  // Verify tenant ownership of Standard & Subject (and optional Chapter)
  const subject = await prisma.subject.findFirst({
    where: {
      id: subjectId,
      classLevelId,
      schoolId: session.schoolId,
    },
    select: { id: true },
  });

  if (!subject) {
    return NextResponse.json(
      { ok: false, error: "Selected Standard / Subject does not belong to your school." },
      { status: 404 }
    );
  }

  if (chapterId) {
    const chapter = await prisma.chapter.findFirst({
      where: { id: chapterId, subjectId },
      select: { id: true },
    });
    if (!chapter) {
      return NextResponse.json(
        { ok: false, error: "Selected Chapter does not belong to this subject." },
        { status: 404 }
      );
    }
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const mimeType = file.type || "application/octet-stream";

  let material = await prisma.studyMaterial.create({
    data: {
      schoolId: session.schoolId,
      classLevelId,
      subjectId,
      chapterId: chapterId ?? null,
      uploadedById: session.id,
      title,
      medium,
      fileName: file.name,
      mimeType,
      fileSize: file.size,
      status: "PROCESSING",
    },
  });

  try {
    const extracted = await extractMaterialPages(buffer, file.name, mimeType, {
      pageFrom,
      pageTo,
    });
    const chunks = chunkMaterialPages(extracted.pages);

    if (chunks.length === 0) {
      throw new Error(
        "No readable text could be extracted from this file. If it is a scanned PDF, please upload a text-based PDF or DOCX."
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.materialChunk.createMany({
        data: chunks.map((c) => ({
          materialId: material.id,
          schoolId: session.schoolId,
          chunkIndex: c.chunkIndex,
          pageNumber: c.pageNumber,
          heading: c.heading,
          content: c.content,
          tokenEstimate: c.tokenEstimate,
          keywords: c.keywords,
        })),
      });

      material = await tx.studyMaterial.update({
        where: { id: material.id },
        data: {
          status: "READY",
          chunkCount: chunks.length,
          totalPages: extracted.totalPages,
          errorMessage: null,
        },
      });
    });

    return NextResponse.json({ ok: true, material });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to process textbook.";
    await prisma.studyMaterial.update({
      where: { id: material.id },
      data: {
        status: "FAILED",
        errorMessage: message.slice(0, 500),
      },
    });
    return NextResponse.json({ ok: false, error: message }, { status: 422 });
  }
}
