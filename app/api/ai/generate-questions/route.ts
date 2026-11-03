import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { resolveAdminScope } from "@/app/(dashboard)/dashboard/admin/scope";
import { aiChat, AiError, getActiveAiConfig } from "@/lib/ai/provider";
import {
  parseJsonArray,
  normalizeQuestion,
  SYSTEM_PROMPT,
  buildUserPrompt,
} from "@/lib/ai/question-normalizer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ------------------------------------------------------------------
//  Input contract
// ------------------------------------------------------------------

const generateBodySchema = z.object({
  schoolId: z.string().optional().nullable(),
  classLevelId: z.string().min(1, "Standard is required."),
  subjectId: z.string().min(1, "Subject is required."),
  chapterId: z.string().min(1, "Chapter is required."),
  topicId: z.string().optional().nullable(),
  medium: z.enum(["ENGLISH", "GUJARATI"]),
  questionType: z.enum(["MCQ", "SHORT_ANSWER", "LONG_ANSWER", "TRUE_FALSE"]),
  quantity: z.coerce.number().int().min(1, "At least 1 question is required.").max(20).default(5),
  previousYear: z.boolean().default(false),
  examYear: z.string().trim().max(20).optional().nullable(),
});

type GenerateInput = z.infer<typeof generateBodySchema>;

// ------------------------------------------------------------------
//  POST /api/ai/generate-questions
// ------------------------------------------------------------------

export async function POST(req: Request) {
  let body: GenerateInput;
  try {
    body = generateBodySchema.parse(await req.json());
  } catch (err) {
    const message =
      err instanceof z.ZodError ? err.issues[0]?.message ?? "Invalid request payload." : "Invalid request payload.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }

  let schoolId: string;
  try {
    const scope = await resolveAdminScope(body.schoolId);
    schoolId = scope.schoolId;
  } catch {
    return NextResponse.json({ ok: false, error: "Unauthorized: school admin access required." }, { status: 401 });
  }

  const taxonomy = await prisma.classLevel.findFirst({
    where: { id: body.classLevelId, schoolId },
    select: {
      id: true,
      name: true,
      subjects: {
        where: { id: body.subjectId },
        select: {
          id: true,
          name: true,
          chapters: {
            where: { id: body.chapterId },
            select: {
              id: true,
              name: true,
              topics: body.topicId ? { where: { id: body.topicId }, select: { id: true, name: true } } : true,
            },
          },
        },
      },
    },
  });

  const subject = taxonomy?.subjects.find((s) => s.id === body.subjectId);
  const chapter = subject?.chapters.find((c) => c.id === body.chapterId);
  if (!taxonomy || !subject || !chapter) {
    return NextResponse.json(
      { ok: false, error: "Selected standard / subject / chapter is not part of this school." },
      { status: 404 }
    );
  }

  const topic = body.topicId ? chapter.topics.find((t) => t.id === body.topicId) ?? null : null;

  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    select: { board: true, name: true, academicYear: true },
  });

  const boardLabel = school?.board === "GSEB" ? "GSEB" : "CBSE";

  let content: string;
  try {
    const { defaultTimeoutMs, provider } = getActiveAiConfig();
    const dynamicTimeoutMs =
      provider === "ollama"
        ? Math.max(defaultTimeoutMs, body.quantity * 300_000)
        : Math.max(defaultTimeoutMs, body.quantity * 60_000);
    const maxTokens =
      provider === "ollama"
        ? Math.min(8000, Math.max(3500, body.quantity * 1200))
        : Math.min(8000, Math.max(1500, body.quantity * 800));
    content = await aiChat({
      system: SYSTEM_PROMPT,
      user: buildUserPrompt(
        body,
        {
          board: boardLabel,
          className: taxonomy.name,
          subjectName: subject.name,
          chapterName: chapter.name,
          topicName: topic?.name ?? null,
        }
      ),
      timeoutMs: dynamicTimeoutMs,
      maxTokens,
      jsonMode: true,
    });
  } catch (err) {
    const message = err instanceof AiError || err instanceof Error ? err.message : "AI generation failed unexpectedly.";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }

  let rawItems: unknown[];
  try {
    rawItems = parseJsonArray(content);
  } catch (err) {
    console.error("[generate-questions] JSON parse error:", err, "Raw content:", content);
    return NextResponse.json(
      { ok: false, error: "AI response could not be parsed as JSON. Please try again." },
      { status: 502 }
    );
  }

  const indexOfTopic = body.topicId && topic ? ` / ${topic.name}` : "";
  const yearNote = body.previousYear && body.examYear ? `·${body.examYear}` : "";
  const sourceContext = `AI·${boardLabel}·Std ${taxonomy.name}·${subject.name}·${chapter.name}${indexOfTopic}${yearNote}`;

  try {
    const questions = rawItems
      .map((raw, i) => {
        try {
          return normalizeQuestion(raw, i, body.questionType);
        } catch (err) {
          console.warn(`[generate-questions] Question at index ${i} failed normalization:`, err, raw);
          return null;
        }
      })
      .filter((q): q is NonNullable<typeof q> => q !== null)
      .slice(0, body.quantity);

    if (questions.length === 0) {
      console.error(
        "[generate-questions] No questions could be normalized. Raw items:",
        JSON.stringify(rawItems, null, 2)
      );
      return NextResponse.json(
        { ok: false, error: "Generated questions were invalid. Please try again." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      context: {
        classLevelId: taxonomy.id,
        subjectId: subject.id,
        chapterId: chapter.id,
        topicId: topic?.id ?? null,
        medium: body.medium,
        questionType: body.questionType,
        previousYear: body.previousYear,
        examYear: body.examYear ?? null,
        sourceContext,
        school: { id: schoolId, name: school?.name, board: boardLabel, academicYear: school?.academicYear },
      },
      questions,
    });
  } catch (err) {
    console.error("[generate-questions] Normalization error:", err);
    return NextResponse.json(
      { ok: false, error: "Generated questions were invalid. Please try again." },
      { status: 502 }
    );
  }
}
