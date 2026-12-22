import { NextRequest, NextResponse } from "next/server";
import { existsSync, readFileSync } from "fs";
import path from "path";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import {
  buildHeaderContext,
  buildVidyadhishHeaderConfig,
  headerConfigToHTML,
  normalizeHeaderConfig,
  type HeaderConfig,
} from "@/lib/paper-header";
import {
  isLandscape,
  normalizePageConfig,
  pageSetupCss,
  pdfFormat,
  type PageConfig,
} from "@/lib/paper-page";
import {
  correctMcqLabels,
  mcqOptionsLayout,
  parseMcqLayout,
  parseMcqOptions,
  resolveAnswerKeyDisplay,
  resolveAnswerKeyForGrid,
} from "@/lib/question-options";
import {
  documentFileSuffix,
  isPaperDocumentType,
  type PaperDocumentType,
} from "@/lib/paper-document";
import { displaySectionInstructions } from "@/lib/section-instructions";
import {
  applySetTransform,
  normalizeSetCount,
  setLabel,
} from "@/lib/paper-sets";
import katex from "katex";

import { verifyMobileExportToken } from "@/lib/mobile-export-token";
import {
  buildExportHTML,
  buildPaperHTML,
  generatePDF,
  type PaperForExport,
} from "@/lib/paper-export-html";

export const runtime = "nodejs";
export const maxDuration = 60;

// ============================================================
//  POST /api/export-pdf
//  Body: { paperId: string, documentType?: "paper" | "answer-key" | "solution" | "omr",
//          includeAnswerKey?: boolean, pageOverrides?: PageConfig,
//          setCount?: number }
//
//  Renders a styled HTML layout â€” the paper, or its separate answer key /
//  solution / OMR sheet â€” into a pixel-perfect, print-ready PDF using Puppeteer
//  (puppeteer-core). Supports Gujarati Unicode fonts and KaTeX math.
//
//  Multiple sets: when the paper (or the request) asks for more than one set,
//  each set is the same paper reshuffled from a per-set seed â€” question order
//  inside sections and MCQ option order both move â€” so every set carries its
//  own answer key, solution and OMR sheet inside the one document.
// ============================================================

type PdfExportInput = {
  paperId: string;
  schoolId: string;
  includeAnswerKey?: boolean;
  pageOverrides?: PageConfig;
  documentType?: unknown;
  setCount?: number;
  setIndex?: number | null;
};

async function runPdfExport(input: PdfExportInput): Promise<Response> {
  try {
    const {
      paperId,
      schoolId,
      includeAnswerKey = false,
      pageOverrides,
      documentType: rawDocumentType,
      setCount: rawSetCount,
      setIndex: rawSetIndex,
    } = input;
    const documentType: PaperDocumentType = isPaperDocumentType(rawDocumentType)
      ? rawDocumentType
      : "paper";

    if (!paperId) {
      return NextResponse.json({ error: "paperId is required" }, { status: 400 });
    }

    // Fetch the paper â€” scoped to the authenticated user's school
    const paper = await prisma.paper.findFirst({
      where: { id: paperId, schoolId },
      select: {
        id: true,
        title: true,
        setCount: true,
        totalMarks: true,
        passingMarks: true,
        duration: true,
        instructions: true,
        schoolHeader: true,
        headerConfig: true,
        watermarkText: true,
        pageConfig: true,
        createdAt: true,
        schoolId: true,
        headerTemplate: { select: { config: true } },
        subject: {
          select: {
            name: true,
            classLevel: { select: { name: true } },
          },
        },
        school: {
          select: {
            name: true,
            logoUrl: true,
            address: true,
            phone: true,
            board: true,
            academicYear: true,
            headerConfig: true,
          },
        },
        sections: {
          orderBy: { order: "asc" },
          include: {
            questions: {
              orderBy: { order: "asc" },
              include: {
                question: {
                  select: {
                    id: true,
                    questionText: true,
                    questionType: true,
                    difficulty: true,
                    marks: true,
                    options: true,
                    answerKey: true,
                    explanation: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!paper) {
      return NextResponse.json({ error: "Paper not found" }, { status: 404 });
    }

    // Page setup: the paper's saved config, optionally overridden for this export.
    const pageConfig = normalizePageConfig(pageOverrides ?? paper.pageConfig);

    // If paper has no headerTemplate and school has no headerConfig, resolve the school's default template
    if (!paper.headerTemplate?.config && !paper.school?.headerConfig && paper.schoolId) {
      const fallbackTmpl = await prisma.headerTemplate.findFirst({
        where: { schoolId: paper.schoolId },
        orderBy: [{ kind: "asc" }, { updatedAt: "desc" }],
        select: { config: true },
      });
      if (fallbackTmpl?.config) {
        paper.headerTemplate = { config: fallbackTmpl.config };
      }
    }

    const hasSpecificSet =
      typeof rawSetIndex === "number" && !isNaN(rawSetIndex) && rawSetIndex >= 0;

    let html: string;
    let setsSuffix = "";

    if (hasSpecificSet) {
      const setIdx = Number(rawSetIndex);
      const setPaper = setIdx === 0 ? paper : applySetTransform(paper, setIdx, paper.id);
      html = buildPaperHTML(setPaper, includeAnswerKey, pageConfig, documentType, setLabel(setIdx));
      setsSuffix = `_set_${setLabel(setIdx)}`;
    } else {
      // Sets: the request may override the paper's own set count (e.g. export
      // a single set while the paper is configured for four).
      const setCount = normalizeSetCount(rawSetCount ?? paper.setCount);
      html = buildExportHTML(paper, includeAnswerKey, pageConfig, documentType, setCount);
      setsSuffix = setCount > 1 ? "_all_sets" : "";
    }

    // Generate PDF with Puppeteer
    const pdfBuffer = await generatePDF(html, pageConfig, documentType);

    const baseName = paper.title.replace(/[^a-zA-Z0-9]/g, "_") || "paper";

    return new Response(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${baseName}${documentFileSuffix(documentType)}${setsSuffix}.pdf"`,
      },
    });
  } catch (error) {
    console.error("PDF export error:", error);
    return NextResponse.json(
      { error: "Failed to generate PDF. Please try again." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    // ï¿½ï¿½ Auth: require session + tenant scoping ï¿½ï¿½
    const session = await requireSession();
    const body = await request.json();
    return runPdfExport({ ...body, schoolId: session.schoolId });
  } catch (error) {
    console.error("PDF export error:", error);
    const message = error instanceof Error ? error.message : "";
    if (message.startsWith("Unauthorized")) {
      return NextResponse.json({ error: "Sign in to export papers." }, { status: 401 });
    }
    if (message.startsWith("Forbidden")) {
      return NextResponse.json({ error: "You cannot export papers." }, { status: 403 });
    }
    return NextResponse.json(
      { error: "Failed to generate PDF. Please try again." },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const token = new URL(request.url).searchParams.get("token");
  const payload = verifyMobileExportToken(token);
  if (!payload || payload.format !== "pdf") {
    return NextResponse.json({ error: "This download link is invalid or expired." }, { status: 401 });
  }

  return runPdfExport({
    paperId: payload.paperId,
    schoolId: payload.schoolId,
    includeAnswerKey: payload.includeAnswerKey,
    documentType: payload.documentType,
    setCount: payload.setCount,
    setIndex: payload.setIndex,
  });
}
