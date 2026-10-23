"use server";

// ============================================================
//  Paper Server Actions — CRUD + Blueprint Auto-Generation
//  All queries are tenant-scoped via requireSession().
// ============================================================

import { revalidatePath } from "next/cache";
import { Prisma, type DifficultyLevel } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { normalizeStoredHeaderConfig, buildVidyadhishHeaderConfig, type HeaderConfig } from "@/lib/paper-header";
import { teacherSubjectIds } from "@/lib/question-scope";
import {
  normalizePageConfig,
  type CustomExamConfig,
  type PageConfig,
  type PaperWizardState,
  type VidyadhishTableHeaderState,
} from "@/lib/paper-page";
import { normalizeSetCount } from "@/lib/paper-sets";
import { parseMcqOptions } from "@/lib/question-options";
import {
  createManualPaperSchema,
  createBlueprintPaperSchema,
  updatePaperSchema,
  type ActionState,
} from "@/lib/validations";
import type { PaginatedResponse } from "@/types";

const PAPER_PATHS = ["/dashboard/papers", "/dashboard"];

function revalidatePapers() {
  for (const p of PAPER_PATHS) revalidatePath(p);
}

// ------------------------------------------------------------
//  Language question counts
// ------------------------------------------------------------

export type LanguageQuestionCountsDTO = {
  englishCount: number;
  gujaratiCount: number;
  totalForSelected: number;
};

export async function getLanguageQuestionCounts(
  languages: string[],
  customExamConfig?: CustomExamConfig
): Promise<LanguageQuestionCountsDTO> {
  const session = await requireSession();

  let teacherSubjectFilter: Prisma.QuestionWhereInput = {};
  if (session.role === "TEACHER") {
    const mySubjects = await teacherSubjectIds(session.id);
    teacherSubjectFilter = { subjectId: { in: mySubjects } };
  }

  // If custom exam with specific subjects is selected, narrow the count to those subjects
  let customSubjectFilter: Prisma.QuestionWhereInput = {};
  if (customExamConfig?.subjectIds && customExamConfig.subjectIds.length > 0) {
    customSubjectFilter = { subjectId: { in: customExamConfig.subjectIds } };
  }

  const baseWhere: Prisma.QuestionWhereInput = {
    schoolId: session.schoolId,
    status: "APPROVED",
    isActive: true,
    ...teacherSubjectFilter,
    ...customSubjectFilter,
  };

  const [englishCount, gujaratiCount, bilingualCount] = await Promise.all([
    prisma.question.count({
      where: { ...baseWhere, medium: "ENGLISH" },
    }),
    prisma.question.count({
      where: { ...baseWhere, medium: "GUJARATI" },
    }),
    prisma.question.count({
      where: {
        ...baseWhere,
        translationGroupId: { not: null },
      },
    }),
  ]);

  let totalForSelected = 0;
  const hasEnglish = languages.includes("ENGLISH");
  const hasGujarati = languages.includes("GUJARATI");

  if (hasEnglish && hasGujarati) {
    totalForSelected = bilingualCount;
  } else if (hasEnglish) {
    totalForSelected = englishCount;
  } else if (hasGujarati) {
    totalForSelected = gujaratiCount;
  }

  return {
    englishCount,
    gujaratiCount,
    totalForSelected,
  };
}

// ------------------------------------------------------------
//  Custom Exam: Available Classes & Subjects for Tenant
// ------------------------------------------------------------

export type SchoolSubjectItemDTO = {
  id: string;
  name: string;
  code: string | null;
  medium: string;
  chaptersCount: number;
  questionsCount: number;
};

export type SchoolClassAndSubjectsDTO = {
  id: string; // classLevelId
  name: string; // classLevelName
  order: number;
  subjects: SchoolSubjectItemDTO[];
};

export async function getSchoolClassesAndSubjects(): Promise<SchoolClassAndSubjectsDTO[]> {
  const session = await requireSession();

  let teacherSubjectFilter: Prisma.SubjectWhereInput = {};
  if (session.role === "TEACHER") {
    const mySubjects = await teacherSubjectIds(session.id);
    teacherSubjectFilter = { id: { in: mySubjects } };
  }

  const classLevels = await prisma.classLevel.findMany({
    where: { schoolId: session.schoolId },
    orderBy: { order: "asc" },
    include: {
      subjects: {
        where: {
          ...teacherSubjectFilter,
        },
        orderBy: { name: "asc" },
        include: {
          _count: {
            select: {
              chapters: true,
              questions: { where: { status: "APPROVED", isActive: true } },
            },
          },
        },
      },
    },
  });

  return classLevels
    .filter((cl) => cl.subjects.length > 0)
    .map((cl) => ({
      id: cl.id,
      name: cl.name,
      order: cl.order,
      subjects: cl.subjects.map((s) => ({
        id: s.id,
        name: s.name,
        code: s.code,
        medium: s.medium,
        chaptersCount: s._count.chapters,
        questionsCount: s._count.questions,
      })),
    }));
}

// ------------------------------------------------------------
//  Step 4: Subject, Chapter, Topic & Questions for Manual Mode
// ------------------------------------------------------------

export type SubjectChapterTopicDTO = {
  id: string;
  name: string;
  order: number;
  questionCount: number;
};

export type SubjectChapterDTO = {
  id: string;
  name: string;
  order: number;
  questionCount: number;
  topics: SubjectChapterTopicDTO[];
};

export type SubjectStandardDTO = {
  classLevelId: string;
  classLevelName: string;
  subjectId: string;
  subjectName: string;
  chapters: SubjectChapterDTO[];
};

export type ExamSubjectTaxonomyDTO = {
  code: string;
  title: string;
  englishName: string;
  marksPerQuestion: number;
  standards: SubjectStandardDTO[];
};

export type QuestionCardDTO = {
  id: string;
  code: string;
  questionText: string;
  questionType: string;
  difficulty: string;
  marks: number;
  options: unknown;
  answerKey: string | null;
  explanation: string | null;
  chapterId: string | null;
  topicId: string | null;
  chapterName: string | null;
  topicName: string | null;
};

export async function getExamSubjectTaxonomy(params: {
  examId?: string;
  languages: string[];
  customExamConfig?: CustomExamConfig;
}): Promise<ExamSubjectTaxonomyDTO[]> {
  const session = await requireSession();
  const examId = params.examId ?? "jee-main";
  const isGujarati = params.languages.includes("GUJARATI");
  const preferredMedium: "GUJARATI" | "ENGLISH" = isGujarati ? "GUJARATI" : "ENGLISH";

  let teacherSubjectFilter: Prisma.SubjectWhereInput = {};
  if (session.role === "TEACHER") {
    const mySubjects = await teacherSubjectIds(session.id);
    teacherSubjectFilter = { id: { in: mySubjects } };
  }

  // -------------------------------------------------------------------------
  // Custom Exam Pattern: Dynamic subjects and classes configured by teacher
  // -------------------------------------------------------------------------
  if (examId === "custom") {
    const customConfig = params.customExamConfig;
    const marksPerQ =
      customConfig?.marksPerQuestion && customConfig.marksPerQuestion > 0
        ? customConfig.marksPerQuestion
        : 1;

    let subjectFilter: Prisma.SubjectWhereInput = {
      schoolId: session.schoolId,
      ...teacherSubjectFilter,
    };

    if (customConfig?.subjectIds && customConfig.subjectIds.length > 0) {
      subjectFilter = {
        ...subjectFilter,
        id: { in: customConfig.subjectIds },
      };
    }

    if (customConfig?.classLevelId) {
      subjectFilter = {
        ...subjectFilter,
        classLevelId: customConfig.classLevelId,
      };
    }

    const matchingSubjects = await prisma.subject.findMany({
      where: subjectFilter,
      include: {
        classLevel: true,
        chapters: {
          orderBy: { order: "asc" },
          include: {
            _count: { select: { questions: { where: { status: "APPROVED", isActive: true } } } },
            topics: {
              orderBy: { order: "asc" },
              include: {
                _count: { select: { questions: { where: { status: "APPROVED", isActive: true } } } },
              },
            },
          },
        },
      },
      orderBy: [{ classLevel: { order: "asc" } }, { name: "asc" }],
    });

    const groupsMap = new Map<
      string,
      {
        code: string;
        title: string;
        englishName: string;
        marksPerQuestion: number;
        standards: SubjectStandardDTO[];
      }
    >();

    for (const subj of matchingSubjects) {
      const codeKey = (subj.code || subj.name.toUpperCase().replace(/\s+/g, "_")).toUpperCase();
      if (!groupsMap.has(codeKey)) {
        groupsMap.set(codeKey, {
          code: codeKey,
          title: subj.name,
          englishName: subj.name,
          marksPerQuestion: marksPerQ,
          standards: [],
        });
      }

      const grp = groupsMap.get(codeKey)!;
      const clId = subj.classLevelId;
      const clName = subj.classLevel?.name || "Class";

      let std = grp.standards.find((s) => s.classLevelId === clId);
      if (!std) {
        std = {
          classLevelId: clId,
          classLevelName: clName,
          subjectId: subj.id,
          subjectName: subj.name,
          chapters: [],
        };
        grp.standards.push(std);
      }

      for (const ch of subj.chapters) {
        if (!std.chapters.some((c) => c.name.toLowerCase() === ch.name.toLowerCase())) {
          std.chapters.push({
            id: ch.id,
            name: ch.name,
            order: ch.order,
            questionCount: ch._count.questions,
            topics: ch.topics.map((t) => ({
              id: t.id,
              name: t.name,
              order: t.order,
              questionCount: t._count.questions,
            })),
          });
        }
      }
    }

    return Array.from(groupsMap.values()).map((g) => ({
      ...g,
      standards: g.standards.filter((s) => s.chapters.length > 0),
    }));
  }

  // -------------------------------------------------------------------------
  // Pre-defined Competitive Entrance Exams (JEE, NEET, GUJCET)
  // -------------------------------------------------------------------------
  let subjectDefs: { code: string; englishName: string; gujaratiName: string; marks: number }[] = [];

  if (examId === "neet") {
    subjectDefs = [
      { code: "PHYSICS", englishName: "Physics", gujaratiName: "ભૌતિક વિજ્ઞાન", marks: 4 },
      { code: "CHEMISTRY", englishName: "Chemistry", gujaratiName: "રસાયણ વિજ્ઞાન", marks: 4 },
      { code: "BIOLOGY", englishName: "Biology", gujaratiName: "જીવવિજ્ઞાન", marks: 4 },
    ];
  } else if (examId === "gujcet") {
    subjectDefs = [
      { code: "PHYSICS", englishName: "Physics", gujaratiName: "ભૌતિક વિજ્ઞાન", marks: 1 },
      { code: "CHEMISTRY", englishName: "Chemistry", gujaratiName: "રસાયણ વિજ્ઞાન", marks: 1 },
      { code: "MATHEMATICS", englishName: "Mathematics", gujaratiName: "ગણિત", marks: 1 },
    ];
  } else {
    // Default to JEE-Mains / JEE-Advanced (Physics, Chemistry, Mathematics with 4 marks each)
    subjectDefs = [
      { code: "PHYSICS", englishName: "Physics", gujaratiName: "ભૌતિક વિજ્ઞાન", marks: 4 },
      { code: "CHEMISTRY", englishName: "Chemistry", gujaratiName: "રસાયણ વિજ્ઞાન", marks: 4 },
      { code: "MATHEMATICS", englishName: "Mathematics", gujaratiName: "ગણિત", marks: 4 },
    ];
  }

  const subjectCodes = subjectDefs.map((s) => s.code);

  // Fetch ClassLevels (Std 11, Std 12 preferred) with matching subjects
  const classLevels = await prisma.classLevel.findMany({
    where: { schoolId: session.schoolId },
    orderBy: { order: "asc" },
    include: {
      subjects: {
        where: {
          code: { in: subjectCodes },
          medium: preferredMedium,
          ...teacherSubjectFilter,
        },
        include: {
          chapters: {
            orderBy: { order: "asc" },
            include: {
              _count: { select: { questions: { where: { status: "APPROVED", isActive: true } } } },
              topics: {
                orderBy: { order: "asc" },
                include: {
                  _count: { select: { questions: { where: { status: "APPROVED", isActive: true } } } },
                },
              },
            },
          },
        },
      },
    },
  });

  return subjectDefs.map((def) => {
    const title = isGujarati
      ? `${def.gujaratiName} (${def.englishName})`
      : def.englishName;

    const standards: SubjectStandardDTO[] = [];

    for (const cl of classLevels) {
      const matchSubject = cl.subjects.find((s) => s.code === def.code);
      if (matchSubject && matchSubject.chapters.length > 0) {
        standards.push({
          classLevelId: cl.id,
          classLevelName: cl.name,
          subjectId: matchSubject.id,
          subjectName: matchSubject.name,
          chapters: matchSubject.chapters.map((ch) => ({
            id: ch.id,
            name: ch.name,
            order: ch.order,
            questionCount: ch._count.questions,
            topics: ch.topics.map((t) => ({
              id: t.id,
              name: t.name,
              order: t.order,
              questionCount: t._count.questions,
            })),
          })),
        });
      }
    }

    return {
      code: def.code,
      title,
      englishName: def.englishName,
      marksPerQuestion: def.marks,
      standards,
    };
  });
}

