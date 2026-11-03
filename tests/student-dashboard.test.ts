import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, sessionMock } = vi.hoisted(() => ({
  prismaMock: {
    user: { findUnique: vi.fn(), findMany: vi.fn() },
    paperAssignment: { findMany: vi.fn() },
    studentSubmission: { findMany: vi.fn(), createMany: vi.fn() },
  },
  sessionMock: {
    requireSession: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({ default: prismaMock }));
vi.mock("@/lib/session", () => ({
  requireSession: sessionMock.requireSession,
}));

import { getStudentDashboard } from "@/app/(dashboard)/dashboard/student/dashboard-data";

const STUDENT_USER = {
  id: "student_1",
  name: "Aarav Mehta",
  email: "aarav@demo.edu",
  classLevelId: "class_1",
  classLevel: { id: "class_1", name: "Class 10 - A" },
  school: { id: "school_1", name: "Delhi Public School" },
};

const MOCK_SUBMISSIONS = [
  {
    id: "sub_1",
    studentId: "student_1",
    assignmentId: "assign_1",
    status: "SUBMITTED",
    totalScore: 92,
    submittedAt: new Date("2026-10-15T10:00:00.000Z"),
    assignment: {
      id: "assign_1",
      title: "Science Periodic Assessment",
      type: "EXAM",
      status: "COMPLETED",
      startTime: new Date("2026-10-15T08:00:00.000Z"),
      endTime: new Date("2026-10-15T12:00:00.000Z"),
      paper: {
        id: "paper_1",
        title: "Science Term 1",
        totalMarks: 100,
        passingMarks: 40,
        duration: 90,
        subject: { id: "subj_sci", name: "Science", code: "SCI" },
      },
    },
    answers: [
      {
        questionId: "q1",
        awardedMarks: 1,
        gradedAt: new Date("2026-10-15T10:00:00.000Z"),
        question: { id: "q1", questionType: "MCQ", difficulty: "EASY", marks: 1 },
      },
      {
        questionId: "q2",
        awardedMarks: 1,
        gradedAt: new Date("2026-10-15T10:00:00.000Z"),
        question: { id: "q2", questionType: "MCQ", difficulty: "MEDIUM", marks: 1 },
      },
    ],
  },
  {
    id: "sub_2",
    studentId: "student_1",
    assignmentId: "assign_2",
    status: "SUBMITTED",
    totalScore: 88,
    submittedAt: new Date("2026-10-20T10:00:00.000Z"),
    assignment: {
      id: "assign_2",
      title: "Maths Algebra Quiz",
      type: "HOMEWORK",
      status: "COMPLETED",
      startTime: new Date("2026-10-20T08:00:00.000Z"),
      endTime: new Date("2026-10-20T12:00:00.000Z"),
      paper: {
        id: "paper_2",
        title: "Algebra Basics",
        totalMarks: 100,
        passingMarks: 40,
        duration: 60,
        subject: { id: "subj_math", name: "Mathematics", code: "MATH" },
      },
    },
    answers: [
      {
        questionId: "q3",
        awardedMarks: 1,
        gradedAt: new Date("2026-10-20T10:00:00.000Z"),
        question: { id: "q3", questionType: "MCQ", difficulty: "MEDIUM", marks: 1 },
      },
    ],
  },
  {
    id: "sub_3",
    studentId: "student_1",
    assignmentId: "assign_3",
    status: "NOT_STARTED",
    totalScore: null,
    submittedAt: null,
    assignment: {
      id: "assign_3",
      title: "English Grammar Test",
      type: "EXAM",
      status: "ACTIVE",
      startTime: new Date(Date.now() - 3600000), // 1 hour ago
      endTime: new Date(Date.now() + 7200000), // 2 hours from now
      paper: {
        id: "paper_3",
        title: "Tenses & Modals",
        totalMarks: 50,
        passingMarks: 20,
        duration: 45,
        subject: { id: "subj_eng", name: "English", code: "ENG" },
      },
    },
    answers: [],
  },
];

describe("Student Dashboard Data Layer", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    sessionMock.requireSession.mockResolvedValue({
      id: "student_1",
      name: "Aarav Mehta",
      email: "aarav@demo.edu",
      role: "STUDENT",
      schoolId: "school_1",
    });

    prismaMock.user.findUnique.mockResolvedValue(STUDENT_USER);
    prismaMock.paperAssignment.findMany.mockResolvedValue([]);
    prismaMock.studentSubmission.findMany.mockResolvedValue(MOCK_SUBMISSIONS);
  });

  it("loads student profile and calculates aggregate metrics correctly", async () => {
    const data = await getStudentDashboard();

    expect(data.student.name).toBe("Aarav Mehta");
    expect(data.student.className).toBe("Class 10 - A");
    expect(data.student.schoolName).toBe("Delhi Public School");

    expect(data.metrics.totalAssigned).toBe(3);
    expect(data.metrics.completedCount).toBe(2);
    expect(data.metrics.upcomingCount).toBe(1);

    // Total marks earned: 92 + 88 = 180 out of 200 = 90%
    expect(data.metrics.averageScorePercent).toBe(90);
    expect(data.metrics.bestScorePercent).toBe(92);
    expect(data.metrics.passedCount).toBe(2);
    expect(data.metrics.passRatePercent).toBe(100);
    expect(data.metrics.overallGrade).toBe("A+");
    expect(data.metrics.mcqAccuracyPercent).toBe(100);
  });

  it("groups performance by curriculum subjects", async () => {
    const data = await getStudentDashboard();

    expect(data.subjectStats.length).toBe(2);

    const science = data.subjectStats.find((s) => s.subjectName === "Science");
    expect(science).toBeDefined();
    expect(science?.averagePercent).toBe(92);
    expect(science?.status).toBe("Mastered");

    const math = data.subjectStats.find((s) => s.subjectName === "Mathematics");
    expect(math).toBeDefined();
    expect(math?.averagePercent).toBe(88);
    expect(math?.status).toBe("Mastered");
  });

  it("identifies live active exams with canStart flag", async () => {
    const data = await getStudentDashboard();

    expect(data.upcomingExams.length).toBe(1);
    const exam = data.upcomingExams[0];
    expect(exam.title).toBe("English Grammar Test");
    expect(exam.isLive).toBe(true);
    expect(exam.canStart).toBe(true);
    expect(exam.canResume).toBe(false);
  });

  it("unlocks achievements based on completed milestones", async () => {
    const data = await getStudentDashboard();

    const firstStep = data.achievements.find((a) => a.id === "first_exam");
    expect(firstStep?.unlocked).toBe(true);

    const highFlyer = data.achievements.find((a) => a.id === "high_flyer");
    expect(highFlyer?.unlocked).toBe(true); // scored 92% >= 90%

    const multiSubject = data.achievements.find((a) => a.id === "multi_subject");
    expect(multiSubject?.unlocked).toBe(true); // Science & Math >= 2
  });

  it("handles empty student profile with zero submissions gracefully", async () => {
    prismaMock.studentSubmission.findMany.mockResolvedValue([]);

    const data = await getStudentDashboard();

    expect(data.metrics.totalAssigned).toBe(0);
    expect(data.metrics.completedCount).toBe(0);
    expect(data.metrics.averageScorePercent).toBe(0);
    expect(data.metrics.overallGrade).toBe("—");
    expect(data.upcomingExams.length).toBe(0);
    expect(data.recentResults.length).toBe(0);
    expect(data.performanceTimeline.length).toBe(0);
  });
});

