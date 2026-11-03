// ============================================================
//  Mobile paper builder service
//
//  Server actions in app/(dashboard)/dashboard/papers/actions.ts
//  authenticate with NextAuth cookies. The Expo app uses Bearer
//  tokens, so the mobile routes in app/api/app/teacher/papers call
//  these actor-scoped functions instead.
// ============================================================

import { Prisma, type DifficultyLevel, type Medium, type QuestionType } from "@prisma/client";

import { EXAM_PRESETS } from "@/lib/exam-presets";
import type { MobileTeacher } from "@/lib/mobile-api";
import {
  buildVidyadhishHeaderConfig,
  normalizeHeaderConfig,
  type HeaderConfig,
} from "@/lib/paper-header";
import {
  normalizePageConfig,
  type CustomExamConfig,
  type PageConfig,
  type PaperWizardState,
  type VidyadhishTableHeaderState,
} from "@/lib/paper-page";
import { normalizeSetCount } from "@/lib/paper-sets";
import prisma from "@/lib/prisma";
import { parseMcqOptions } from "@/lib/question-options";
import { teacherSubjectIds } from "@/lib/question-scope";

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

export type PaperDetailDTO = {
  id: string;
  title: string;
  description: string | null;
  totalMarks: number;
  passingMarks: number | null;
  duration: number | null;
  instructions: string | null;
  setCount: number;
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
  school: {
    name: string;
    logoUrl: string | null;
    address: string | null;
    phone: string | null;
    board: string | null;
    academicYear: string | null;
    headerConfig: HeaderConfig | null;
  } | null;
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

export type WizardEditPaperDTO = {
  id: string;
  title: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  totalMarks: number;
  duration: number | null;
  instructions: string;
  schoolHeader: string | null;
  headerTemplateId: string | null;
  pageConfig: PageConfig;
  setCount: number;
  examId: "jee-main" | "jee-advanced" | "neet" | "gujcet" | "custom";
  selectedLanguages: string[];
  selectedMode: "manual" | "random" | "expert";
  selectedQuestionsMap: Record<string, string[]>;
  branding?: PaperWizardState["branding"];
  selectedRandomChapters?: string[];
  selectedRandomTopics?: string[];
  randomQuestionsCountMap?: Record<string, number>;
  headerStyle?: "vidyadhish" | "simple";
  vidyadhishHeader?: VidyadhishTableHeaderState;
  headerConfig?: HeaderConfig | null;
  customExamConfig?: CustomExamConfig;
};

export type SchoolSubjectItemDTO = {
  id: string;
  name: string;
  code: string | null;
  medium: string;
  chaptersCount: number;
  questionsCount: number;
};

export type SchoolClassAndSubjectsDTO = {
  id: string;
  name: string;
  order: number;
  subjects: SchoolSubjectItemDTO[];
};

export type HeaderTemplateSummaryDTO = {
  id: string;
  name: string;
  kind: "CUSTOM" | "EXAM";
  updatedAt: string;
};

export type LanguageQuestionCountsDTO = {
  englishCount: number;
  gujaratiCount: number;
  totalForSelected: number;
};

export type PaperOptionsDTO = {
  examPresets: typeof EXAM_PRESETS;
  classes: SchoolClassAndSubjectsDTO[];
  headerTemplates: HeaderTemplateSummaryDTO[];
  languageCounts: LanguageQuestionCountsDTO;
};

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

export type PaperQuestionDTO = {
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

export type PaperQuestionPageDTO = {
  items: PaperQuestionDTO[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
};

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

export type SavePaperDraftInput = {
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

// ============================================================
//  Helpers
// ============================================================

async function assignedSubjectIds(teacher: MobileTeacher): Promise<string[]> {
  return teacherSubjectIds(teacher.id);
}

function paperStatus(value: unknown): "DRAFT" | "PUBLISHED" | "ARCHIVED" | undefined {
  return value === "DRAFT" || value === "PUBLISHED" || value === "ARCHIVED"
    ? value
    : undefined;
}

async function resolveHeaderTemplateId(
  schoolId: string,
  raw: string | null | undefined
): Promise<{ id: string | null; error?: string }> {
  const id = String(raw ?? "").trim();
  if (!id) return { id: null };

  const row = await prisma.headerTemplate.findFirst({
    where: { id, schoolId },
    select: { id: true },
  });

  return row
    ? { id: row.id }
    : { id: null, error: "Heading template not found. Please pick another template." };
}

function effectiveWizardState(
  input: SavePaperDraftInput,
  isVidyadhish: boolean,
  resolvedHeaderTemplateId: string | null
): PaperWizardState {
  return {
    examId: (input.examId as PaperWizardState["examId"]) || "jee-main",
    languages: input.languages.length > 0 ? input.languages : ["ENGLISH"],
    mode: input.mode || input.wizardState?.mode || "manual",
    randomChapters: input.wizardState?.randomChapters ?? [],
    randomTopics: input.wizardState?.randomTopics ?? [],
    randomQuestionsCountMap: input.wizardState?.randomQuestionsCountMap,
    selectedQuestionsMap: input.wizardState?.selectedQuestionsMap,
    setCount: input.setCount ?? input.wizardState?.setCount,
    headerStyle: isVidyadhish ? "vidyadhish" : "simple",
    vidyadhishHeader: input.wizardState?.vidyadhishHeader,
    branding: input.wizardState?.branding,
    headerTemplateId: resolvedHeaderTemplateId ?? input.headerTemplateId,
    examInstructions: input.instructions,
    ...(input.wizardState || {}),
  };
}

function defaultVidyadhishHeader(
  input: SavePaperDraftInput
): VidyadhishTableHeaderState {
  const customConfig = input.wizardState?.customExamConfig;
  const defaultExamType =
    input.examId === "custom"
      ? customConfig?.testType || "UNIT TEST 1"
      : input.examId === "neet"
        ? "NEET"
        : input.examId === "gujcet"
          ? "GUJCET"
          : "JEE-MAINS";

  return (
    input.wizardState?.vidyadhishHeader || {
      schoolName: "VIDYADHISH VIDYASANKUL",
      examType: defaultExamType,
      session: "(Academic Session : 2026 - 2027)",
      batch: "RAGHAV",
      className: customConfig?.classLevelName || "11-TH",
      testType: customConfig?.testType || "MINOR-6",
      medium: input.languages.includes("GUJARATI") ? "GUJARATI MEDIUM" : "ENGLISH MEDIUM",
    }
  );
}

// ============================================================
//  List & detail
// ============================================================

export async function listPapersForTeacher(
  teacher: MobileTeacher,
  filters: { search?: string; subjectId?: string; status?: string; page?: number; pageSize?: number }
): Promise<{
  items: PaperListDTO[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}> {
  const page = Math.max(1, Number(filters.page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(filters.pageSize) || 20));

  const where: Prisma.PaperWhereInput = {
    schoolId: teacher.schoolId,
    // Teacher sees only their own generated papers
    createdById: teacher.id,
    ...(filters.search ? { title: { contains: filters.search, mode: "insensitive" } } : {}),
    ...(paperStatus(filters.status) ? { status: paperStatus(filters.status) } : {}),
    ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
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
          select: { questions: { select: { id: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      title: row.title,
      totalMarks: row.totalMarks,
      passingMarks: row.passingMarks,
      duration: row.duration,
      setCount: row.setCount,
      status: row.status,
      generationMode: row.generationMode,
      createdAt: row.createdAt.toISOString(),
      subject: row.subject,
      createdBy: row.createdBy,
      _count: {
        sections: row.sections.length,
        totalQuestions: row.sections.reduce((sum, section) => sum + section.questions.length, 0),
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

export async function getPaperDetailForTeacher(
  teacher: MobileTeacher,
  paperId: string
): Promise<PaperDetailDTO | null> {
  const paper = await prisma.paper.findFirst({
    where: { id: paperId, schoolId: teacher.schoolId },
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
      createdBy: { select: { id: true, name: true, email: true } },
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
    ...paper,
    status: paper.status as PaperDetailDTO["status"],
    generationMode: paper.generationMode as PaperDetailDTO["generationMode"],
    pageConfig: paper.pageConfig ? normalizePageConfig(paper.pageConfig) : null,
    school: paper.school
      ? {
          ...paper.school,
          headerConfig: paper.school.headerConfig
            ? normalizeHeaderConfig(paper.school.headerConfig)
            : null,
        }
      : null,
    createdAt: paper.createdAt.toISOString(),
    updatedAt: paper.updatedAt.toISOString(),
  };
}

export async function getPaperForEditForTeacher(
  teacher: MobileTeacher,
  paperId: string
): Promise<WizardEditPaperDTO | null> {
  const paper = await prisma.paper.findFirst({
    where: { id: paperId, schoolId: teacher.schoolId },
    include: {
      headerTemplate: { select: { id: true, name: true } },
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
                  subject: { select: { id: true, name: true, code: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!paper) return null;

  const languages = new Set<string>();
  const questionsMap: Record<string, string[]> = {
    PHYSICS: [],
    CHEMISTRY: [],
    MATHEMATICS: [],
    BIOLOGY: [],
  };

  for (const section of paper.sections) {
    for (const sectionQuestion of section.questions) {
      const question = sectionQuestion.question;
      if (!question) continue;
      if (question.medium === "GUJARATI") languages.add("GUJARATI");
      if (question.medium === "ENGLISH") languages.add("ENGLISH");

      const subjectName = (question.subject?.name || "").toUpperCase();
      const subjectCode = (question.subject?.code || "").toUpperCase();
      const sectionTitle = (section.title || "").toUpperCase();

      let targetCode = "PHYSICS";
      if (
        subjectCode === "CHEMISTRY" ||
        subjectName.includes("CHEMIS") ||
        sectionTitle.includes("CHEMIS")
      ) {
        targetCode = "CHEMISTRY";
      } else if (
        subjectCode === "MATHEMATICS" ||
        subjectName.includes("MATH") ||
        sectionTitle.includes("MATH")
      ) {
        targetCode = "MATHEMATICS";
      } else if (
        subjectCode === "BIOLOGY" ||
        subjectName.includes("BIO") ||
        sectionTitle.includes("BIO")
      ) {
        targetCode = "BIOLOGY";
      } else if (
        subjectCode === "PHYSICS" ||
        subjectName.includes("PHYSIC") ||
        sectionTitle.includes("PHYSIC")
      ) {
        targetCode = "PHYSICS";
      } else {
        targetCode = subjectCode || "PHYSICS";
      }

      if (!questionsMap[targetCode]) questionsMap[targetCode] = [];
      if (!questionsMap[targetCode].includes(question.id)) {
        questionsMap[targetCode].push(question.id);
      }
    }
  }

  const rawPageConfig = (paper.pageConfig as Record<string, unknown> | null) ?? null;
  const storedWizardState = rawPageConfig?.wizardState as PaperWizardState | undefined;

  let examId: WizardEditPaperDTO["examId"] = "jee-main";
  if (
    storedWizardState?.examId &&
    ["jee-main", "jee-advanced", "neet", "gujcet", "custom"].includes(storedWizardState.examId)
  ) {
    examId = storedWizardState.examId;
  } else {
    const title = (paper.title || "").toLowerCase();
    if (title.includes("jee-advanced") || title.includes("jee advanced")) examId = "jee-advanced";
    else if (title.includes("neet")) examId = "neet";
    else if (title.includes("gujcet")) examId = "gujcet";
    else if (title.includes("custom")) examId = "custom";
  }

  const selectedLanguages =
    storedWizardState?.languages && storedWizardState.languages.length > 0
      ? storedWizardState.languages
      : languages.size > 0
        ? Array.from(languages)
        : ["ENGLISH"];

  const selectedMode = storedWizardState?.mode || "manual";

  let vidyadhishHeader = storedWizardState?.vidyadhishHeader;
  let headerStyle: "vidyadhish" | "simple" =
    storedWizardState?.headerStyle ??
    (paper.headerTemplateId || paper.headerConfig ? "simple" : "vidyadhish");

  if (!vidyadhishHeader && paper.headerConfig && typeof paper.headerConfig === "object") {
    const canvas = (paper.headerConfig as { canvas?: { blocks?: unknown[] } }).canvas;
    const tableBlock = canvas?.blocks?.find(
      (block): block is Record<string, unknown> =>
        Boolean(block) &&
        typeof block === "object" &&
        (block as { kind?: unknown }).kind === "vidyadhishTable"
    );
    if (tableBlock) {
      headerStyle = "vidyadhish";
      vidyadhishHeader = {
        schoolName: String(tableBlock.schoolName || "VIDYADHISH VIDYASANKUL"),
        examType: String(
          tableBlock.examType ||
            (examId === "neet" ? "NEET" : examId === "gujcet" ? "GUJCET" : "JEE-MAINS")
        ),
        session: String(tableBlock.session || "(Academic Session : 2026 - 2027)"),
        batch: String(tableBlock.batch || "RAGHAV"),
        className: String(tableBlock.className || "B1, B2"),
        testType: String(tableBlock.testType || "MINOR-6"),
        medium: String(
          tableBlock.medium ||
            (selectedLanguages.includes("GUJARATI") ? "GUJARATI MEDIUM" : "ENGLISH MEDIUM")
        ),
      };
    }
  }

  return {
    id: paper.id,
    title: paper.title,
    status: paper.status as WizardEditPaperDTO["status"],
    totalMarks: paper.totalMarks,
    duration: paper.duration,
    instructions: paper.instructions || "",
    schoolHeader: paper.schoolHeader,
    headerTemplateId: paper.headerTemplateId,
    pageConfig: paper.pageConfig ? normalizePageConfig(paper.pageConfig) : normalizePageConfig(null),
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
    headerConfig: paper.headerConfig ? normalizeHeaderConfig(paper.headerConfig) : null,
    customExamConfig: storedWizardState?.customExamConfig,
  };
}

// ============================================================
//  Save / delete
// ============================================================

export async function savePaperDraftForTeacher(
  teacher: MobileTeacher,
  input: SavePaperDraftInput
): Promise<{ success: boolean; paperId?: string; error?: string }> {
  const allQuestionIds = input.sections.flatMap((section) => section.questionIds);
  if (allQuestionIds.length === 0) {
    return { success: false, error: "Please select at least one question." };
  }

  if (input.paperId) {
    const existing = await prisma.paper.findFirst({
      where: { id: input.paperId, schoolId: teacher.schoolId },
      select: { id: true, status: true },
    });
    if (!existing) return { success: false, error: "Paper not found." };
    if (existing.status === "PUBLISHED") {
      return { success: false, error: "Published papers cannot be edited until unpublished." };
    }
  }

  const mySubjects = await assignedSubjectIds(teacher);
  const uniqueQuestionIds = [...new Set(allQuestionIds)];
  const questions = await prisma.question.findMany({
    where: {
      id: { in: uniqueQuestionIds },
      schoolId: teacher.schoolId,
      status: "APPROVED",
      isActive: true,
      subjectId: { in: mySubjects },
    },
    select: { id: true, marks: true, subjectId: true },
  });

  if (questions.length !== uniqueQuestionIds.length) {
    const found = new Set(questions.map((question) => question.id));
    const missing = uniqueQuestionIds.filter((id) => !found.has(id));
    return {
      success: false,
      error: `${missing.length} question(s) are unavailable or awaiting review. Refresh and try again.`,
    };
  }

  const marksMap = new Map(questions.map((question) => [question.id, question.marks]));
  const primarySubjectId = questions[0]?.subjectId ?? null;
  const normalizedSets = normalizeSetCount(input.setCount ?? input.wizardState?.setCount ?? 1);

  const template: { id: string | null; error?: string } =
    input.headerTemplateId === "vidyadhish"
      ? { id: null }
      : await resolveHeaderTemplateId(teacher.schoolId, input.headerTemplateId);
  if (template.error) return { success: false, error: template.error };

  const isVidyadhish =
    input.wizardState?.headerStyle === "vidyadhish" ||
    input.headerTemplateId === "vidyadhish";

  let finalHeaderConfig = input.headerConfig ?? null;
  if (!finalHeaderConfig && isVidyadhish) {
    finalHeaderConfig = buildVidyadhishHeaderConfig(defaultVidyadhishHeader(input));
  }

  const state = effectiveWizardState(input, isVidyadhish, template.id);
  const finalPageConfig = {
    ...(input.pageConfig || normalizePageConfig(null)),
    wizardState: state,
  };

  const duration =
    input.examId === "custom"
      ? input.wizardState?.customExamConfig?.durationMinutes || 180
      : input.examId === "neet"
        ? 200
        : 180;
  const totalMarks =
    input.totalMarks ?? questions.reduce((sum, question) => sum + question.marks, 0);

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        let paperId: string;

        if (input.paperId) {
          await tx.paper.update({
            where: { id: input.paperId },
            data: {
              title: input.title.trim() || `${input.examId.toUpperCase()} Exam Paper`,
              totalMarks,
              duration,
              instructions: input.instructions || null,
              schoolHeader: input.schoolHeader || null,
              headerTemplateId: template.id,
              headerConfig: finalHeaderConfig
                ? (finalHeaderConfig as unknown as Prisma.InputJsonValue)
                : Prisma.JsonNull,
              pageConfig: finalPageConfig as unknown as Prisma.InputJsonValue,
              setCount: normalizedSets,
              subjectId: primarySubjectId,
            },
          });
          await tx.paperSection.deleteMany({ where: { paperId: input.paperId } });
          paperId = input.paperId;
        } else {
          const created = await tx.paper.create({
            data: {
              title: input.title.trim() || `${input.examId.toUpperCase()} Exam Paper`,
              status: "DRAFT",
              generationMode: "MANUAL",
              totalMarks,
              duration,
              instructions: input.instructions || null,
              schoolHeader: input.schoolHeader || null,
              headerTemplateId: template.id,
              headerConfig: finalHeaderConfig
                ? (finalHeaderConfig as unknown as Prisma.InputJsonValue)
                : Prisma.JsonNull,
              pageConfig: finalPageConfig as unknown as Prisma.InputJsonValue,
              setCount: normalizedSets,
              schoolId: teacher.schoolId,
              createdById: teacher.id,
              subjectId: primarySubjectId,
            },
          });
          paperId = created.id;
        }

        for (let index = 0; index < input.sections.length; index++) {
          const section = input.sections[index];
          if (!section.questionIds || section.questionIds.length === 0) continue;

          const sectionMarks = section.questionIds.reduce(
            (sum, questionId) => sum + (marksMap.get(questionId) ?? 4),
            0
          );

          const createdSection = await tx.paperSection.create({
            data: {
              title: section.title || `Section ${String.fromCharCode(65 + index)}`,
              order: index,
              totalMarks: sectionMarks,
              paperId,
            },
          });

          await tx.paperSectionQuestion.createMany({
            data: section.questionIds.map((questionId, questionIndex) => ({
              order: questionIndex,
              sectionId: createdSection.id,
              questionId,
              marksOverride: marksMap.get(questionId) ?? null,
            })),
          });
        }

        return { paperId };
      },
      { maxWait: 15000, timeout: 60000 }
    );

    return { success: true, paperId: result.paperId };
  } catch (error) {
    console.error("savePaperDraftForTeacher failed", error);
    return { success: false, error: "Failed to save paper as draft." };
  }
}

export async function deletePaperForTeacher(
  teacher: MobileTeacher,
  paperId: string
): Promise<{ success: boolean; error?: string }> {
  const paper = await prisma.paper.findFirst({
    where: { id: paperId, schoolId: teacher.schoolId, createdById: teacher.id },
    select: { id: true },
  });
  if (!paper) return { success: false, error: "Paper not found." };

  try {
    await prisma.paper.delete({ where: { id: paperId } });
    return { success: true };
  } catch {
    return { success: false, error: "Could not delete paper." };
  }
}

export async function updatePaperStatusForTeacher(
  teacher: MobileTeacher,
  paperId: string,
  rawStatus: string
): Promise<{ success: boolean; status?: "DRAFT" | "PUBLISHED" | "ARCHIVED"; error?: string }> {
  const targetStatus = paperStatus(rawStatus);
  if (!targetStatus) {
    return { success: false, error: "Invalid status. Allowed values are DRAFT, PUBLISHED, ARCHIVED." };
  }

  const paper = await prisma.paper.findFirst({
    where: { id: paperId, schoolId: teacher.schoolId, createdById: teacher.id },
    select: {
      id: true,
      status: true,
      sections: {
        select: {
          questions: { select: { id: true } },
        },
      },
    },
  });

  if (!paper) {
    return { success: false, error: "Paper not found or you do not have permission to modify it." };
  }

  if (targetStatus === "PUBLISHED") {
    const totalQuestions = paper.sections.reduce((sum, s) => sum + s.questions.length, 0);
    if (paper.sections.length === 0 || totalQuestions === 0) {
      return { success: false, error: "Paper has no questions. Add questions before publishing." };
    }

    try {
      await prisma.paper.update({
        where: { id: paperId },
        data: {
          status: "PUBLISHED",
          publishedAt: new Date(),
        },
      });
      return { success: true, status: "PUBLISHED" };
    } catch {
      return { success: false, error: "Failed to publish paper." };
    }
  }

  if (targetStatus === "DRAFT") {
    try {
      await prisma.paper.update({
        where: { id: paperId },
        data: {
          status: "DRAFT",
        },
      });
      return { success: true, status: "DRAFT" };
    } catch {
      return { success: false, error: "Failed to unpublish paper." };
    }
  }

  if (targetStatus === "ARCHIVED") {
    try {
      await prisma.paper.update({
        where: { id: paperId },
        data: {
          status: "ARCHIVED",
        },
      });
      return { success: true, status: "ARCHIVED" };
    } catch {
      return { success: false, error: "Failed to archive paper." };
    }
  }

  return { success: false, error: "Unsupported status change." };
}

// ============================================================
//  Options, classes, templates, language counts
// ============================================================

export async function getPaperOptionsForTeacher(
  teacher: MobileTeacher,
  languages: string[],
  customExamConfig?: CustomExamConfig
): Promise<PaperOptionsDTO> {
  const mySubjects = await assignedSubjectIds(teacher);

  const classLevels = await prisma.classLevel.findMany({
    where: { schoolId: teacher.schoolId },
    orderBy: { order: "asc" },
    include: {
      subjects: {
        where: { id: { in: mySubjects } },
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

  const headerTemplates = await prisma.headerTemplate.findMany({
    where: { schoolId: teacher.schoolId },
    select: { id: true, name: true, kind: true, updatedAt: true },
    orderBy: [{ kind: "asc" }, { name: "asc" }],
  });

  const customSubjectFilter =
    customExamConfig?.subjectIds && customExamConfig.subjectIds.length > 0
      ? { subjectId: { in: customExamConfig.subjectIds } }
      : {};

  const baseWhere: Prisma.QuestionWhereInput = {
    schoolId: teacher.schoolId,
    status: "APPROVED",
    isActive: true,
    subjectId: { in: mySubjects },
    ...customSubjectFilter,
  };

  const [englishCount, gujaratiCount, bilingualCount] = await Promise.all([
    prisma.question.count({ where: { ...baseWhere, medium: "ENGLISH" } }),
    prisma.question.count({ where: { ...baseWhere, medium: "GUJARATI" } }),
    prisma.question.count({ where: { ...baseWhere, translationGroupId: { not: null } } }),
  ]);

  const hasEnglish = languages.includes("ENGLISH");
  const hasGujarati = languages.includes("GUJARATI");
  const totalForSelected =
    hasEnglish && hasGujarati ? bilingualCount : hasEnglish ? englishCount : hasGujarati ? gujaratiCount : 0;

  return {
    examPresets: EXAM_PRESETS,
    classes: classLevels
      .filter((classLevel) => classLevel.subjects.length > 0)
      .map((classLevel) => ({
        id: classLevel.id,
        name: classLevel.name,
        order: classLevel.order,
        subjects: classLevel.subjects.map((subject) => ({
          id: subject.id,
          name: subject.name,
          code: subject.code,
          medium: subject.medium,
          chaptersCount: subject._count.chapters,
          questionsCount: subject._count.questions,
        })),
      })),
    headerTemplates: headerTemplates.map((template) => ({
      id: template.id,
      name: template.name,
      kind: template.kind,
      updatedAt: template.updatedAt.toISOString(),
    })),
    languageCounts: {
      englishCount,
      gujaratiCount,
      totalForSelected,
    },
  };
}

// ============================================================
//  Taxonomy
// ============================================================

export async function getPaperTaxonomyForTeacher(
  teacher: MobileTeacher,
  params: { examId?: string; languages: string[]; customExamConfig?: CustomExamConfig }
): Promise<ExamSubjectTaxonomyDTO[]> {
  const examId = params.examId ?? "jee-main";
  const isGujarati = params.languages.includes("GUJARATI");
  const preferredMedium: "GUJARATI" | "ENGLISH" = isGujarati ? "GUJARATI" : "ENGLISH";
  const mySubjects = await assignedSubjectIds(teacher);

  if (examId === "custom") {
    const customConfig = params.customExamConfig;
    const marksPerQuestion =
      customConfig?.marksPerQuestion && customConfig.marksPerQuestion > 0
        ? customConfig.marksPerQuestion
        : 1;

    const subjectFilter: Prisma.SubjectWhereInput = {
      schoolId: teacher.schoolId,
      id: { in: mySubjects },
      ...(customConfig?.subjectIds && customConfig.subjectIds.length > 0
        ? { id: { in: customConfig.subjectIds.filter((id) => mySubjects.includes(id)) } }
        : {}),
      ...(customConfig?.classLevelId ? { classLevelId: customConfig.classLevelId } : {}),
    };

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

    const groups = new Map<string, ExamSubjectTaxonomyDTO>();

    for (const subject of matchingSubjects) {
      const code = (subject.code || subject.name.toUpperCase().replace(/\s+/g, "_")).toUpperCase();
      const group =
        groups.get(code) ??
        {
          code,
          title: subject.name,
          englishName: subject.name,
          marksPerQuestion,
          standards: [],
        };
      groups.set(code, group);

      const classLevelId = subject.classLevelId;
      const classLevelName = subject.classLevel?.name || "Class";
      let standard = group.standards.find((item) => item.classLevelId === classLevelId);
      if (!standard) {
        standard = {
          classLevelId,
          classLevelName,
          subjectId: subject.id,
          subjectName: subject.name,
          chapters: [],
        };
        group.standards.push(standard);
      }

      for (const chapter of subject.chapters) {
        if (!standard.chapters.some((item) => item.name.toLowerCase() === chapter.name.toLowerCase())) {
          standard.chapters.push({
            id: chapter.id,
            name: chapter.name,
            order: chapter.order,
            questionCount: chapter._count.questions,
            topics: chapter.topics.map((topic) => ({
              id: topic.id,
              name: topic.name,
              order: topic.order,
              questionCount: topic._count.questions,
            })),
          });
        }
      }
    }

    return [...groups.values()].map((group) => ({
      ...group,
      standards: group.standards.filter((standard) => standard.chapters.length > 0),
    }));
  }

  const subjectDefs =
    examId === "neet"
      ? [
          { code: "PHYSICS", englishName: "Physics", gujaratiName: "ભૌતિક વિજ્ઞાન", marks: 4 },
          { code: "CHEMISTRY", englishName: "Chemistry", gujaratiName: "રસાયણ વિજ્ઞાન", marks: 4 },
          { code: "BIOLOGY", englishName: "Biology", gujaratiName: "જીવવિજ્ઞાન", marks: 4 },
        ]
      : examId === "gujcet"
        ? [
            { code: "PHYSICS", englishName: "Physics", gujaratiName: "ભૌતિક વિજ્ઞાન", marks: 1 },
            { code: "CHEMISTRY", englishName: "Chemistry", gujaratiName: "રસાયણ વિજ્ઞાન", marks: 1 },
            { code: "MATHEMATICS", englishName: "Mathematics", gujaratiName: "ગણિત", marks: 1 },
          ]
        : [
            { code: "PHYSICS", englishName: "Physics", gujaratiName: "ભૌતિક વિજ્ઞાન", marks: 4 },
            { code: "CHEMISTRY", englishName: "Chemistry", gujaratiName: "રસાયણ વિજ્ઞાન", marks: 4 },
            { code: "MATHEMATICS", englishName: "Mathematics", gujaratiName: "ગણિત", marks: 4 },
          ];

  const subjectCodes = subjectDefs.map((subject) => subject.code);
  const classLevels = await prisma.classLevel.findMany({
    where: { schoolId: teacher.schoolId },
    orderBy: { order: "asc" },
    include: {
      subjects: {
        where: {
          code: { in: subjectCodes },
          medium: preferredMedium,
          id: { in: mySubjects },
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

  return subjectDefs.map((definition) => {
    const title = isGujarati
      ? `${definition.gujaratiName} (${definition.englishName})`
      : definition.englishName;
    const standards: SubjectStandardDTO[] = [];

    for (const classLevel of classLevels) {
      const subject = classLevel.subjects.find((item) => item.code === definition.code);
      if (subject && subject.chapters.length > 0) {
        standards.push({
          classLevelId: classLevel.id,
          classLevelName: classLevel.name,
          subjectId: subject.id,
          subjectName: subject.name,
          chapters: subject.chapters.map((chapter) => ({
            id: chapter.id,
            name: chapter.name,
            order: chapter.order,
            questionCount: chapter._count.questions,
            topics: chapter.topics.map((topic) => ({
              id: topic.id,
              name: topic.name,
              order: topic.order,
              questionCount: topic._count.questions,
            })),
          })),
        });
      }
    }

    return {
      code: definition.code,
      title,
      englishName: definition.englishName,
      marksPerQuestion: definition.marks,
      standards,
    };
  });
}

// ============================================================
//  Question picker & preview
// ============================================================

export async function getPaperQuestionsForTeacher(
  teacher: MobileTeacher,
  params: {
    chapterId: string;
    topicId?: string;
    topicIds?: string[] | string;
    medium?: Medium;
    questionType?: QuestionType;
    difficulty?: DifficultyLevel;
    search?: string;
    page?: number;
    pageSize?: number;
  }
): Promise<PaperQuestionPageDTO> {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(params.pageSize) || 50));
  const mySubjects = await assignedSubjectIds(teacher);

  const topicIdsList: string[] = [];
  if (Array.isArray(params.topicIds)) {
    topicIdsList.push(...params.topicIds.filter(Boolean));
  } else if (typeof params.topicIds === "string" && params.topicIds.trim().length > 0) {
    topicIdsList.push(
      ...params.topicIds
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    );
  } else if (params.topicId) {
    topicIdsList.push(params.topicId.trim());
  }

  const where: Prisma.QuestionWhereInput = {
    schoolId: teacher.schoolId,
    chapterId: params.chapterId,
    status: "APPROVED",
    isActive: true,
    subjectId: { in: mySubjects },
    ...(topicIdsList.length > 0 ? { topicId: { in: topicIdsList } } : {}),
    ...(params.medium ? { medium: params.medium } : {}),
    ...(params.questionType ? { questionType: params.questionType } : {}),
    ...(params.difficulty ? { difficulty: params.difficulty } : {}),
    ...(params.search
      ? {
          OR: [
            { questionText: { contains: params.search, mode: "insensitive" } },
            { code: { contains: params.search.replace(/^#/, "") } },
          ],
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.question.count({ where }),
    prisma.question.findMany({
      where,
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
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      code: row.code,
      questionText: row.questionText,
      questionType: row.questionType,
      difficulty: row.difficulty,
      marks: row.marks,
      options: row.options,
      answerKey: row.answerKey,
      explanation: row.explanation,
      chapterId: row.chapterId,
      topicId: row.topicId,
      chapterName: row.chapter?.name ?? null,
      topicName: row.topic?.name ?? null,
    })),
    meta: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function getSelectedQuestionDetailsForTeacher(
  teacher: MobileTeacher,
  questionIds: string[],
  currentPaperId?: string
): Promise<QuestionReviewDetailDTO[]> {
  if (questionIds.length === 0) return [];
  const mySubjects = await assignedSubjectIds(teacher);

  const questions = await prisma.question.findMany({
    where: {
      id: { in: questionIds },
      schoolId: teacher.schoolId,
      subjectId: { in: mySubjects },
    },
    include: {
      subject: { select: { id: true, name: true, code: true } },
      chapter: { select: { id: true, name: true } },
      topic: { select: { id: true, name: true } },
      paperSections: {
        select: {
          section: {
            select: {
              paper: { select: { id: true, title: true, status: true, createdAt: true } },
            },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return questions.map((question) => {
    const papers = new Map<string, QuestionPaperUsageDTO>();
    for (const sectionQuestion of question.paperSections) {
      const paper = sectionQuestion.section?.paper;
      if (!paper || (currentPaperId && paper.id === currentPaperId)) continue;
      if (!papers.has(paper.id)) {
        papers.set(paper.id, {
          paperId: paper.id,
          paperTitle: paper.title,
          createdAt: paper.createdAt.toISOString(),
          status: paper.status,
        });
      }
    }

    const previousPapers = [...papers.values()];
    return {
      id: question.id,
      code: question.code,
      questionText: question.questionText,
      questionType: question.questionType,
      difficulty: question.difficulty,
      marks: question.marks,
      options: question.options,
      answerKey: question.answerKey,
      explanation: question.explanation,
      subjectId: question.subjectId,
      subjectName: question.subject.name,
      subjectCode: question.subject.code || undefined,
      chapterId: question.chapterId,
      chapterName: question.chapter?.name ?? null,
      topicId: question.topicId,
      topicName: question.topic?.name ?? null,
      previousPaperCount: previousPapers.length,
      previousPapers,
    };
  });
}

export async function getReplacementQuestionsForTeacher(
  teacher: MobileTeacher,
  params: { questionId: string; excludeQuestionIds: string[]; currentPaperId?: string }
): Promise<{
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
  const mySubjects = await assignedSubjectIds(teacher);
  const current = await prisma.question.findFirst({
    where: {
      id: params.questionId,
      schoolId: teacher.schoolId,
      subjectId: { in: mySubjects },
    },
    include: {
      subject: { select: { id: true, name: true } },
      chapter: { select: { id: true, name: true } },
      topic: { select: { id: true, name: true } },
    },
  });

  if (!current) return { success: false, error: "Question not found." };

  const excluded = [...new Set([params.questionId, ...(params.excludeQuestionIds || [])])];
  const paperInclude = {
    paperSections: {
      select: {
        section: {
          select: {
            paper: { select: { id: true, title: true, status: true, createdAt: true } },
          },
        },
      },
    },
  };

  let candidates = await prisma.question.findMany({
    where: {
      schoolId: teacher.schoolId,
      id: { notIn: excluded },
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

  if (candidates.length < 6 && current.chapterId) {
    const existing = new Set(candidates.map((candidate) => candidate.id));
    const extra = await prisma.question.findMany({
      where: {
        schoolId: teacher.schoolId,
        id: { notIn: [...excluded, ...existing] },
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
    questions: candidates.map((question) => {
      const papers = new Map<string, QuestionPaperUsageDTO>();
      for (const sectionQuestion of question.paperSections) {
        const paper = sectionQuestion.section?.paper;
        if (!paper || (params.currentPaperId && paper.id === params.currentPaperId)) continue;
        if (!papers.has(paper.id)) {
          papers.set(paper.id, {
            paperId: paper.id,
            paperTitle: paper.title,
            createdAt: paper.createdAt.toISOString(),
            status: paper.status,
          });
        }
      }
      const previousPapers = [...papers.values()];
      return {
        id: question.id,
        code: question.code,
        questionText: question.questionText,
        questionType: question.questionType,
        difficulty: question.difficulty,
        marks: question.marks,
        options: question.options,
        answerKey: question.answerKey,
        explanation: question.explanation,
        subjectName: question.subject.name,
        chapterName: question.chapter?.name ?? "Chapter",
        topicName: question.topic?.name ?? null,
        previousPaperCount: previousPapers.length,
        previousPapers,
      };
    }),
  };
}

export async function convertQuestionTypeForTeacher(
  teacher: MobileTeacher,
  input: { questionId: string; targetType: "NUMERIC" | "MCQ"; customAnswerKey?: string }
): Promise<{ success: boolean; question?: QuestionReviewDetailDTO; error?: string }> {
  const mySubjects = await assignedSubjectIds(teacher);
  const question = await prisma.question.findFirst({
    where: {
      id: input.questionId,
      schoolId: teacher.schoolId,
      subjectId: { in: mySubjects },
    },
    include: {
      subject: { select: { id: true, name: true, code: true } },
      chapter: { select: { id: true, name: true } },
      topic: { select: { id: true, name: true } },
    },
  });

  if (!question) return { success: false, error: "Question not found." };

  try {
    let newAnswerKey = input.customAnswerKey?.trim();
    if (input.targetType === "NUMERIC") {
      if (!newAnswerKey) {
        const options = parseMcqOptions(question.options);
        const correctChoice =
          options.find((option) => option.isCorrect) ||
          options.find((option) => option.label.toUpperCase() === (question.answerKey || "").toUpperCase());
        newAnswerKey = correctChoice
          ? correctChoice.text.replace(/^[+-]?\s*/, "").trim()
          : question.answerKey || "";
      }
      await prisma.question.update({
        where: { id: question.id },
        data: { questionType: "NUMERIC", answerKey: newAnswerKey },
      });
    } else {
      const options = parseMcqOptions(question.options);
      let newOptions = question.options;
      let answerKey = "A";
      if (!options || options.length === 0) {
        newOptions = [
          { label: "A", text: question.answerKey || "10", isCorrect: true },
          { label: "B", text: "20", isCorrect: false },
          { label: "C", text: "30", isCorrect: false },
          { label: "D", text: "40", isCorrect: false },
        ];
      } else if (!options.some((option) => option.isCorrect)) {
        options[0].isCorrect = true;
        newOptions = options;
        answerKey = options[0].label;
      } else {
        answerKey = options.find((option) => option.isCorrect)?.label || "A";
      }
      await prisma.question.update({
        where: { id: question.id },
        data: {
          questionType: "MCQ",
          options: newOptions as unknown as Prisma.InputJsonValue,
          answerKey,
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
  } catch (error) {
    console.error("convertQuestionTypeForTeacher failed", error);
    return { success: false, error: "Failed to convert question type." };
  }
}

export async function sampleRandomQuestionsForTeacher(
  teacher: MobileTeacher,
  input: {
    languages: string[];
    subjectSelections: Record<
      string,
      { chapterIds: string[]; topicIds: string[]; questionCount: number }
    >;
  }
): Promise<{
  success: boolean;
  selectedQuestionsMap: Record<string, string[]>;
  totalPicked: number;
  error?: string;
}> {
  const preferredMedium: "GUJARATI" | "ENGLISH" = input.languages.includes("GUJARATI")
    ? "GUJARATI"
    : "ENGLISH";
  const mySubjects = await assignedSubjectIds(teacher);
  const selectedQuestionsMap: Record<string, string[]> = {};
  let totalPicked = 0;

  try {
    for (const [subjectCode, config] of Object.entries(input.subjectSelections)) {
      if (config.questionCount <= 0) continue;
      if (config.chapterIds.length === 0 && config.topicIds.length === 0) continue;

      const orConditions: Prisma.QuestionWhereInput[] = [];
      if (config.topicIds.length > 0) orConditions.push({ topicId: { in: config.topicIds } });
      if (config.chapterIds.length > 0) orConditions.push({ chapterId: { in: config.chapterIds } });

      const candidates = await prisma.question.findMany({
        where: {
          schoolId: teacher.schoolId,
          status: "APPROVED",
          isActive: true,
          medium: preferredMedium,
          subjectId: { in: mySubjects },
          OR: orConditions,
        },
        select: { id: true },
      });

      const shuffled = [...candidates];
      for (let index = shuffled.length - 1; index > 0; index--) {
        const randomIndex = Math.floor(Math.random() * (index + 1));
        [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
      }
      const picked = shuffled.slice(0, config.questionCount).map((question) => question.id);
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

    return { success: true, selectedQuestionsMap, totalPicked };
  } catch (error) {
    console.error("sampleRandomQuestionsForTeacher failed", error);
    return {
      success: false,
      selectedQuestionsMap: {},
      totalPicked: 0,
      error: "Failed to randomly select questions.",
    };
  }
}
