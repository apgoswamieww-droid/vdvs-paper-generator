import type {
  BloomLevel,
  CaseStudyFormat,
  DifficultyLevel,
  Medium,
  Prisma,
  QuestionStatus,
  QuestionType,
} from "@prisma/client";

import type { MobileTeacher } from "@/lib/mobile-api";
import prisma from "@/lib/prisma";
import { questionScopeFor, teacherSubjectIds } from "@/lib/question-scope";
import type { QuestionFilterInput } from "@/lib/validations";

export type TeacherQuestionSubjectDTO = {
  id: string;
  name: string;
  code: string | null;
};

export type TeacherQuestionListDTO = {
  id: string;
  code: string;
  questionText: string;
  questionType: QuestionType;
  difficulty: DifficultyLevel;
  medium: Medium;
  bloomLevel: BloomLevel | null;
  marks: number;
  tags: string[];
  previousYearTag: string | null;
  createdAt: string;
  status: QuestionStatus;
  createdByAi: boolean;
  linked: boolean;
  subject: TeacherQuestionSubjectDTO | null;
  chapter: { id: string; name: string } | null;
  topic: { id: string; name: string } | null;
};

export type TeacherQuestionDetailDTO = TeacherQuestionListDTO & {
  options: unknown;
  answerKey: string | null;
  explanation: string | null;
  caseStudyFormat: CaseStudyFormat | null;
  imageUrl: string | null;
  examYear: string | null;
  className: string | null;
  assignedTeacherId: string | null;
  translationGroupId: string | null;
  isActive: boolean;
  updatedAt: string;
};

export type TeacherQuestionFiltersDTO = {
  subjects: {
    id: string;
    name: string;
    code: string | null;
    medium: Medium;
    classLevel: { id: string; name: string };
    chapters: {
      id: string;
      name: string;
      topics: { id: string; name: string }[];
    }[];
  }[];
  mediums: { value: Medium; label: string }[];
  questionTypes: { value: QuestionType; label: string }[];
  difficulties: { value: DifficultyLevel; label: string }[];
  bloomLevels: { value: BloomLevel; label: string }[];
};

const QUESTION_LIST_SELECT = {
  id: true,
  code: true,
  questionText: true,
  questionType: true,
  difficulty: true,
  medium: true,
  bloomLevel: true,
  marks: true,
  tags: true,
  previousYearTag: true,
  createdAt: true,
  status: true,
  createdByAi: true,
  translationGroupId: true,
  subject: { select: { id: true, name: true, code: true } },
  chapter: { select: { id: true, name: true } },
  topic: { select: { id: true, name: true } },
} as const;

const QUESTION_DETAIL_SELECT = {
  ...QUESTION_LIST_SELECT,
  options: true,
  answerKey: true,
  explanation: true,
  caseStudyFormat: true,
  imageUrl: true,
  examYear: true,
  assignedTeacherId: true,
  isActive: true,
  updatedAt: true,
  subject: {
    select: {
      id: true,
      name: true,
      code: true,
      classLevel: { select: { name: true } },
    },
  },
} as const;

type QuestionListRow = {
  id: string;
  code: string;
  questionText: string;
  questionType: QuestionType;
  difficulty: DifficultyLevel;
  medium: Medium;
  bloomLevel: BloomLevel | null;
  marks: number;
  tags: string[];
  previousYearTag: string | null;
  createdAt: Date;
  status: QuestionStatus;
  createdByAi: boolean;
  translationGroupId: string | null;
  subject: TeacherQuestionSubjectDTO | null;
  chapter: { id: string; name: string } | null;
  topic: { id: string; name: string } | null;
};

const MEDIUM_OPTIONS: { value: Medium; label: string }[] = [
  { value: "ENGLISH", label: "English" },
  { value: "GUJARATI", label: "Gujarati" },
  { value: "HINDI", label: "Hindi" },
];

const QUESTION_TYPE_OPTIONS: { value: QuestionType; label: string }[] = [
  { value: "MCQ", label: "Multiple choice" },
  { value: "SHORT_ANSWER", label: "Short answer" },
  { value: "LONG_ANSWER", label: "Long answer" },
  { value: "TRUE_FALSE", label: "True / false" },
  { value: "FILL_IN_THE_BLANK", label: "Fill in the blank" },
  { value: "MATCH_THE_FOLLOWING", label: "Match the following" },
  { value: "CASE_STUDY", label: "Case study" },
  { value: "NUMERIC", label: "Numeric" },
];

