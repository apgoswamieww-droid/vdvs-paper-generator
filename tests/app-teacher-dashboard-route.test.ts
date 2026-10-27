import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    user: { findFirst: vi.fn() },
    teacherSubject: { findMany: vi.fn() },
    paper: { count: vi.fn(), findMany: vi.fn(), groupBy: vi.fn() },
    question: { count: vi.fn(), groupBy: vi.fn() },
    paperAssignment: { count: vi.fn(), findMany: vi.fn() },
    studentSubmission: { count: vi.fn() },
  },
}));

vi.mock("@/lib/prisma", () => ({ default: prismaMock }));

import { GET, OPTIONS } from "@/app/api/app/teacher/dashboard/route";
import { signMobileToken } from "@/lib/jwt";

const URL = "http://localhost:3000/api/app/teacher/dashboard";

const TEACHER_USER = {
  id: "teacher_1",
  name: "Asha Patel",
  email: "asha@dps.edu",
  schoolId: "school_1",
  school: {
    name: "Delhi Public School",
    slug: "dps",
    isActive: true,
  },
};

const SUBJECT_ROWS = [
  {
    subject: {
      id: "sub_1",
      name: "Mathematics",
      classLevel: { name: "Std 10" },
    },
  },
  {
    subject: {
      id: "sub_2",
      name: "Science",
      classLevel: { name: "Std 10" },
    },
  },
];

const RECENT_PAPERS = [
  {
    id: "paper_1",
    title: "Algebra Unit Test",
    status: "DRAFT",
    totalMarks: 50,
    createdAt: new Date("2026-10-20T10:00:00.000Z"),
    subject: { name: "Mathematics" },
  },
];

const ASSIGNMENTS = [
  {
    id: "assignment_1",
    title: "Algebra Practice",
    type: "HOMEWORK",
    status: "ACTIVE",
    startTime: new Date("2026-10-21T10:00:00.000Z"),
    endTime: new Date("2026-10-28T10:00:00.000Z"),
    paper: { title: "Algebra Unit Test" },
    classLevel: { name: "Std 10" },
    submissions: [
      { status: "SUBMITTED" },
      { status: "NOT_STARTED" },
      { status: "AUTO_SUBMITTED" },
    ],
  },
];

function tokenFor(role: "TEACHER" | "STUDENT") {
  return signMobileToken({
    sub: role === "TEACHER" ? "teacher_1" : "student_1",
    email: role === "TEACHER" ? "asha@dps.edu" : "student@dps.edu",
    name: role === "TEACHER" ? "Asha Patel" : "Student",
    role,
    schoolId: "school_1",
  });
}

function makeRequest(token?: string) {
  return new Request(URL, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  prismaMock.user.findFirst.mockResolvedValue(TEACHER_USER);
  prismaMock.teacherSubject.findMany.mockResolvedValue(SUBJECT_ROWS);
  prismaMock.paper.count.mockResolvedValue(5);
  prismaMock.question.count.mockResolvedValueOnce(12).mockResolvedValueOnce(3);
  prismaMock.paperAssignment.count.mockResolvedValue(2);
  prismaMock.studentSubmission.count.mockResolvedValue(4);
  prismaMock.paper.findMany.mockResolvedValue(RECENT_PAPERS);
  prismaMock.paperAssignment.findMany.mockResolvedValue(ASSIGNMENTS);
  prismaMock.question.groupBy.mockResolvedValue([
    { subjectId: "sub_1", _count: { _all: 7 } },
    { subjectId: "sub_2", _count: { _all: 5 } },
  ]);
  prismaMock.paper.groupBy.mockResolvedValue([
    { subjectId: "sub_1", _count: { _all: 2 } },
    { subjectId: "sub_2", _count: { _all: 1 } },
  ]);
});

