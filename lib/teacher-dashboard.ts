import type { MobileTeacher } from "@/lib/mobile-api";
import prisma from "@/lib/prisma";

export type TeacherDashboardPaperStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export type TeacherDashboardAssignmentStatus = "SCHEDULED" | "ACTIVE" | "CLOSED";
export type TeacherDashboardAssignmentType = "EXAM" | "HOMEWORK";

export type TeacherDashboardPayload = {
  teacher: {
    name: string;
    email: string;
    schoolName: string;
    schoolSlug: string;
  };
  stats: {
    myPapers: number;
    bankQuestions: number;
    pendingReview: number;
    activeAssignments: number;
  };
  attention: {
    pendingReview: number;
    ungradedSubmissions: number;
  };
  recentPapers: {
    id: string;
    title: string;
    status: TeacherDashboardPaperStatus;
    subjectName: string;
    totalMarks: number;
    createdAt: string;
  }[];
  assignments: {
    id: string;
    title: string;
    paperTitle: string;
    className: string;
    type: TeacherDashboardAssignmentType;
    status: TeacherDashboardAssignmentStatus;
    startTime: string;
    endTime: string;
    submittedCount: number;
    totalSubmissions: number;
  }[];
  subjects: {
    id: string;
    name: string;
    className: string;
    questionCount: number;
    paperCount: number;
  }[];
  generatedAt: string;
};

export async function getTeacherDashboard(
  teacher: MobileTeacher
): Promise<TeacherDashboardPayload> {
  const subjectRows = await prisma.teacherSubject.findMany({
    where: { teacherId: teacher.id },
    select: {
      subject: {
        select: {
          id: true,
          name: true,
          classLevel: { select: { name: true } },
        },
      },
    },
  });

  const subjectIds = subjectRows.map((row) => row.subject.id);
  const questionScope = {
    schoolId: teacher.schoolId,
    subjectId: { in: subjectIds },
    OR: [{ status: "APPROVED" as const }, { assignedTeacherId: teacher.id }],
  };

  const [
    myPapers,
    bankQuestions,
    pendingReview,
    activeAssignments,
    ungradedSubmissions,
    recentPapers,
    assignments,
    questionCounts,
    paperCounts,
  ] = await Promise.all([
    prisma.paper.count({
      where: { schoolId: teacher.schoolId, createdById: teacher.id },
    }),
    prisma.question.count({ where: questionScope }),
    prisma.question.count({
      where: {
        schoolId: teacher.schoolId,
        status: "PENDING",
        assignedTeacherId: teacher.id,
      },
    }),
    prisma.paperAssignment.count({
      where: {
        schoolId: teacher.schoolId,
        createdById: teacher.id,
        status: "ACTIVE",
      },
    }),
    prisma.studentSubmission.count({
      where: {
        assignment: { schoolId: teacher.schoolId, createdById: teacher.id },
        status: { in: ["SUBMITTED", "AUTO_SUBMITTED"] },
        gradedAt: null,
      },
    }),
    prisma.paper.findMany({
      where: { schoolId: teacher.schoolId, createdById: teacher.id },
      orderBy: { createdAt: "desc" },
      take: 4,
      select: {
        id: true,
        title: true,
        status: true,
        totalMarks: true,
        createdAt: true,
        subject: { select: { name: true } },
      },
    }),
    prisma.paperAssignment.findMany({
      where: {
        schoolId: teacher.schoolId,
        createdById: teacher.id,
        status: { in: ["ACTIVE", "SCHEDULED"] },
      },
      orderBy: { startTime: "asc" },
      take: 3,
      select: {
        id: true,
        title: true,
        type: true,
        status: true,
        startTime: true,
        endTime: true,
        paper: { select: { title: true } },
        classLevel: { select: { name: true } },
        submissions: { select: { status: true } },
      },
    }),
    subjectIds.length
      ? prisma.question.groupBy({
          by: ["subjectId"],
          where: { schoolId: teacher.schoolId, subjectId: { in: subjectIds } },
          _count: { _all: true },
        })
      : Promise.resolve([] as { subjectId: string; _count: { _all: number } }[]),
    subjectIds.length
      ? prisma.paper.groupBy({
          by: ["subjectId"],
          where: { schoolId: teacher.schoolId, subjectId: { in: subjectIds } },
          _count: { _all: true },
        })
      : Promise.resolve([] as { subjectId: string | null; _count: { _all: number } }[]),
  ]);

  const questionCountBySubject = new Map(
    questionCounts.map((row) => [row.subjectId, row._count._all])
  );
  const paperCountBySubject = new Map(
    paperCounts
      .filter((row): row is { subjectId: string; _count: { _all: number } } =>
        Boolean(row.subjectId)
      )
      .map((row) => [row.subjectId, row._count._all])
  );

  return {
    teacher: {
      name: teacher.name,
      email: teacher.email,
      schoolName: teacher.schoolName,
      schoolSlug: teacher.schoolSlug,
    },
    stats: {
      myPapers,
      bankQuestions,
      pendingReview,
      activeAssignments,
    },
    attention: {
      pendingReview,
      ungradedSubmissions,
    },
    recentPapers: recentPapers.map((paper) => ({
      id: paper.id,
      title: paper.title,
      status: paper.status,
      subjectName: paper.subject?.name ?? "General",
      totalMarks: paper.totalMarks,
      createdAt: paper.createdAt.toISOString(),
    })),
    assignments: assignments.map((assignment) => ({
      id: assignment.id,
      title: assignment.title,
      paperTitle: assignment.paper.title,
      className: assignment.classLevel.name,
      type: assignment.type,
      status: assignment.status,
      startTime: assignment.startTime.toISOString(),
      endTime: assignment.endTime.toISOString(),
      submittedCount: assignment.submissions.filter(
        (submission) =>
          submission.status === "SUBMITTED" || submission.status === "AUTO_SUBMITTED"
      ).length,
      totalSubmissions: assignment.submissions.length,
    })),
    subjects: subjectRows.map((row) => ({
      id: row.subject.id,
      name: row.subject.name,
      className: row.subject.classLevel.name,
      questionCount: questionCountBySubject.get(row.subject.id) ?? 0,
      paperCount: paperCountBySubject.get(row.subject.id) ?? 0,
    })),
    generatedAt: new Date().toISOString(),
  };
}