const DIFFICULTY_OPTIONS: { value: DifficultyLevel; label: string }[] = [
  { value: "EASY", label: "Easy" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HARD", label: "Hard" },
];

const BLOOM_OPTIONS: { value: BloomLevel; label: string }[] = [
  { value: "REMEMBER", label: "Remember" },
  { value: "UNDERSTAND", label: "Understand" },
  { value: "APPLY", label: "Apply" },
  { value: "ANALYZE", label: "Analyze" },
  { value: "EVALUATE", label: "Evaluate" },
  { value: "CREATE", label: "Create" },
];

async function linkedQuestionIds(
  schoolId: string,
  rows: QuestionListRow[]
): Promise<Set<string>> {
  const groupIds = [
    ...new Set(
      rows
        .map((row) => row.translationGroupId)
        .filter((group): group is string => Boolean(group))
    ),
  ];
  if (groupIds.length === 0) {
    return new Set();
  }

  const partners = await prisma.question.findMany({
    where: {
      schoolId,
      translationGroupId: { in: groupIds },
      id: { notIn: rows.map((row) => row.id) },
    },
    select: { translationGroupId: true, medium: true },
  });

  const mediumsByGroup = new Map<string, Set<Medium>>();
  for (const row of rows) {
    if (!row.translationGroupId) continue;
    const mediums = mediumsByGroup.get(row.translationGroupId) ?? new Set<Medium>();
    mediums.add(row.medium);
    mediumsByGroup.set(row.translationGroupId, mediums);
  }
  for (const partner of partners) {
    if (!partner.translationGroupId) continue;
    const mediums = mediumsByGroup.get(partner.translationGroupId) ?? new Set<Medium>();
    mediums.add(partner.medium);
    mediumsByGroup.set(partner.translationGroupId, mediums);
  }

  return new Set(
    rows
      .filter((row) => {
        if (!row.translationGroupId) return false;
        return [...(mediumsByGroup.get(row.translationGroupId) ?? [])].some(
          (medium) => medium !== row.medium
        );
      })
      .map((row) => row.id)
  );
}

function toListDTO(row: QuestionListRow, linked: boolean): TeacherQuestionListDTO {
  return {
    id: row.id,
    code: row.code,
    questionText: row.questionText,
    questionType: row.questionType,
    difficulty: row.difficulty,
    medium: row.medium,
    bloomLevel: row.bloomLevel,
    marks: row.marks,
    tags: row.tags,
    previousYearTag: row.previousYearTag,
    createdAt: row.createdAt.toISOString(),
    status: row.status,
    createdByAi: row.createdByAi,
    linked,
    subject: row.subject,
    chapter: row.chapter,
    topic: row.topic,
  };
}

export async function listTeacherQuestions(
  teacher: MobileTeacher,
  filters: QuestionFilterInput
): Promise<{
  items: TeacherQuestionListDTO[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}> {
  const scope = await questionScopeFor({ role: "TEACHER", id: teacher.id });
  const codeTerm = (filters.search ?? "").replace(/^#/, "");
  const where: Prisma.QuestionWhereInput = {
    schoolId: teacher.schoolId,
    AND: [scope],
    ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
    ...(filters.chapterId ? { chapterId: filters.chapterId } : {}),
    ...(filters.topicId ? { topicId: filters.topicId } : {}),
    ...(filters.questionType ? { questionType: filters.questionType } : {}),
    ...(filters.difficulty ? { difficulty: filters.difficulty } : {}),
    ...(filters.medium ? { medium: filters.medium } : {}),
    ...(filters.bloomLevel ? { bloomLevel: filters.bloomLevel } : {}),
    ...(filters.previousYearTag
      ? { previousYearTag: { contains: filters.previousYearTag } }
      : {}),
    ...(filters.search
      ? {
          OR: [
            ...(codeTerm ? [{ code: { contains: codeTerm } }] : []),
            { questionText: { contains: filters.search } },
            { explanation: { contains: filters.search } },
            { tags: { has: filters.search } },
            { previousYearTag: { contains: filters.search } },
          ],
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.question.count({ where }),
    prisma.question.findMany({
      where,
      select: QUESTION_LIST_SELECT,
      orderBy: { createdAt: "desc" },
      skip: (filters.page - 1) * filters.pageSize,
      take: filters.pageSize,
    }),
  ]);

  const linkedIds = await linkedQuestionIds(teacher.schoolId, rows);
  return {
    items: rows.map((row) => toListDTO(row, linkedIds.has(row.id))),
    meta: {
      page: filters.page,
      pageSize: filters.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / filters.pageSize)),
    },
  };
}

export async function getTeacherQuestionById(
  teacher: MobileTeacher,
  questionId: string
): Promise<TeacherQuestionDetailDTO | null> {
  const scope = await questionScopeFor({ role: "TEACHER", id: teacher.id });
  const question = await prisma.question.findFirst({
    where: {
      id: questionId,
      schoolId: teacher.schoolId,
      AND: [scope],
    },
    select: QUESTION_DETAIL_SELECT,
  });

  if (!question) {
    return null;
  }

  const listRow: QuestionListRow = {
    ...question,
    subject: question.subject
      ? {
          id: question.subject.id,
          name: question.subject.name,
          code: question.subject.code,
        }
      : null,
  };
  const linkedIds = await linkedQuestionIds(teacher.schoolId, [listRow]);

  return {
    ...toListDTO(listRow, linkedIds.has(listRow.id)),
    options: question.options,
    answerKey: question.answerKey,
    explanation: question.explanation,
    caseStudyFormat: question.caseStudyFormat,
    imageUrl: question.imageUrl,
    examYear: question.examYear,
    className: question.subject?.classLevel?.name ?? null,
    assignedTeacherId: question.assignedTeacherId,
    translationGroupId: question.translationGroupId,
    isActive: question.isActive,
    updatedAt: question.updatedAt.toISOString(),
  };
}

export type TeacherReviewQueueQuery = Pick<
  QuestionFilterInput,
  "search" | "page" | "pageSize"
>;

export async function listTeacherReviewQueue(
  teacher: MobileTeacher,
  query: TeacherReviewQueueQuery
): Promise<{
  items: TeacherQuestionListDTO[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}> {
  const codeTerm = (query.search ?? "").replace(/^#/, "");
  const mySubjects = await teacherSubjectIds(teacher.id);

  const assignmentFilter: Prisma.QuestionWhereInput =
    mySubjects.length > 0
      ? {
          OR: [
            { assignedTeacherId: teacher.id },
            { assignedTeacherId: null, subjectId: { in: mySubjects } },
          ],
        }
      : {
          OR: [{ assignedTeacherId: teacher.id }, { assignedTeacherId: null }],
        };

  const where: Prisma.QuestionWhereInput = {
    schoolId: teacher.schoolId,
    status: "PENDING",
    ...assignmentFilter,
    ...(query.search
      ? {
          OR: [
            ...(codeTerm ? [{ code: { contains: codeTerm } }] : []),
            { questionText: { contains: query.search } },
            { explanation: { contains: query.search } },
            { tags: { has: query.search } },
            { previousYearTag: { contains: query.search } },
          ],
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.question.count({ where }),
    prisma.question.findMany({
      where,
      select: QUESTION_LIST_SELECT,
      orderBy: { createdAt: "asc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);

  const linkedIds = await linkedQuestionIds(teacher.schoolId, rows);
  return {
    items: rows.map((row) => toListDTO(row, linkedIds.has(row.id))),
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function getTeacherReviewQuestionById(
  teacher: MobileTeacher,
  questionId: string
): Promise<TeacherQuestionDetailDTO | null> {
  const mySubjects = await teacherSubjectIds(teacher.id);

  const assignmentFilter: Prisma.QuestionWhereInput =
    mySubjects.length > 0
      ? {
          OR: [
            { assignedTeacherId: teacher.id },
            { assignedTeacherId: null, subjectId: { in: mySubjects } },
          ],
        }
      : {
          OR: [{ assignedTeacherId: teacher.id }, { assignedTeacherId: null }],
        };

  const question = await prisma.question.findFirst({
    where: {
      id: questionId,
      schoolId: teacher.schoolId,
      status: "PENDING",
      ...assignmentFilter,
    },
    select: QUESTION_DETAIL_SELECT,
  });
  if (!question) {
    return null;
  }

  const listRow: QuestionListRow = {
    ...question,
    subject: question.subject
      ? {
          id: question.subject.id,
          name: question.subject.name,
          code: question.subject.code,
        }
      : null,
  };
  const linkedIds = await linkedQuestionIds(teacher.schoolId, [listRow]);

  return {
    ...toListDTO(listRow, linkedIds.has(listRow.id)),
    options: question.options,
    answerKey: question.answerKey,
    explanation: question.explanation,
    caseStudyFormat: question.caseStudyFormat,
    imageUrl: question.imageUrl,
    examYear: question.examYear,
    className: question.subject?.classLevel?.name ?? null,
    assignedTeacherId: question.assignedTeacherId,
    translationGroupId: question.translationGroupId,
    isActive: question.isActive,
    updatedAt: question.updatedAt.toISOString(),
  };
}

export async function getTeacherQuestionFilters(
  teacher: MobileTeacher
): Promise<TeacherQuestionFiltersDTO> {
  const rows = await prisma.teacherSubject.findMany({
    where: {
      teacherId: teacher.id,
      subject: { schoolId: teacher.schoolId },
    },
    select: {
      subject: {
        select: {
          id: true,
          name: true,
          code: true,
          medium: true,
          classLevel: { select: { id: true, name: true } },
          chapters: {
            orderBy: [{ order: "asc" }, { name: "asc" }],
            select: {
              id: true,
              name: true,
              topics: {
                orderBy: [{ order: "asc" }, { name: "asc" }],
                select: { id: true, name: true },
              },
            },
          },
        },
      },
    },
  });

  const subjects = rows
    .map((row) => row.subject)
    .sort((a, b) => {
      const classOrder = a.classLevel.name.localeCompare(b.classLevel.name);
      return classOrder !== 0 ? classOrder : a.name.localeCompare(b.name);
    });
  const availableMediums = new Set(subjects.map((subject) => subject.medium));

  return {
    subjects,
    mediums: MEDIUM_OPTIONS.filter((option) => availableMediums.has(option.value)),
    questionTypes: QUESTION_TYPE_OPTIONS,
    difficulties: DIFFICULTY_OPTIONS,
    bloomLevels: BLOOM_OPTIONS,
  };
}
