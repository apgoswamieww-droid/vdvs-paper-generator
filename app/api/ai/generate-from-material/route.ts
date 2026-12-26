import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { aiChat, AiError, getActiveAiConfig } from "@/lib/ai/provider";
import { parseJsonArray, normalizeQuestion } from "@/lib/ai/question-normalizer";
import { retrieveRelevantChunks } from "@/lib/rag/retriever";

const RAG_SYSTEM_PROMPT = `You are an expert school exam paper author for GSEB / CBSE schools.
Output ONLY a valid JSON object with a single key "questions": {"questions": [...]}.
Do not include any introductory text, explanation outside JSON, or markdown fences.
Each item in "questions" must have:
- "questionText": string
- "difficulty": "EASY" | "MEDIUM" | "HARD"
- "bloom": "REMEMBER" | "UNDERSTAND" | "APPLY" | "ANALYZE" | "EVALUATE" | "CREATE"
- "tags": string[]
- "answerKey": string
- "explanation": string
- For MCQ: "options": [{"label":"A","text":"...","isCorrect":false}, ...] (4 options, 1 true).`;

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const ragGenerateSchema = z.object({
  materialId: z.string().min(1, "Textbook / material is required."),
  topicQuery: z.string().trim().max(300).optional().default(""),
  pageFrom: z.coerce.number().int().min(1).optional().nullable(),
  pageTo: z.coerce.number().int().min(1).optional().nullable(),
  questionType: z.enum(["MCQ", "SHORT_ANSWER", "LONG_ANSWER", "TRUE_FALSE"]).default("MCQ"),
  difficulty: z.enum(["MIXED", "EASY", "MEDIUM", "HARD"]).default("MIXED"),
  medium: z.enum(["ENGLISH", "GUJARATI"]).optional(),
  quantity: z.coerce.number().int().min(1).max(20).default(5),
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

  let body: z.infer<typeof ragGenerateSchema>;
  try {
    body = ragGenerateSchema.parse(await req.json());
  } catch (err) {
    const message =
      err instanceof z.ZodError ? err.issues[0]?.message ?? "Invalid request." : "Invalid request.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }

  const material = await prisma.studyMaterial.findFirst({
    where: { id: body.materialId, schoolId: session.schoolId },
    select: {
      id: true,
      title: true,
      medium: true,
      status: true,
      classLevelId: true,
      subjectId: true,
      chapterId: true,
      classLevel: { select: { id: true, name: true } },
      subject: { select: { id: true, name: true } },
      chapter: { select: { id: true, name: true } },
    },
  });

  if (!material) {
    return NextResponse.json({ ok: false, error: "Study material not found." }, { status: 404 });
  }

  if (material.status !== "READY") {
    return NextResponse.json(
      { ok: false, error: "This material is not ready for question generation yet." },
      { status: 400 }
    );
  }

  const rawChunks = await retrieveRelevantChunks({
    schoolId: session.schoolId,
    materialId: material.id,
    query: body.topicQuery,
    pageFrom: body.pageFrom,
    pageTo: body.pageTo,
    topK: 12,
  });

  // Prefer substantive content chunks (>= 120 chars) so cover/index/page-number-only chunks don't skew generation
  const substantive = rawChunks.filter((c) => c.content.trim().length >= 120);
  const chunks = (substantive.length > 0 ? substantive : rawChunks).slice(0, 8);

  if (chunks.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error: body.topicQuery
          ? `No textbook sections matched "${body.topicQuery}". Try a broader keyword, clear the topic filter, or check the page range.`
          : "No textbook chunks found for that page range.",
      },
      { status: 404 }
    );
  }

  const targetMedium = body.medium ?? (material.medium === "GUJARATI" ? "GUJARATI" : "ENGLISH");
  const contextBlocks = chunks
    .map(
      (c, i) =>
        `[Excerpt ${i + 1}${c.pageNumber ? ` · Page ${c.pageNumber}` : ""}${c.heading ? ` · ${c.heading}` : ""}]\n${c.content}`
    )
    .join("\n\n---\n\n");

  const difficultyInstruction =
    body.difficulty === "MIXED"
      ? "Mix EASY, MEDIUM, and HARD questions."
      : `All questions should be ${body.difficulty} difficulty.`;

  const userPrompt = `Generate exactly ${body.quantity} high-quality ${body.questionType} exam questions grounded STRICTLY in the TEXTBOOK EXCERPTS below.

Metadata:
- Standard: ${material.classLevel.name}
- Subject: ${material.subject.name}${material.chapter ? `\n- Chapter: ${material.chapter.name}` : ""}
- Material: ${material.title}
- Language / Medium: ${targetMedium}
- Difficulty: ${difficultyInstruction}${body.topicQuery ? `\n- Focus Topic: ${body.topicQuery}` : ""}

Strict Requirements:
1. ALWAYS return a valid JSON object: {"questions": [...]}. Never reply with prose, apologies, or refusals.
2. Ask ONLY real academic subject-matter exam questions about the concepts, definitions, processes, facts, or formulas in the TEXTBOOK CONTENT below. If the text has minor OCR typos, interpret the intended standard ${material.subject.name} concept cleanly.
3. NEVER ask meta-questions about page numbers, excerpt numbers, or which page a word appears on.
4. Write questions and answers in ${targetMedium}. Use KaTeX ($...$) for math/science formulas where appropriate.
5. For MCQ: include "options": [{"label":"A","text":"...","isCorrect":false}, ...] with 4 meaningful, plausible options and exactly one "isCorrect": true, plus "answerKey": "A" (the winning label).
6. For TRUE_FALSE: "answerKey" must be "True" or "False".
7. For SHORT_ANSWER / LONG_ANSWER: provide a clear, complete "answerKey" and concise "explanation" of the concept.

TEXTBOOK CONTENT:
${contextBlocks}`;

  let content: string;
  try {
    const { defaultTimeoutMs } = getActiveAiConfig();
    content = await aiChat({
      system: RAG_SYSTEM_PROMPT,
      user: userPrompt,
      timeoutMs: Math.max(defaultTimeoutMs, body.quantity * 30_000),
      maxTokens: Math.min(8000, Math.max(4096, body.quantity * 1000)),
      jsonMode: false,
    });
  } catch (err) {
    const message =
      err instanceof AiError || err instanceof Error ? err.message : "AI generation failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }

  let rawItems: unknown[];
  try {
    rawItems = parseJsonArray(content);
  } catch (err) {
    console.error("[generate-from-material] JSON parse error:", err, "Raw content:", content.slice(0, 500));
    return NextResponse.json(
      {
        ok: false,
        error:
          "AI could not generate valid JSON from the selected textbook excerpts. Check Inspect Chunks to verify the textbook text is readable, or try a different page range / topic.",
      },
      { status: 502 }
    );
  }

  const questions = rawItems
    .map((raw, i) => {
      try {
        return normalizeQuestion(raw, i, body.questionType);
      } catch {
        return null;
      }
    })
    .filter((q): q is NonNullable<typeof q> => q !== null)
    .slice(0, body.quantity);

  if (questions.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Generated questions could not be normalized. Please try again." },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    material: {
      id: material.id,
      title: material.title,
      classLevelId: material.classLevelId,
      subjectId: material.subjectId,
      chapterId: material.chapterId,
      medium: targetMedium,
      questionType: body.questionType,
    },
    retrievedChunks: chunks.map((c) => ({
      id: c.id,
      chunkIndex: c.chunkIndex,
      pageNumber: c.pageNumber,
      heading: c.heading,
      preview: c.content.slice(0, 220) + (c.content.length > 220 ? "…" : ""),
    })),
    questions,
  });
}