export async function getChapterQuestionsAction(params: {
  chapterId: string;
  topicId?: string;
  medium?: string;
}): Promise<QuestionCardDTO[]> {
  const session = await requireSession();

  let teacherSubjectFilter: Prisma.QuestionWhereInput = {};
  if (session.role === "TEACHER") {
    const mySubjects = await teacherSubjectIds(session.id);
    teacherSubjectFilter = { subjectId: { in: mySubjects } };
  }

  const rows = await prisma.question.findMany({
    where: {
      schoolId: session.schoolId,
      chapterId: params.chapterId,
      status: "APPROVED",
      isActive: true,
      ...(params.topicId ? { topicId: params.topicId } : {}),
      ...(params.medium ? { medium: params.medium as any } : {}),
      ...teacherSubjectFilter,
    },
    select: {
      id: true,
      code: true,
      questionText: true,
      questionType: true,
      difficulty: true,
      marks: true,
      options: true,
      answerKey: true,
      explanation: true,
      chapterId: true,
      topicId: true,
      chapter: { select: { name: true } },
      topic: { select: { name: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    questionText: r.questionText,
    questionType: r.questionType,
    difficulty: r.difficulty,
    marks: r.marks,
    options: r.options,
    answerKey: r.answerKey,
    explanation: r.explanation,
    chapterId: r.chapterId,
    topicId: r.topicId,
    chapterName: r.chapter?.name ?? null,
    topicName: r.topic?.name ?? null,
  }));
}

// ------------------------------------------------------------
//  Heading templates (shared helpers)
// ------------------------------------------------------------

export type HeaderTemplateDTO = {
  id: string;
  name: string;
  kind: "CUSTOM" | "EXAM";
  config: HeaderConfig;
  updatedAt: string;
};

const templateSelect = {
  id: true,
  name: true,
  kind: true,
  config: true,
  updatedAt: true,
} as const;

/**
 * Validates that a picked heading template belongs to this school.
 * An empty id means "use the school default header" (null).
 */
async function resolveHeaderTemplateId(
  schoolId: string,
  raw: string | undefined
): Promise<{ id: string | null; error?: string }> {
  const id = String(raw ?? "").trim();
  if (!id) return { id: null };
  const row = await prisma.headerTemplate.findFirst({
    where: { id, schoolId },
    select: { id: true },
  });
  if (!row) {
    return { id: null, error: "Heading template not found. Please pick another template." };
  }
  return { id: row.id };
}

// ============================================================
//  Heading template library (named, reusable paper headers)
// ============================================================

export async function listHeaderTemplates(): Promise<HeaderTemplateDTO[]> {
  const { schoolId } = await requireSession();
  const rows = await prisma.headerTemplate.findMany({
    where: { schoolId },
    orderBy: [{ kind: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      kind: true,
      config: true,
      updatedAt: true,
    },
  });

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    config: normalizeStoredHeaderConfig(r.config),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function saveHeaderTemplate(
  input: { id?: string; name: string; kind?: "CUSTOM" | "EXAM"; config: HeaderConfig }
): Promise<HeaderTemplateDTO | { error: string }> {
  const { schoolId } = await requireSession();
  const name = String(input.name ?? "").trim();
  if (!name) return { error: "Template name is required." };
  if (name.length > 80) return { error: "Template name must be 80 characters or fewer." };

  const config = normalizeStoredHeaderConfig(input.config);
  const kind: "CUSTOM" | "EXAM" = input.kind === "EXAM" ? "EXAM" : "CUSTOM";

  try {
    // Keep one row per name: re-saving under the same name overwrites it,
    // and an explicit id only ever addresses this school's own row.
    const scoped = input.id
      ? await prisma.headerTemplate.findFirst({
          where: { id: input.id, schoolId },
          select: { id: true },
        })
      : null;
    const byName = await prisma.headerTemplate.findFirst({
      where: { schoolId, name },
      select: { id: true },
    });
    const targetId = scoped?.id ?? byName?.id ?? null;
    if (input.id && !scoped) {
      return { error: "Template not found." };
    }

    const data = {
      name,
      kind,
      config: config as unknown as Prisma.InputJsonValue,
    };
    const row = targetId
      ? await prisma.headerTemplate.update({
          where: { id: targetId },
          data,
          select: templateSelect,
        })
      : await prisma.headerTemplate.create({
          data: { ...data, schoolId },
          select: templateSelect,
        });

    revalidatePapers();
    return {
      id: row.id,
      name: row.name,
      kind: row.kind,
      config: normalizeStoredHeaderConfig(row.config),
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch {
    return { error: "Could not save the template. Please try again." };
  }
}

export async function deleteHeaderTemplate(id: string): Promise<ActionState> {
  const { schoolId } = await requireSession();
  try {
    // Papers keep printing: the FK is ON DELETE SET NULL, so they fall back
    // to the school default header.
    await prisma.headerTemplate.deleteMany({ where: { id, schoolId } });
    revalidatePapers();
    return { success: true, message: "Template deleted." };
  } catch {
    return { success: false, error: "Could not delete the template." };
  }
}

// ============================================================
//  Types
// ============================================================

export type PaperListDTO = {
  id: string;
  title: string;
  totalMarks: number;
  passingMarks: number | null;
  duration: number | null;
  setCount: number;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  generationMode: "MANUAL" | "BLUEPRINT";
  createdAt: string;
  subject: { id: string; name: string } | null;
  createdBy: { id: string; name: string | null; email: string } | null;
  _count: { sections: number; totalQuestions: number };
};

export type PaperSchoolProfile = {
  name: string;
  logoUrl: string | null;
  address: string | null;
  phone: string | null;
  board: string | null;
  academicYear: string | null;
  /** The school's reusable header design (canvas or rows) — reset target. */
  headerConfig: HeaderConfig | null;
};

export type PaperDetailDTO = {
  id: string;
  title: string;
  description: string | null;
  totalMarks: number;
  passingMarks: number | null;
  duration: number | null;
  instructions: string | null;
  /** How many sets (A/B/C …) this paper exports as. */
  setCount: number;
  /** Selected heading template (null = school default header). */
  headerTemplateId: string | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  generationMode: "MANUAL" | "BLUEPRINT";
  schoolHeader: string | null;
  pageConfig: PageConfig | null;
  watermarkText: string | null;
  pdfUrl: string | null;
  answerKeyPdfUrl: string | null;
  createdAt: string;
  updatedAt: string;
  subject: { id: string; name: string; classLevel: { name: string } | null } | null;
  createdBy: { id: string; name: string | null; email: string } | null;
  school: PaperSchoolProfile | null;
  sections: {
    id: string;
    title: string;
    instructions: string | null;
    order: number;
    totalMarks: number;
    negativeMarks: number | null;
    questions: {
      id: string;
      order: number;
      marksOverride: number | null;
      question: {
        id: string;
        questionText: string;
        questionType: string;
        difficulty: string;
        marks: number;
        options: unknown;
        answerKey: string | null;
        explanation: string | null;
        subject: { id: string; name: string };
        chapter: { id: string; name: string } | null;
      };
    }[];
  }[];
};

// ============================================================
//  Create Paper — Manual Mode
// ============================================================

export async function createManualPaper(
  _prev: ActionState | null,
  formData: FormData
): Promise<ActionState> {
  const session = await requireSession();

  let rawJson: any;
  try {
    rawJson = JSON.parse(String(formData.get("payload") ?? "{}"));
  } catch {
    return { success: false, error: "Invalid form payload." };
  }

  // Sanitize sections: filter out any empty preset sections (0 questions selected)
  if (Array.isArray(rawJson?.sections)) {
    rawJson.sections = rawJson.sections.filter(
      (s: any) => Array.isArray(s?.questionIds) && s.questionIds.length > 0
    );
  }

  const parsed = createManualPaperSchema.safeParse(rawJson);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.join(".") || "form";
    return { success: false, error: `${path}: ${issue?.message ?? "Invalid data"}` };
  }

  const data = parsed.data;

  // Validate that all question IDs belong to the tenant (unique set — a
  // question selected in two sections must not be flagged as missing)
  const allQuestionIds = data.sections.flatMap((s) => s.questionIds);
  const uniqueQuestionIds = [...new Set(allQuestionIds)];
  const validQuestions = await prisma.question.findMany({
    where: { id: { in: uniqueQuestionIds }, schoolId: session.schoolId },
    select: { id: true, marks: true, status: true, subjectId: true },
  });

  if (validQuestions.length !== uniqueQuestionIds.length) {
    const foundIds = new Set(validQuestions.map((q) => q.id));
    const missing = uniqueQuestionIds.filter((id) => !foundIds.has(id));
    return {
      success: false,
      error: `${missing.length} question(s) not found in your school. Please refresh and try again.`,
    };
  }

  // The question picker already hides PENDING rows, but that filter lives
  // only in the UI — re-check here so a hand-crafted request (or a stale
  // tab holding ids from before an import) cannot push unreviewed
  // questions into an exam. Counted separately from "not found" so the
  // teacher is told the real reason.
  const awaitingReview = validQuestions.filter((q) => q.status !== "APPROVED").length;
  if (awaitingReview > 0) {
    return {
      success: false,
      error: `${awaitingReview} question(s) are still awaiting review and cannot be used in a paper yet. Remove them and try again.`,
    };
  }

  // Teachers may only create papers in subjects assigned to them.
  if (session.role === "TEACHER") {
    const mySubjects = await teacherSubjectIds(session.id);
    if (data.subjectId && !mySubjects.includes(data.subjectId)) {
      return { success: false, error: "You can only create papers in your assigned subjects." };
    }
    const disallowedQuestions = validQuestions.filter((q) => !mySubjects.includes(q.subjectId));
    if (disallowedQuestions.length > 0) {
      return {
        success: false,
        error: "You can only select questions from your assigned subjects.",
      };
    }
  }

  // Build question marks lookup
  const questionMarksMap = new Map(validQuestions.map((q) => [q.id, q.marks]));

  // Heading template must belong to this school.
  const template = await resolveHeaderTemplateId(session.schoolId, data.headerTemplateId);
  if (template.error) return { success: false, error: template.error };

  try {
    const paper = await prisma.$transaction(
      async (tx) => {
        const createdPaper = await tx.paper.create({
          data: {
            title: data.title,
            description: data.description || null,
            totalMarks: data.totalMarks,
            passingMarks: data.passingMarks ? Number(data.passingMarks) : null,
            duration: data.duration || null,
            instructions: data.instructions || null,
            schoolHeader: data.schoolHeader || null,
            pageConfig: data.pageConfig
              ? (data.pageConfig as unknown as Prisma.InputJsonValue)
              : Prisma.JsonNull,
            watermarkText: data.watermarkText || null,
            generationMode: "MANUAL",
            schoolId: session.schoolId,
            subjectId: data.subjectId || null,
            createdById: session.id,
            setCount: normalizeSetCount(data.setCount),
            headerTemplateId: template.id,
          },
        });

        // Create sections with questions
        for (let sectionIdx = 0; sectionIdx < data.sections.length; sectionIdx++) {
          const sectionData = data.sections[sectionIdx];
          const section = await tx.paperSection.create({
            data: {
              title: sectionData.title,
              instructions: sectionData.instructions || null,
              order: sectionIdx,
              totalMarks: 0,
              negativeMarks: sectionData.negativeMarks || null,
              paperId: createdPaper.id,
            },
          });

          let sectionMarks = 0;
          for (let qIdx = 0; qIdx < sectionData.questionIds.length; qIdx++) {
            const qId = sectionData.questionIds[qIdx];
            const marks = questionMarksMap.get(qId) || 1;
            await tx.paperSectionQuestion.create({
              data: {
                order: qIdx,
                sectionId: section.id,
                questionId: qId,
              },
            });
            sectionMarks += marks;
          }

          await tx.paperSection.update({
            where: { id: section.id },
            data: { totalMarks: sectionMarks },
          });
        }

        return createdPaper;
      },
      { maxWait: 15000, timeout: 120000 }
    );

    revalidatePapers();
    return { success: true, id: paper.id, message: "Paper created successfully." };
  } catch (err) {
    console.error("createManualPaper error:", err);
    return { success: false, error: "Could not create paper. Please try again." };
  }
}

// ============================================================
//  Create Paper — Blueprint / Auto-Generation Mode
// ============================================================

export async function createBlueprintPaper(
  _prev: ActionState | null,
  formData: FormData
): Promise<ActionState> {
  const session = await requireSession();

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(String(formData.get("payload") ?? "{}"));
  } catch {
    return { success: false, error: "Invalid form payload." };
  }

  const parsed = createBlueprintPaperSchema.safeParse(rawJson);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.join(".") || "form";
    return { success: false, error: `${path}: ${issue?.message ?? "Invalid data"}` };
  }

  const data = parsed.data;

  // Verify subject belongs to tenant
  const subject = await prisma.subject.findFirst({
    where: { id: data.subjectId, schoolId: session.schoolId },
  });
  if (!subject) {
    return { success: false, error: "Subject not found in your school." };
  }

  // Teachers may only generate papers in subjects assigned to them.
  if (session.role === "TEACHER") {
    const mySubjects = await teacherSubjectIds(session.id);
    if (!mySubjects.includes(data.subjectId)) {
      return { success: false, error: "You can only generate papers in your assigned subjects." };
    }
  }

  // Heading template must belong to this school.
  const template = await resolveHeaderTemplateId(session.schoolId, data.headerTemplateId);
  if (template.error) return { success: false, error: template.error };

  try {
    const paper = await prisma.$transaction(
      async (tx) => {
        const createdPaper = await tx.paper.create({
          data: {
            title: data.title,
            description: data.description || null,
            totalMarks: data.totalMarks,
            passingMarks: data.passingMarks ? Number(data.passingMarks) : null,
            duration: data.duration || null,
            instructions: data.instructions || null,
            schoolHeader: data.schoolHeader || null,
            pageConfig: data.pageConfig
              ? (data.pageConfig as unknown as Prisma.InputJsonValue)
              : Prisma.JsonNull,
            watermarkText: data.watermarkText || null,
            generationMode: "BLUEPRINT",
            schoolId: session.schoolId,
            subjectId: data.subjectId,
            createdById: session.id,
            setCount: normalizeSetCount(data.setCount),
            headerTemplateId: template.id,
          },
        });

        const usedQuestionIds = new Set<string>();

        for (let ruleIdx = 0; ruleIdx < data.rules.length; ruleIdx++) {
          const rule = data.rules[ruleIdx];
          const { chapterId, questionType, count, marksEach, difficultyDistribution } = rule;

          // Build difficulty pool split
          const difficultySplits = buildDifficultySplit(count, difficultyDistribution);

          const selectedQuestions: { id: string }[] = [];

          for (const [difficulty, pickCount] of difficultySplits) {
            if (pickCount <= 0) continue;

            const candidates = await tx.question.findMany({
              where: {
                schoolId: session.schoolId,
                subjectId: data.subjectId,
                medium: subject.medium,
                chapterId,
                questionType,
                difficulty: difficulty as DifficultyLevel,
                id: { notIn: Array.from(usedQuestionIds) },
              },
              select: { id: true },
              orderBy: { createdAt: "desc" },
            });

            // Randomly pick from candidates using Fisher-Yates shuffle
            const shuffled = shuffleArray(candidates);
            const picked = shuffled.slice(0, pickCount);

            for (const q of picked) {
              usedQuestionIds.add(q.id);
              selectedQuestions.push(q);
            }
          }

          // If we couldn't pick enough, relax difficulty constraint and fill
          if (selectedQuestions.length < count) {
            const remaining = count - selectedQuestions.length;
            const filler = await tx.question.findMany({
              where: {
                schoolId: session.schoolId,
                subjectId: data.subjectId,
                medium: subject.medium,
                chapterId,
                questionType,
                id: { notIn: Array.from(usedQuestionIds) },
              },
              select: { id: true },
              orderBy: { createdAt: "desc" },
            });

            const picked = shuffleArray(filler).slice(0, remaining);
            for (const q of picked) {
              usedQuestionIds.add(q.id);
              selectedQuestions.push(q);
            }
          }

          // Create section for this rule
          const section = await tx.paperSection.create({
            data: {
              title: `${chapterNameFallback(rule)} — ${formatQuestionType(questionType)}`,
              // No auto instructions — the per-section marks already show
              // beside the title in every view/export.
              instructions: null,
              order: ruleIdx,
              totalMarks: count * marksEach,
              negativeMarks: rule.negativeMarks || null,
              paperId: createdPaper.id,
            },
          });

          for (let qIdx = 0; qIdx < selectedQuestions.length; qIdx++) {
            await tx.paperSectionQuestion.create({
              data: {
                order: qIdx,
                marksOverride: marksEach,
                sectionId: section.id,
                questionId: selectedQuestions[qIdx].id,
              },
            });
          }
        }

        return createdPaper;
      },
      { maxWait: 15000, timeout: 120000 }
    );

    revalidatePapers();
    return { success: true, id: paper.id, message: "Paper auto-generated successfully." };
  } catch (err) {
    console.error("createBlueprintPaper error:", err);
    return { success: false, error: "Could not generate paper. Please try again." };
  }
}

// ============================================================
//  Update Paper (metadata / customization)
// ============================================================

export async function updatePaper(
  id: string,
  _prev: ActionState | null,
  formData: FormData
): Promise<ActionState> {
  const session = await requireSession();

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(String(formData.get("payload") ?? "{}"));
  } catch {
    return { success: false, error: "Invalid form payload." };
  }

  const parsed = updatePaperSchema.safeParse(rawJson);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.join(".") || "form";
    return { success: false, error: `${path}: ${issue?.message ?? "Invalid data"}` };
  }

  const existing = await prisma.paper.findFirst({
    where: { id, schoolId: session.schoolId },
    select: { id: true, headerTemplateId: true, subjectId: true },
  });
  if (!existing) return { success: false, error: "Paper not found." };

  if (session.role === "TEACHER") {
    const mySubjects = await teacherSubjectIds(session.id);
    if (existing.subjectId && !mySubjects.includes(existing.subjectId)) {
      return { success: false, error: "You can only update papers in your assigned subjects." };
    }
  }

  const data = parsed.data;
  const updateData: Prisma.PaperUpdateInput = {};
  if (data.title !== undefined) updateData.title = data.title;
  if (data.description !== undefined) updateData.description = data.description || null;
  if (data.duration !== undefined) updateData.duration = data.duration || null;
  if (data.totalMarks !== undefined) updateData.totalMarks = data.totalMarks;
  if (data.passingMarks !== undefined) updateData.passingMarks = data.passingMarks ? Number(data.passingMarks) : null;
  if (data.instructions !== undefined) updateData.instructions = data.instructions || null;
  if (data.schoolHeader !== undefined) updateData.schoolHeader = data.schoolHeader || null;
  if (data.setCount !== undefined) updateData.setCount = normalizeSetCount(data.setCount);
  if (data.headerTemplateId !== undefined) {
    const template = await resolveHeaderTemplateId(session.schoolId, data.headerTemplateId);
    if (template.error) return { success: false, error: template.error };
    // Only touch the relation when it actually changes: connecting an already
    // connected paper is a no-op, and disconnecting a paper that has no
    // template would issue a pointless UPDATE.
    if (template.id !== existing.headerTemplateId) {
      updateData.headerTemplate = template.id
        ? { connect: { id: template.id } }
        : { disconnect: true };
    }
  }
  if (data.pageConfig !== undefined) {
    updateData.pageConfig = data.pageConfig
      ? (data.pageConfig as unknown as Prisma.InputJsonValue)
      : Prisma.DbNull;
  }
  if (data.watermarkText !== undefined) updateData.watermarkText = data.watermarkText || null;
  if (data.status !== undefined) {
    updateData.status = data.status;
    if (data.status === "PUBLISHED") updateData.publishedAt = new Date();
  }

  try {
    await prisma.paper.updateMany({
      where: { id, schoolId: session.schoolId },
      data: updateData,
    });
    revalidatePapers();
    return { success: true, id, message: "Paper updated." };
  } catch {
    return { success: false, error: "Could not update paper." };
  }
}

// ============================================================
//  Delete Paper
// ============================================================

export async function deletePaper(id: string): Promise<ActionState> {
  const { schoolId } = await requireSession();

  try {
    await prisma.paper.deleteMany({ where: { id, schoolId } });
  } catch {
    return { success: false, error: "Could not delete paper." };
  }

  revalidatePapers();
  return { success: true, message: "Paper deleted." };
}

// ============================================================
//  Publish Paper
// ============================================================

export async function publishPaper(id: string): Promise<ActionState> {
  const { schoolId } = await requireSession();

  const paper = await prisma.paper.findFirst({
    where: { id, schoolId },
    select: { id: true, status: true, sections: { select: { questions: { select: { id: true } } } } },
  });

  if (!paper) return { success: false, error: "Paper not found." };
  if (paper.sections.length === 0) return { success: false, error: "Paper has no sections. Add questions before publishing." };

  const totalQuestions = paper.sections.reduce((sum, s) => sum + s.questions.length, 0);
  if (totalQuestions === 0) return { success: false, error: "Paper has no questions. Add questions before publishing." };

  try {
    await prisma.paper.updateMany({
      where: { id, schoolId },
      data: { status: "PUBLISHED", publishedAt: new Date() },
    });
    revalidatePapers();
    return { success: true, id, message: "Paper published." };
  } catch {
    return { success: false, error: "Could not publish paper." };
  }
}

// ============================================================
//  List Papers (paginated)
// ============================================================

export async function listPapers(
  rawFilters: unknown
): Promise<PaginatedResponse<PaperListDTO>> {
  const { schoolId, role, id } = await requireSession();

  const filters = (rawFilters ?? {}) as {
    search?: string;
    subjectId?: string;
    status?: string;
    page?: number;
    pageSize?: number;
  };

  const page = Number(filters.page) || 1;
  const pageSize = Number(filters.pageSize) || 20;

  // Teachers only see papers of the subjects assigned to them by the school
  // admin — the same scope as the question bank. Everyone else sees the
  // whole school.
  let subjectScope: Prisma.PaperWhereInput = {};
  if (role === "TEACHER") {
    const mySubjects = await teacherSubjectIds(id);
    subjectScope = { subjectId: { in: mySubjects } };
  }

  const where: Prisma.PaperWhereInput = {
    schoolId,
    ...(filters.search ? { title: { contains: filters.search } } : {}),
    ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
    ...(filters.status ? { status: filters.status as "DRAFT" | "PUBLISHED" | "ARCHIVED" } : {}),
    // Spread last so the teacher restriction always wins over any filter.
    ...subjectScope,
  };

  const [total, rows] = await Promise.all([
    prisma.paper.count({ where }),
    prisma.paper.findMany({
      where,
      select: {
        id: true,
        title: true,
        totalMarks: true,
        passingMarks: true,
        duration: true,
        setCount: true,
        status: true,
        generationMode: true,
        createdAt: true,
        subject: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true, email: true } },
        sections: {
          select: {
            questions: { select: { id: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return {
    items: rows.map((r) => ({
      id: r.id,
      title: r.title,
      totalMarks: r.totalMarks,
      passingMarks: r.passingMarks,
      duration: r.duration,
      setCount: r.setCount,
      status: r.status,
      generationMode: r.generationMode,
      createdAt: r.createdAt.toISOString(),
      subject: r.subject,
      createdBy: r.createdBy,
      _count: {
        sections: r.sections.length,
        totalQuestions: r.sections.reduce((sum, s) => sum + s.questions.length, 0),
      },
    })),
    meta: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

// ============================================================
//  Get Paper by ID (full detail)
// ============================================================

export async function getPaperById(id: string): Promise<PaperDetailDTO | null> {
  const { schoolId } = await requireSession();

  const paper = await prisma.paper.findFirst({
    where: { id, schoolId },
    select: {
      id: true,
      title: true,
      description: true,
      totalMarks: true,
      passingMarks: true,
      duration: true,
      instructions: true,
      setCount: true,
      headerTemplateId: true,
      status: true,
      generationMode: true,
      schoolHeader: true,
      pageConfig: true,
      watermarkText: true,
      pdfUrl: true,
      answerKeyPdfUrl: true,
      createdAt: true,
      updatedAt: true,
      subject: {
        select: {
          id: true,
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
      createdBy: { select: { id: true, name: true, email: true } },
      sections: {
        orderBy: { order: "asc" },
        select: {
          id: true,
          title: true,
          instructions: true,
          order: true,
          totalMarks: true,
          negativeMarks: true,
          questions: {
            orderBy: { order: "asc" },
            select: {
              id: true,
              order: true,
              marksOverride: true,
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
                  subject: { select: { id: true, name: true } },
                  chapter: { select: { id: true, name: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!paper) return null;

  return {
    id: paper.id,
    title: paper.title,
    description: paper.description,
    totalMarks: paper.totalMarks,
    passingMarks: paper.passingMarks,
    duration: paper.duration,
    instructions: paper.instructions,
    setCount: paper.setCount,
    headerTemplateId: paper.headerTemplateId,
    status: paper.status,
    generationMode: paper.generationMode,
    schoolHeader: paper.schoolHeader,
    pageConfig: paper.pageConfig ? normalizePageConfig(paper.pageConfig) : null,
    watermarkText: paper.watermarkText,
    pdfUrl: paper.pdfUrl,
    answerKeyPdfUrl: paper.answerKeyPdfUrl,
    createdAt: paper.createdAt.toISOString(),
    updatedAt: paper.updatedAt.toISOString(),
    subject: paper.subject,
    createdBy: paper.createdBy,
    school: paper.school
      ? {
          name: paper.school.name,
          logoUrl: paper.school.logoUrl,
          address: paper.school.address,
          phone: paper.school.phone,
          board: paper.school.board,
          academicYear: paper.school.academicYear,
          headerConfig: paper.school.headerConfig
            ? normalizeStoredHeaderConfig(paper.school.headerConfig)
            : null,
        }
      : null,
    sections: paper.sections.map((s) => ({
      id: s.id,
      title: s.title,
      instructions: s.instructions,
      order: s.order,
      totalMarks: s.totalMarks,
      negativeMarks: s.negativeMarks,
      questions: s.questions.map((q) => ({
        id: q.id,
        order: q.order,
        marksOverride: q.marksOverride,
        question: q.question,
      })),
    })),
  };
}

// ============================================================
//  Replace a question inside a paper section
//  Used when a teacher doesn't like a generated pick and wants to
//  swap in another question from the bank.
// ============================================================

export async function replacePaperQuestion(input: {
  sectionId: string;
  currentQuestionId: string;
  newQuestionId: string;
}): Promise<ActionState> {
  const session = await requireSession();
  const schoolId = session.schoolId;

  const section = await prisma.paperSection.findFirst({
    where: { id: input.sectionId, paper: { schoolId } },
    select: { id: true, paperId: true },
  });
  if (!section) return { success: false, error: "Paper section not found." };

  if (input.currentQuestionId === input.newQuestionId) {
    return { success: false, error: "Pick a different question to swap in." };
  }

  const replacement = await prisma.question.findFirst({
    where: { id: input.newQuestionId, schoolId, isActive: true },
    select: { id: true, subjectId: true },
  });
  if (!replacement) {
    return { success: false, error: "That question is not available in your school." };
  }

  if (session.role === "TEACHER") {
    const mySubjects = await teacherSubjectIds(session.id);
    if (!mySubjects.includes(replacement.subjectId)) {
      return { success: false, error: "You can only select replacement questions from your assigned subjects." };
    }
  }

  const existing = await prisma.paperSectionQuestion.findFirst({
    where: { sectionId: section.id, questionId: input.currentQuestionId },
    select: { id: true },
  });
  if (!existing) return { success: false, error: "That question is no longer in this section." };

  const duplicate = await prisma.paperSectionQuestion.findFirst({
    where: { sectionId: section.id, questionId: input.newQuestionId },
    select: { id: true },
  });
  if (duplicate) return { success: false, error: "That question is already in this section." };

  try {
    await prisma.paperSectionQuestion.update({
      where: { id: existing.id },
      data: { questionId: input.newQuestionId },
    });
    await recalcSectionMarks(section.id);
    revalidatePapers();
    return { success: true, message: "Question replaced." };
  } catch {
    return { success: false, error: "Could not replace the question." };
  }
}

/**
 * Recomputes a section's printed marks from its current questions.
 * The paper's `totalMarks` is deliberately left alone — it is an authored
 * target, not a sum, so swapping a question must not silently retotal it.
 */
async function recalcSectionMarks(sectionId: string): Promise<void> {
  const rows = await prisma.paperSectionQuestion.findMany({
    where: { sectionId },
    select: { marksOverride: true, question: { select: { marks: true } } },
  });
  const total = rows.reduce((sum, r) => sum + (r.marksOverride ?? r.question.marks), 0);
  await prisma.paperSection.update({ where: { id: sectionId }, data: { totalMarks: total } });
}

// ============================================================
//  Helper: Build difficulty distribution split
// ============================================================

function buildDifficultySplit(
  totalCount: number,
  distribution: { easy: number; medium: number; hard: number }
): [string, number][] {
  const easyCount = Math.round((totalCount * distribution.easy) / 100);
  const hardCount = Math.round((totalCount * distribution.hard) / 100);
  const mediumCount = totalCount - easyCount - hardCount;

  return [
    ["EASY", easyCount],
    ["MEDIUM", Math.max(0, mediumCount)],
    ["HARD", hardCount],
  ];
}

// ============================================================
//  Helper: Fisher-Yates shuffle
// ============================================================

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ============================================================
//  Helper: Format question type for display
// ============================================================

function formatQuestionType(type: string): string {
  const map: Record<string, string> = {
    MCQ: "MCQ",
    SHORT_ANSWER: "Short Answer",
    LONG_ANSWER: "Long Answer",
    TRUE_FALSE: "True/False",
    FILL_IN_THE_BLANK: "Fill in the Blanks",
    MATCH_THE_FOLLOWING: "Match the Following",
    CASE_STUDY: "Case Study",
    NUMERIC: "Numeric",
  };
  return map[type] || type;
}

function chapterNameFallback(rule: { chapterName?: string; chapterId: string }): string {
  return rule.chapterName || rule.chapterId.slice(0, 8);
}

// ============================================================
//  Step 5 / Final Step: Review, Save Draft & Export Actions
// ============================================================

export type QuestionPaperUsageDTO = {
  paperId: string;
  paperTitle: string;
  createdAt: string;
  status: string;
};

export type QuestionReviewDetailDTO = {
  id: string;
  code: string;
  questionText: string;
  questionType: string;
  difficulty: string;
  marks: number;
  options: unknown;
  answerKey: string | null;
  explanation: string | null;
  subjectId: string;
  subjectName: string;
  subjectCode?: string;
  chapterId: string | null;
  chapterName: string | null;
  topicId: string | null;
  topicName: string | null;
  previousPaperCount?: number;
  previousPapers?: QuestionPaperUsageDTO[];
};

export async function getSelectedQuestionsDetailsAction(
  questionIds: string[],
  currentPaperId?: string
): Promise<QuestionReviewDetailDTO[]> {
  const session = await requireSession();
  if (!questionIds || questionIds.length === 0) return [];

  const questions = await prisma.question.findMany({
    where: {
      id: { in: questionIds },
      schoolId: session.schoolId,
    },
    include: {
      subject: { select: { id: true, name: true, code: true } },
      chapter: { select: { id: true, name: true } },
      topic: { select: { id: true, name: true } },
      paperSections: {
        select: {
          section: {
            select: {
              paper: {
                select: {
                  id: true,
                  title: true,
                  status: true,
                  createdAt: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return questions.map((q) => {
    const papersMap = new Map<string, QuestionPaperUsageDTO>();
    for (const psq of q.paperSections) {
      const p = psq.section?.paper;
      if (p) {
        if (currentPaperId && p.id === currentPaperId) {
          continue;
        }
        if (!papersMap.has(p.id)) {
          papersMap.set(p.id, {
            paperId: p.id,
            paperTitle: p.title,
            createdAt: p.createdAt.toISOString(),
            status: p.status,
          });
        }
      }
    }

    const previousPapers = Array.from(papersMap.values());

    return {
      id: q.id,
      code: q.code,
      questionText: q.questionText,
      questionType: q.questionType,
      difficulty: q.difficulty,
      marks: q.marks,
      options: q.options,
      answerKey: q.answerKey,
      explanation: q.explanation,
      subjectId: q.subjectId,
      subjectName: q.subject.name,
      subjectCode: q.subject.code || undefined,
      chapterId: q.chapterId,
      chapterName: q.chapter?.name ?? null,
      topicId: q.topicId,
      topicName: q.topic?.name ?? null,
      previousPaperCount: previousPapers.length,
      previousPapers,
    };
  });
}

export type SaveWizardDraftInput = {
  paperId?: string;
  title: string;
  examId: string;
  languages: string[];
  mode?: "manual" | "random" | "expert";
  totalMarks?: number;
  instructions?: string;
  schoolHeader?: string;
  headerTemplateId?: string | null;
  headerConfig?: HeaderConfig | null;
  pageConfig?: PageConfig;
  setCount?: number;
  wizardState?: PaperWizardState;
  sections: {
    title: string;
    subjectCode?: string;
    questionIds: string[];
  }[];
};

export async function saveWizardDraftPaper(input: SaveWizardDraftInput): Promise<{
  success: boolean;
  paperId?: string;
  error?: string;
}> {
  const session = await requireSession();
  const allQuestionIds = input.sections.flatMap((s) => s.questionIds);
  if (allQuestionIds.length === 0) {
    return { success: false, error: "Please select at least one question." };
  }

  const normalizedSets =
    input.setCount !== undefined && input.setCount > 0
      ? normalizeSetCount(input.setCount)
      : 1;

  // Validate existing paper if paperId provided
  if (input.paperId) {
    const existing = await prisma.paper.findFirst({
      where: { id: input.paperId, schoolId: session.schoolId },
      select: { id: true, status: true },
    });
    if (!existing) {
      return { success: false, error: "Paper not found." };
    }
    if (existing.status === "PUBLISHED") {
      return { success: false, error: "Published papers cannot be edited until unpublished." };
    }
  }

  // Fetch valid questions to ensure tenant isolation and compute marks
  const questions = await prisma.question.findMany({
    where: {
      id: { in: allQuestionIds },
      schoolId: session.schoolId,
    },
    select: {
      id: true,
      marks: true,
      subjectId: true,
    },
  });

  const marksMap = new Map(questions.map((q) => [q.id, q.marks]));
  const primarySubjectId = questions[0]?.subjectId ?? null;

  const template = await resolveHeaderTemplateId(session.schoolId, input.headerTemplateId ?? undefined);
  let resolvedHeaderTemplateId = template.id;

  const isVidyadhish =
    input.wizardState?.headerStyle === "vidyadhish" ||
    input.headerTemplateId === "vidyadhish" ||
    (!resolvedHeaderTemplateId && !input.headerConfig && input.wizardState?.headerStyle !== "simple");

  // Only if no template explicitly chosen and NOT vidyadhish, check if school has a template matching this specific exam
  if (isVidyadhish) {
    resolvedHeaderTemplateId = null;
  } else if (!resolvedHeaderTemplateId && input.headerTemplateId) {
    // An explicit template ID was passed but not found, leave as null
  } else if (!resolvedHeaderTemplateId) {
    const examKeyword = (input.examId || "").replace(/[-_]/g, " ").trim();
    if (examKeyword) {
      const tableTemplate = await prisma.headerTemplate.findFirst({
        where: {
          schoolId: session.schoolId,
          OR: [
            { name: { contains: input.examId, mode: "insensitive" } },
            { name: { contains: examKeyword, mode: "insensitive" } },
          ],
        },
        select: { id: true },
      }).catch(() => null);
      if (tableTemplate) {
        resolvedHeaderTemplateId = tableTemplate.id;
      }
    }
  }

  // Determine final structured headerConfig
  let finalHeaderConfig: HeaderConfig | null = input.headerConfig ?? null;
  if (!finalHeaderConfig && isVidyadhish) {
    const customConfig = input.wizardState?.customExamConfig;
    const defaultExamType =
      input.examId === "custom"
        ? (customConfig?.testType || "UNIT TEST 1")
        : input.examId === "neet"
          ? "NEET"
          : input.examId === "gujcet"
            ? "GUJCET"
            : "JEE-MAINS";

    finalHeaderConfig = buildVidyadhishHeaderConfig(
      input.wizardState?.vidyadhishHeader || {
        schoolName: "VIDYADHISH VIDYASANKUL",
        examType: defaultExamType,
        session: "(Academic Session : 2026 - 2027)",
        batch: "RAGHAV",
        className: customConfig?.classLevelName || "11-TH",
        testType: customConfig?.testType || "MINOR-6",
        medium: input.languages?.includes("GUJARATI") ? "GUJARATI MEDIUM" : "ENGLISH MEDIUM",
      }
    );
  }

  // Construct complete wizard step history to persist in pageConfig
  const effectiveWizardState: PaperWizardState = {
    examId: (input.examId as any) || "jee-main",
    languages: input.languages && input.languages.length > 0 ? input.languages : ["ENGLISH"],
    mode: input.mode || input.wizardState?.mode || "manual",
    randomChapters: input.wizardState?.randomChapters ?? [],
    randomTopics: input.wizardState?.randomTopics ?? [],
    randomQuestionsCountMap: input.wizardState?.randomQuestionsCountMap,
    selectedQuestionsMap: input.wizardState?.selectedQuestionsMap,
    setCount: input.setCount !== undefined ? input.setCount : input.wizardState?.setCount,
    headerStyle: isVidyadhish ? "vidyadhish" : "simple",
    vidyadhishHeader: input.wizardState?.vidyadhishHeader,
    branding: input.wizardState?.branding,
    headerTemplateId: resolvedHeaderTemplateId ?? input.headerTemplateId,
    examInstructions: input.instructions,
    ...(input.wizardState || {}),
  };

  const finalPageConfig = {
    ...(input.pageConfig || {}),
    wizardState: effectiveWizardState,
  };

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        let targetPaperId: string;

        const effectiveDuration =
          input.wizardState?.customExamConfig?.durationMinutes ||
          (input.examId === "neet" ? 200 : 180);

        if (input.paperId) {
          // Update existing unpublished paper
          await tx.paper.update({
            where: { id: input.paperId },
            data: {
              title: input.title.trim() || `${input.examId.toUpperCase()} Exam Paper`,
              totalMarks: input.totalMarks ?? questions.reduce((sum, q) => sum + q.marks, 0),
              duration: effectiveDuration,
              instructions: input.instructions || null,
              schoolHeader: input.schoolHeader || null,
              headerTemplateId: resolvedHeaderTemplateId || null,
              headerConfig: finalHeaderConfig ? (finalHeaderConfig as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
              pageConfig: finalPageConfig as unknown as Prisma.InputJsonValue,
              setCount: normalizedSets,
              subjectId: primarySubjectId,
            },
          });

          // Delete existing sections (cascades to delete paperSectionQuestion)
          await tx.paperSection.deleteMany({
            where: { paperId: input.paperId },
          });

          targetPaperId = input.paperId;
        } else {
          // 1. Create Paper row as DRAFT (unpublished)
          const createdPaper = await tx.paper.create({
            data: {
              title: input.title.trim() || `${input.examId.toUpperCase()} Exam Paper`,
              status: "DRAFT",
              generationMode: "MANUAL",
              totalMarks: input.totalMarks ?? questions.reduce((sum, q) => sum + q.marks, 0),
              duration: effectiveDuration,
              instructions: input.instructions || null,
              schoolHeader: input.schoolHeader || null,
              headerTemplateId: resolvedHeaderTemplateId || null,
              headerConfig: finalHeaderConfig ? (finalHeaderConfig as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
              pageConfig: finalPageConfig as unknown as Prisma.InputJsonValue,
              setCount: normalizedSets,
              schoolId: session.schoolId,
              createdById: session.id,
              subjectId: primarySubjectId,
            },
          });
          targetPaperId = createdPaper.id;
        }

        // 2. Create Paper Sections with batched questions
        for (let sIdx = 0; sIdx < input.sections.length; sIdx++) {
          const sec = input.sections[sIdx];
          if (!sec.questionIds || sec.questionIds.length === 0) continue;

          // Calculate section total marks up front
          const sectionMarks = sec.questionIds.reduce(
            (sum, qId) => sum + (marksMap.get(qId) ?? 4),
            0
          );

          const section = await tx.paperSection.create({
            data: {
              title: sec.title || `Section ${String.fromCharCode(65 + sIdx)}`,
              order: sIdx,
              totalMarks: sectionMarks,
              paperId: targetPaperId,
            },
          });

          // 3. Batch connect questions via single createMany SQL query
          const sectionQuestionsData = sec.questionIds.map((qId, qIdx) => ({
            order: qIdx,
            sectionId: section.id,
            questionId: qId,
            marksOverride: marksMap.get(qId) ?? null,
          }));

          if (sectionQuestionsData.length > 0) {
            await tx.paperSectionQuestion.createMany({
              data: sectionQuestionsData,
            });
          }
        }

        return { id: targetPaperId };
      },
      { maxWait: 15000, timeout: 60000 }
    );

    revalidatePapers();
    return { success: true, paperId: result.id };
  } catch (err: any) {
    console.error("saveWizardDraftPaper error:", err);
    return { success: false, error: err?.message || "Failed to save paper as draft." };
  }
}

// ============================================================
//  Unpublish Paper (reverts status to DRAFT to allow editing)
// ============================================================

export async function unpublishPaper(id: string): Promise<ActionState> {
  const { schoolId } = await requireSession();
  try {
    const existing = await prisma.paper.findFirst({
      where: { id, schoolId },
      select: { id: true, status: true },
    });
    if (!existing) {
      return { success: false, error: "Paper not found." };
    }
    await prisma.paper.updateMany({
      where: { id, schoolId },
      data: { status: "DRAFT" },
    });
    revalidatePapers();
    return { success: true, id, message: "Paper unpublished and ready for editing." };
  } catch (err: any) {
    return { success: false, error: err?.message || "Could not unpublish paper." };
  }
}

// ============================================================
//  Get Paper Details for Wizard Editing
// ============================================================

export type WizardEditPaperDTO = {
  id: string;
  title: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  totalMarks: number;
  instructions: string;
  schoolHeader: string | null;
  headerTemplateId: string | null;
  pageConfig: PageConfig;
  setCount: number;
  examId: "jee-main" | "jee-advanced" | "neet" | "gujcet" | "custom";
  selectedLanguages: string[];
  selectedMode: "manual" | "random" | "expert";
  selectedQuestionsMap: Record<string, string[]>;
  branding?: {
    instituteName: string;
    examSubtitle: string;
    showStudentName: boolean;
    showRollNo: boolean;
    showBatch: boolean;
    showDate: boolean;
    showTime: boolean;
    showTotalMarks: boolean;
    examDate: string;
    examDuration: string;
  };
  selectedRandomChapters?: string[];
  selectedRandomTopics?: string[];
  randomQuestionsCountMap?: Record<string, number>;
  headerStyle?: "vidyadhish" | "simple";
  vidyadhishHeader?: VidyadhishTableHeaderState;
  headerConfig?: HeaderConfig | null;
  customExamConfig?: CustomExamConfig;
};

export async function getPaperForWizardEdit(paperId: string): Promise<WizardEditPaperDTO | null> {
  const session = await requireSession();

  const paper = await prisma.paper.findFirst({
    where: {
      id: paperId,
      schoolId: session.schoolId,
    },
    include: {
      headerTemplate: {
        select: { id: true, name: true },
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
                  medium: true,
                  subject: {
                    select: { id: true, name: true, code: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!paper) return null;

  // Infer languages and question groupings
  const languagesSet = new Set<string>();
  const questionsMap: Record<string, string[]> = {
    PHYSICS: [],
    CHEMISTRY: [],
    MATHEMATICS: [],
    BIOLOGY: [],
  };

  for (const sec of paper.sections) {
    for (const sq of sec.questions) {
      const q = sq.question;
      if (!q) continue;

      if (q.medium === "GUJARATI") languagesSet.add("GUJARATI");
      if (q.medium === "ENGLISH") languagesSet.add("ENGLISH");

      const subName = (q.subject?.name || "").toUpperCase();
      const subCode = (q.subject?.code || "").toUpperCase();
      const secTitle = (sec.title || "").toUpperCase();

      let targetCode = "PHYSICS";
      if (
        subCode === "CHEMISTRY" ||
        subName.includes("CHEMIS") ||
        secTitle.includes("CHEMIS") ||
        subName.includes("રસાયણ") ||
        secTitle.includes("રસાયણ")
      ) {
        targetCode = "CHEMISTRY";
      } else if (
        subCode === "MATHEMATICS" ||
        subName.includes("MATH") ||
        secTitle.includes("MATH") ||
        subName.includes("ગણિત") ||
        secTitle.includes("ગણિત")
      ) {
        targetCode = "MATHEMATICS";
      } else if (
        subCode === "BIOLOGY" ||
        subName.includes("BIO") ||
        secTitle.includes("BIO") ||
        subName.includes("જીવવિજ્ઞાન") ||
        secTitle.includes("જીવવિજ્ઞાન")
      ) {
        targetCode = "BIOLOGY";
      } else if (
        subCode === "PHYSICS" ||
        subName.includes("PHYSIC") ||
        secTitle.includes("PHYSIC") ||
        subName.includes("ભૌતિક") ||
        secTitle.includes("ભૌતિક")
      ) {
        targetCode = "PHYSICS";
      } else {
        targetCode = subCode || "PHYSICS";
      }

      if (!questionsMap[targetCode]) {
        questionsMap[targetCode] = [];
      }
      if (!questionsMap[targetCode].includes(q.id)) {
        questionsMap[targetCode].push(q.id);
      }
    }
  }

  const rawPageConfig = (paper.pageConfig as Record<string, unknown> | null) ?? null;
  const storedWizardState = (rawPageConfig?.wizardState as PaperWizardState | undefined);

  // 1. Resolve exam preset: Give primary precedence to stored wizard state
  let examId: "jee-main" | "jee-advanced" | "neet" | "gujcet" | "custom" = "jee-main";
  if (
    storedWizardState?.examId &&
    ["jee-main", "jee-advanced", "neet", "gujcet", "custom"].includes(storedWizardState.examId)
  ) {
    examId = storedWizardState.examId;
  } else {
    // Fallback heuristic for legacy papers: Check title first, then header template name
    const titleLower = (paper.title || "").toLowerCase();
    const headerNameLower = (paper.headerTemplate?.name || "").toLowerCase();

    if (titleLower.includes("jee-advanced") || titleLower.includes("jee advanced")) {
      examId = "jee-advanced";
    } else if (
      titleLower.includes("jee-main") ||
      titleLower.includes("jee main") ||
      titleLower.includes("jee")
    ) {
      examId = "jee-main";
    } else if (titleLower.includes("neet")) {
      examId = "neet";
    } else if (titleLower.includes("gujcet")) {
      examId = "gujcet";
    } else if (titleLower.includes("custom")) {
      examId = "custom";
    } else if (
      headerNameLower.includes("jee-advanced") ||
      headerNameLower.includes("jee advanced")
    ) {
      examId = "jee-advanced";
    } else if (
      headerNameLower.includes("jee-main") ||
      headerNameLower.includes("jee main") ||
      headerNameLower.includes("jee")
    ) {
      examId = "jee-main";
    } else if (headerNameLower.includes("neet")) {
      examId = "neet";
    } else if (headerNameLower.includes("gujcet")) {
      examId = "gujcet";
    } else if (questionsMap.BIOLOGY && questionsMap.BIOLOGY.length > 0) {
      examId = "neet";
    }
  }

  // 2. Resolve languages: Stored wizard state takes precedence
  const selectedLanguages =
    storedWizardState?.languages && storedWizardState.languages.length > 0
      ? storedWizardState.languages
      : languagesSet.size > 0
        ? Array.from(languagesSet)
        : ["ENGLISH"];

  // 3. Resolve creation mode: Stored wizard state takes precedence
  const selectedMode = storedWizardState?.mode || "manual";

  // 4. Resolve headerStyle & vidyadhishHeader
  let vidyadhishHeader: VidyadhishTableHeaderState | undefined = storedWizardState?.vidyadhishHeader;
  let headerStyle: "vidyadhish" | "simple" = storedWizardState?.headerStyle ?? "vidyadhish";

  if (!vidyadhishHeader && paper.headerConfig && typeof paper.headerConfig === "object") {
    const canvas = (paper.headerConfig as any)?.canvas;
    const tableBlock = canvas?.blocks?.find((b: any) => b.kind === "vidyadhishTable");
    if (tableBlock) {
      headerStyle = "vidyadhish";
      vidyadhishHeader = {
        schoolName: tableBlock.schoolName || "VIDYADHISH VIDYASANKUL",
        examType: tableBlock.examType || (examId === "neet" ? "NEET" : examId === "gujcet" ? "GUJCET" : "JEE-MAINS"),
        session: tableBlock.session || "(Academic Session : 2026 - 2027)",
        batch: tableBlock.batch || "RAGHAV",
        className: tableBlock.className || "B1, B2",
        testType: tableBlock.testType || "MINOR-6",
        medium: tableBlock.medium || (selectedLanguages.includes("GUJARATI") ? "GUJARATI MEDIUM" : "ENGLISH MEDIUM"),
      };
    }
  }

  return {
    id: paper.id,
    title: paper.title,
    status: paper.status,
    totalMarks: paper.totalMarks,
    instructions: paper.instructions || "",
    schoolHeader: paper.schoolHeader,
    headerTemplateId: paper.headerTemplateId,
    headerConfig: paper.headerConfig as HeaderConfig | null,
    pageConfig: paper.pageConfig ? normalizePageConfig(paper.pageConfig) : {
      size: "A4",
      orientation: "portrait",
      margins: { top: 15, right: 15, bottom: 15, left: 15 },
      fontScale: 1.0,
      lineHeight: 1.5,
      showPageNumbers: true,
      answerKeyOnNewPage: true,
      columns: 1,
      showBorder: false,
    },
    setCount: paper.setCount ?? storedWizardState?.setCount ?? 1,
    examId,
    selectedLanguages,
    selectedMode,
    selectedQuestionsMap: questionsMap,
    headerStyle,
    vidyadhishHeader,
    branding: storedWizardState?.branding,
    selectedRandomChapters: storedWizardState?.randomChapters ?? [],
    selectedRandomTopics: storedWizardState?.randomTopics ?? [],
    randomQuestionsCountMap: storedWizardState?.randomQuestionsCountMap ?? {
      PHYSICS: 25,
      CHEMISTRY: 25,
      MATHEMATICS: 25,
      BIOLOGY: 25,
    },
    customExamConfig: storedWizardState?.customExamConfig,
  };
}

// ------------------------------------------------------------
//  OMR Sheet Generator: Fetch Paper Details for Custom OMR
// ------------------------------------------------------------

export type PaperOmrDetailDTO = {
  id: string;
  title: string;
  status: string;
  totalMarks: number;
  duration: number | null;
  instructions: string | null;
  setCount: number;
  schoolName: string;
  schoolLogoUrl?: string | null;
  subjectName?: string;
  className?: string;
  totalQuestions: number;
  questions: {
    number: number;
    questionText: string;
    questionType: string;
    optionsCount: number;
    options: { label: string; text: string }[];
    answerKey: string | null;
    sectionTitle: string;
  }[];
  headerConfig?: HeaderConfig | null;
  vidyadhishHeader?: VidyadhishTableHeaderState;
  branding?: {
    instituteName: string;
    examSubtitle: string;
    examDuration: string;
    examDate: string;
  };
};

export async function getPaperForOmrGenerator(paperId: string): Promise<PaperOmrDetailDTO | null> {
  const session = await requireSession();

  const paper = await prisma.paper.findFirst({
    where: {
      id: paperId,
      schoolId: session.schoolId,
    },
    include: {
      school: {
        select: { name: true, logoUrl: true },
      },
      subject: {
        select: {
          name: true,
          classLevel: { select: { name: true } },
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
                  options: true,
                  answerKey: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!paper) return null;

  const pageConfigObj = (paper.pageConfig && typeof paper.pageConfig === "object" ? paper.pageConfig : {}) as Record<string, unknown>;
  const storedWizardState = (pageConfigObj.wizardState && typeof pageConfigObj.wizardState === "object" ? pageConfigObj.wizardState : undefined) as PaperWizardState | undefined;

  let questionIndex = 0;
  const questionsList: PaperOmrDetailDTO["questions"] = [];

  for (const section of paper.sections) {
    for (const sq of section.questions) {
      const q = sq.question;
      if (!q) continue;
      questionIndex += 1;
      const choices = q.questionType === "MCQ" ? parseMcqOptions(q.options) : [];

      questionsList.push({
        number: questionIndex,
        questionText: q.questionText,
        questionType: q.questionType,
        optionsCount: choices.length > 0 ? choices.length : 4,
        options: choices.map((c) => ({ label: c.label, text: c.text })),
        answerKey: q.answerKey,
        sectionTitle: section.title,
      });
    }
  }

  // Header and branding fallback
  let vidyadhishHeader: VidyadhishTableHeaderState | undefined = storedWizardState?.vidyadhishHeader;
  if (!vidyadhishHeader && paper.headerConfig && typeof paper.headerConfig === "object") {
    const canvas = (paper.headerConfig as any)?.canvas;
    const tableBlock = canvas?.blocks?.find((b: any) => b.kind === "vidyadhishTable");
    if (tableBlock) {
      vidyadhishHeader = {
        schoolName: tableBlock.schoolName || paper.school?.name || "VIDYADHISH VIDYASANKUL",
        examType: tableBlock.examType || "EXAM",
        session: tableBlock.session || "(Academic Session : 2026 - 2027)",
        batch: tableBlock.batch || "RAGHAV",
        className: tableBlock.className || paper.subject?.classLevel?.name || "Std 12",
        testType: tableBlock.testType || "TEST",
        medium: tableBlock.medium || "GUJARATI MEDIUM",
      };
    }
  }

  return {
    id: paper.id,
    title: paper.title,
    status: paper.status,
    totalMarks: paper.totalMarks,
    duration: paper.duration,
    instructions: paper.instructions,
    setCount: paper.setCount ?? 1,
    schoolName: vidyadhishHeader?.schoolName || storedWizardState?.branding?.instituteName || paper.school?.name || "INSTITUTE NAME",
    schoolLogoUrl: paper.school?.logoUrl ?? null,
    subjectName: paper.subject?.name,
    className: vidyadhishHeader?.className || paper.subject?.classLevel?.name,
    totalQuestions: questionsList.length,
    questions: questionsList,
    headerConfig: paper.headerConfig as HeaderConfig | null,
    vidyadhishHeader,
    branding: storedWizardState?.branding ? {
      instituteName: storedWizardState.branding.instituteName,
      examSubtitle: storedWizardState.branding.examSubtitle,
      examDuration: storedWizardState.branding.examDuration,
      examDate: storedWizardState.branding.examDate,
    } : undefined,
  };
}

// ============================================================
//  Random Mode: Sample Random Questions from Selected Chapters/Topics
// ============================================================

export type SampleRandomQuestionsInput = {
  examId?: string;
  languages: string[];
  subjectSelections: Record<
    string,
    {
      chapterIds: string[];
      topicIds: string[];
      questionCount: number;
    }
  >;
};

export type SampleRandomQuestionsResult = {
  success: boolean;
  selectedQuestionsMap: Record<string, string[]>;
  totalPicked: number;
  error?: string;
};

export async function sampleRandomQuestionsAction(
  input: SampleRandomQuestionsInput
): Promise<SampleRandomQuestionsResult> {
  const session = await requireSession();
  const isGujarati = input.languages.includes("GUJARATI");
  const preferredMedium: "GUJARATI" | "ENGLISH" = isGujarati ? "GUJARATI" : "ENGLISH";

  let teacherSubjectFilter: Prisma.QuestionWhereInput = {};
  if (session.role === "TEACHER") {
    const mySubjects = await teacherSubjectIds(session.id);
    teacherSubjectFilter = { subjectId: { in: mySubjects } };
  }

  const selectedQuestionsMap: Record<string, string[]> = {};
  let totalPicked = 0;

  try {
    for (const [subjectCode, config] of Object.entries(input.subjectSelections)) {
      const { chapterIds, topicIds, questionCount } = config;
      if (questionCount <= 0) continue;
      if (chapterIds.length === 0 && topicIds.length === 0) continue;

      // Filter: match selected topicIds OR selected chapterIds
      const orConditions: Prisma.QuestionWhereInput[] = [];
      if (topicIds && topicIds.length > 0) {
        orConditions.push({ topicId: { in: topicIds } });
      }
      if (chapterIds && chapterIds.length > 0) {
        orConditions.push({ chapterId: { in: chapterIds } });
      }

      const where: Prisma.QuestionWhereInput = {
        schoolId: session.schoolId,
        status: "APPROVED",
        isActive: true,
        medium: preferredMedium,
        ...teacherSubjectFilter,
        OR: orConditions,
      };

      const candidates = await prisma.question.findMany({
        where,
        select: { id: true },
      });

      // Randomly shuffle using Fisher-Yates
      const shuffled = shuffleArray(candidates);
      const picked = shuffled.slice(0, questionCount).map((q) => q.id);

      if (picked.length > 0) {
        selectedQuestionsMap[subjectCode] = picked;
        totalPicked += picked.length;
      }
    }

    if (totalPicked === 0) {
      return {
        success: false,
        selectedQuestionsMap: {},
        totalPicked: 0,
        error: "No approved questions found in the selected chapters/topics for this language.",
      };
    }

    return {
      success: true,
      selectedQuestionsMap,
      totalPicked,
    };
  } catch (err: any) {
    console.error("sampleRandomQuestionsAction error:", err);
    return {
      success: false,
      selectedQuestionsMap: {},
      totalPicked: 0,
      error: err?.message || "Failed to randomly select questions.",
    };
  }
}

// ============================================================
//  Replace Question Option — Candidate Questions from Same Chapter/Topic
// ============================================================

export type ReplacementQuestionDTO = {
  id: string;
  code: string;
  questionText: string;
  questionType: string;
  difficulty: string;
  marks: number;
  options: unknown;
  answerKey: string | null;
  explanation: string | null;
  subjectName: string;
  chapterName: string;
  topicName: string | null;
  previousPaperCount?: number;
  previousPapers?: QuestionPaperUsageDTO[];
};

export async function getReplacementQuestionsAction(params: {
  questionId: string;
  excludeQuestionIds: string[];
  currentPaperId?: string;
}): Promise<{
  success: boolean;
  sourceQuestion?: {
    id: string;
    code: string;
    questionText: string;
    chapterName: string | null;
    topicName: string | null;
    subjectName: string;
    chapterId: string | null;
    topicId: string | null;
  };
  questions?: ReplacementQuestionDTO[];
  error?: string;
}> {
  const session = await requireSession();

  const current = await prisma.question.findFirst({
    where: { id: params.questionId, schoolId: session.schoolId },
    include: {
      subject: { select: { id: true, name: true } },
      chapter: { select: { id: true, name: true } },
      topic: { select: { id: true, name: true } },
    },
  });

  if (!current) {
    return { success: false, error: "Question not found." };
  }

  const allExcluded = Array.from(new Set([params.questionId, ...(params.excludeQuestionIds || [])]));

  const paperInclude = {
    paperSections: {
      select: {
        section: {
          select: {
            paper: {
              select: {
                id: true,
                title: true,
                status: true,
                createdAt: true,
              },
            },
          },
        },
      },
    },
  };

  // Primary: Same chapter AND topic
  let candidates = await prisma.question.findMany({
    where: {
      schoolId: session.schoolId,
      id: { notIn: allExcluded },
      subjectId: current.subjectId,
      chapterId: current.chapterId,
      ...(current.topicId ? { topicId: current.topicId } : {}),
      status: "APPROVED",
      isActive: true,
    },
    include: {
      subject: { select: { name: true } },
      chapter: { select: { name: true } },
      topic: { select: { name: true } },
      ...paperInclude,
    },
    orderBy: { createdAt: "desc" },
    take: 25,
  });

  // Secondary fallback: If less than 6 candidates, also include other topics in the same chapter
  if (candidates.length < 6 && current.chapterId) {
    const existingIds = new Set(candidates.map((c) => c.id));
    const extra = await prisma.question.findMany({
      where: {
        schoolId: session.schoolId,
        id: { notIn: [...allExcluded, ...Array.from(existingIds)] },
        subjectId: current.subjectId,
        chapterId: current.chapterId,
        status: "APPROVED",
        isActive: true,
      },
      include: {
        subject: { select: { name: true } },
        chapter: { select: { name: true } },
        topic: { select: { name: true } },
        ...paperInclude,
      },
      orderBy: { createdAt: "desc" },
      take: 25 - candidates.length,
    });
    candidates = [...candidates, ...extra];
  }

  return {
    success: true,
    sourceQuestion: {
      id: current.id,
      code: current.code,
      questionText: current.questionText,
      chapterName: current.chapter?.name ?? null,
      topicName: current.topic?.name ?? null,
      subjectName: current.subject.name,
      chapterId: current.chapterId,
      topicId: current.topicId,
    },
    questions: candidates.map((q: any) => {
      const papersMap = new Map<string, QuestionPaperUsageDTO>();
      if (q.paperSections) {
        for (const psq of q.paperSections) {
          const p = psq.section?.paper;
          if (p) {
            if (params.currentPaperId && p.id === params.currentPaperId) {
              continue;
            }
            if (!papersMap.has(p.id)) {
              papersMap.set(p.id, {
                paperId: p.id,
                paperTitle: p.title,
                createdAt: p.createdAt.toISOString(),
                status: p.status,
              });
            }
          }
        }
      }
      const previousPapers = Array.from(papersMap.values());

      return {
        id: q.id,
        code: q.code,
        questionText: q.questionText,
        questionType: q.questionType,
        difficulty: q.difficulty,
        marks: q.marks,
        options: q.options,
        answerKey: q.answerKey,
        explanation: q.explanation,
        subjectName: q.subject.name,
        chapterName: q.chapter?.name ?? "Chapter",
        topicName: q.topic?.name ?? null,
        previousPaperCount: previousPapers.length,
        previousPapers,
      };
    }),
  };
}

// ============================================================
//  Convert Question Type (MCQ <-> NUMERIC)
// ============================================================

export async function convertQuestionTypeAction(input: {
  questionId: string;
  targetType: "NUMERIC" | "MCQ";
  customAnswerKey?: string;
}): Promise<{
  success: boolean;
  question?: QuestionReviewDetailDTO;
  error?: string;
}> {
  const session = await requireSession();

  const question = await prisma.question.findFirst({
    where: { id: input.questionId, schoolId: session.schoolId },
    include: {
      subject: { select: { id: true, name: true, code: true } },
      chapter: { select: { id: true, name: true } },
      topic: { select: { id: true, name: true } },
    },
  });

  if (!question) {
    return { success: false, error: "Question not found." };
  }

  try {
    let newAnswerKey = input.customAnswerKey?.trim();

    if (input.targetType === "NUMERIC") {
      if (!newAnswerKey) {
        const parsedOpts = parseMcqOptions(question.options);
        const correctChoice =
          parsedOpts.find((o) => o.isCorrect) ||
          parsedOpts.find((o) => o.label.toUpperCase() === (question.answerKey || "").toUpperCase());

        if (correctChoice) {
          newAnswerKey = correctChoice.text.replace(/^[+-]?\s*/, "").trim();
        } else {
          newAnswerKey = question.answerKey || "";
        }
      }

      await prisma.question.update({
        where: { id: question.id },
        data: {
          questionType: "NUMERIC",
          answerKey: newAnswerKey,
        },
      });
    } else {
      // Converting to MCQ
      const parsedOpts = parseMcqOptions(question.options);
      let newOptions = question.options;
      let mcqKey = "A";

      if (!parsedOpts || parsedOpts.length === 0) {
        newOptions = [
          { label: "A", text: question.answerKey || "10", isCorrect: true },
          { label: "B", text: "20", isCorrect: false },
          { label: "C", text: "30", isCorrect: false },
          { label: "D", text: "40", isCorrect: false },
        ];
        mcqKey = "A";
      } else {
        const hasCorrect = parsedOpts.some((o) => o.isCorrect);
        if (!hasCorrect && parsedOpts.length > 0) {
          parsedOpts[0].isCorrect = true;
          newOptions = parsedOpts;
          mcqKey = parsedOpts[0].label;
        } else {
          mcqKey = parsedOpts.find((o) => o.isCorrect)?.label || "A";
        }
      }

      await prisma.question.update({
        where: { id: question.id },
        data: {
          questionType: "MCQ",
          options: newOptions as unknown as Prisma.InputJsonValue,
          answerKey: mcqKey,
        },
      });
    }

    const updated = await prisma.question.findUnique({
      where: { id: question.id },
      include: {
        subject: { select: { id: true, name: true, code: true } },
        chapter: { select: { id: true, name: true } },
        topic: { select: { id: true, name: true } },
      },
    });

    if (!updated) return { success: false, error: "Failed to reload question." };

    return {
      success: true,
      question: {
        id: updated.id,
        code: updated.code,
        questionText: updated.questionText,
        questionType: updated.questionType,
        difficulty: updated.difficulty,
        marks: updated.marks,
        options: updated.options,
        answerKey: updated.answerKey,
        explanation: updated.explanation,
        subjectId: updated.subjectId,
        subjectName: updated.subject.name,
        subjectCode: updated.subject.code || undefined,
        chapterId: updated.chapterId,
        chapterName: updated.chapter?.name ?? null,
        topicId: updated.topicId,
        topicName: updated.topic?.name ?? null,
      },
    };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to convert question type." };
  }
}