describe("GET /api/app/teacher/dashboard", () => {
  it("requires a Bearer token", async () => {
    const res = await GET(makeRequest());

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({
      code: "UNAUTHORIZED",
      error: "Sign in to continue.",
    });
    expect(prismaMock.user.findFirst).not.toHaveBeenCalled();
  });

  it("rejects an invalid token", async () => {
    const res = await GET(makeRequest("not-a-token"));

    expect(res.status).toBe(401);
    expect(prismaMock.user.findFirst).not.toHaveBeenCalled();
  });

  it("rejects a student token", async () => {
    const res = await GET(makeRequest(tokenFor("STUDENT")));

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      code: "FORBIDDEN",
      error: "Teacher access is required.",
    });
    expect(prismaMock.user.findFirst).not.toHaveBeenCalled();
  });

  it("returns the teacher dashboard scoped to the signed-in school", async () => {
    const res = await GET(makeRequest(tokenFor("TEACHER")));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(body.teacher).toEqual({
      name: "Asha Patel",
      email: "asha@dps.edu",
      schoolName: "Delhi Public School",
      schoolSlug: "dps",
    });
    expect(body.stats).toEqual({
      myPapers: 5,
      bankQuestions: 12,
      pendingReview: 3,
      activeAssignments: 2,
    });
    expect(body.attention).toEqual({
      pendingReview: 3,
      ungradedSubmissions: 4,
    });
    expect(body.recentPapers).toEqual([
      {
        id: "paper_1",
        title: "Algebra Unit Test",
        status: "DRAFT",
        subjectName: "Mathematics",
        totalMarks: 50,
        createdAt: "2026-10-20T10:00:00.000Z",
      },
    ]);
    expect(body.assignments).toEqual([
      {
        id: "assignment_1",
        title: "Algebra Practice",
        paperTitle: "Algebra Unit Test",
        className: "Std 10",
        type: "HOMEWORK",
        status: "ACTIVE",
        startTime: "2026-10-21T10:00:00.000Z",
        endTime: "2026-10-28T10:00:00.000Z",
        submittedCount: 2,
        totalSubmissions: 3,
      },
    ]);
    expect(body.subjects).toEqual([
      {
        id: "sub_1",
        name: "Mathematics",
        className: "Std 10",
        questionCount: 7,
        paperCount: 2,
      },
      {
        id: "sub_2",
        name: "Science",
        className: "Std 10",
        questionCount: 5,
        paperCount: 1,
      },
    ]);
    expect(typeof body.generatedAt).toBe("string");

    expect(prismaMock.paper.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { schoolId: "school_1", createdById: "teacher_1" },
      })
    );
    expect(prismaMock.question.count).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({
          schoolId: "school_1",
          subjectId: { in: ["sub_1", "sub_2"] },
        }),
      })
    );
    expect(prismaMock.paperAssignment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          schoolId: "school_1",
          createdById: "teacher_1",
        }),
      })
    );
  });

  it("rejects a token whose user is no longer active", async () => {
    prismaMock.user.findFirst.mockResolvedValue(null);

    const res = await GET(makeRequest(tokenFor("TEACHER")));

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({
      code: "UNAUTHORIZED",
      error: "Your account is no longer available. Sign in again.",
    });
  });

  it("rejects an inactive school", async () => {
    prismaMock.user.findFirst.mockResolvedValue({
      ...TEACHER_USER,
      school: { ...TEACHER_USER.school, isActive: false },
    });

    const res = await GET(makeRequest(tokenFor("TEACHER")));

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      code: "SCHOOL_INACTIVE",
      error: "Your school account is inactive. Contact your school administrator.",
    });
  });

  it("returns 500 when the dashboard query fails", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    prismaMock.teacherSubject.findMany.mockRejectedValue(new Error("db down"));

    const res = await GET(makeRequest(tokenFor("TEACHER")));

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      error: "Could not load the teacher dashboard.",
    });
    errSpy.mockRestore();
  });
});

describe("OPTIONS /api/app/teacher/dashboard", () => {
  it("answers the CORS preflight", async () => {
    const res = await OPTIONS();

    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
  });
});
