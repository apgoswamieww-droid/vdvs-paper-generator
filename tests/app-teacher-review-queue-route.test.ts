import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, notifyManyMock } = vi.hoisted(() => ({
  prismaMock: {
    user: { findFirst: vi.fn(), findMany: vi.fn() },
    teacherSubject: { findMany: vi.fn() },
    question: {
      count: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      updateMany: vi.fn(),
    },
  },
  notifyManyMock: vi.fn(async () => []),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ default: prismaMock }));
vi.mock("@/lib/notifications", () => ({ notifyMany: notifyManyMock }));

import { POST as decide } from "@/app/api/app/teacher/review-queue/[id]/decision/route";
import { GET as getReviewQuestion } from "@/app/api/app/teacher/review-queue/[id]/route";
import {
  GET as listReviewQueue,
  OPTIONS,
} from "@/app/api/app/teacher/review-queue/route";
import { signMobileToken } from "@/lib/jwt";

const BASE_URL = "http://localhost:3000/api/app/teacher/review-queue";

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

const REVIEW_ROW = {
  id: "question_1",
  code: "970001",
  questionText: "Which mirror is used as a rear-view mirror?",
  questionType: "MCQ",
  difficulty: "EASY",
  medium: "ENGLISH",
  bloomLevel: "UNDERSTAND",
  marks: 1,
  tags: ["optics"],
  previousYearTag: null,
  createdAt: new Date("2026-10-20T10:00:00.000Z"),
  status: "PENDING",
  createdByAi: true,
  translationGroupId: null,
  subject: { id: "sub_1", name: "Science", code: "SCI" },
  chapter: { id: "chapter_1", name: "Light" },
  topic: { id: "topic_1", name: "Mirrors" },
};

const DETAIL_ROW = {
  ...REVIEW_ROW,
  options: {
    kind: "mcq",
    choices: [
      { label: "A", text: "Plane mirror", isCorrect: false },
      { label: "B", text: "Convex mirror", isCorrect: true },
      { label: "C", text: "Concave mirror", isCorrect: false },
    ],
  },
  answerKey: "B",
  explanation: "Convex mirrors give a wider field of view.",
  caseStudyFormat: null,
  imageUrl: null,
  examYear: null,
  assignedTeacherId: "teacher_1",
  isActive: true,
  updatedAt: new Date("2026-10-21T10:00:00.000Z"),
  subject: {
    id: "sub_1",
    name: "Science",
    code: "SCI",
    classLevel: { name: "Std 10" },
  },
};

function tokenFor(role: "TEACHER" | "STUDENT" = "TEACHER") {
  return signMobileToken({
    sub: role === "TEACHER" ? "teacher_1" : "student_1",
    email: role === "TEACHER" ? "asha@dps.edu" : "student@dps.edu",
    name: role === "TEACHER" ? "Asha Patel" : "Student",
    role,
    schoolId: "school_1",
  });
}

function makeRequest(
  url = BASE_URL,
  options: { token?: string; method?: string; body?: unknown } = {}
) {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  return new Request(url, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  prismaMock.user.findFirst.mockResolvedValue(TEACHER_USER);
  prismaMock.teacherSubject.findMany.mockResolvedValue([]);
  prismaMock.question.count.mockResolvedValue(1);
  prismaMock.question.findMany.mockResolvedValue([]);
  prismaMock.question.updateMany.mockResolvedValue({ count: 1 });
  prismaMock.user.findMany.mockResolvedValue([{ id: "admin_1" }]);
  notifyManyMock.mockResolvedValue([]);
});

describe("GET /api/app/teacher/review-queue", () => {
  it("requires a Bearer token", async () => {
    const res = await listReviewQueue(makeRequest());

    expect(res.status).toBe(401);
    expect(prismaMock.user.findFirst).not.toHaveBeenCalled();
  });

  it("rejects a student token", async () => {
    const res = await listReviewQueue(
      makeRequest(BASE_URL, { token: tokenFor("STUDENT") })
    );

    expect(res.status).toBe(403);
  });

  it("returns only assigned PENDING questions", async () => {
    prismaMock.question.findMany
      .mockResolvedValueOnce([REVIEW_ROW])
      .mockResolvedValueOnce([]);

    const res = await listReviewQueue(
      makeRequest(`${BASE_URL}?search=mirror&page=1&pageSize=5`, {
        token: tokenFor(),
      })
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(body.items).toHaveLength(1);
    expect(body.items[0].status).toBe("PENDING");
    expect(body.meta).toEqual({
      page: 1,
      pageSize: 5,
      total: 1,
      totalPages: 1,
    });
    expect(prismaMock.question.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({
          schoolId: "school_1",
          status: "PENDING",
          OR: expect.arrayContaining([
            { questionText: { contains: "mirror" } },
          ]),
        }),
        orderBy: { createdAt: "asc" },
        take: 5,
      })
    );
  });

  it("answers the CORS preflight with POST enabled", async () => {
    const res = await OPTIONS();

    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-methods")).toContain("POST");
  });
});

describe("GET /api/app/teacher/review-queue/[id]", () => {
  it("returns the assigned question detail", async () => {
    prismaMock.question.findFirst.mockResolvedValue(DETAIL_ROW);

    const res = await getReviewQuestion(
      makeRequest(`${BASE_URL}/question_1`, { token: tokenFor() }),
      { params: Promise.resolve({ id: "question_1" }) }
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.code).toBe("970001");
    expect(body.options.choices).toHaveLength(3);
    expect(body.answerKey).toBe("B");
    expect(prismaMock.question.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: "question_1",
          schoolId: "school_1",
          status: "PENDING",
          OR: [{ assignedTeacherId: "teacher_1" }, { assignedTeacherId: null }],
        },
      })
    );
  });

  it("returns 404 when the question is not assigned to the teacher", async () => {
    prismaMock.question.findFirst.mockResolvedValue(null);

    const res = await getReviewQuestion(
      makeRequest(`${BASE_URL}/missing`, { token: tokenFor() }),
      { params: Promise.resolve({ id: "missing" }) }
    );

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      code: "NOT_FOUND",
      error: "This question is no longer in your review queue.",
    });
  });
});

describe("POST /api/app/teacher/review-queue/[id]/decision", () => {
  const pendingQuestion = {
    id: "question_1",
    questionType: "MCQ",
    options: DETAIL_ROW.options,
    questionText: REVIEW_ROW.questionText,
  };

  it("approves with edits and notifies admins", async () => {
    prismaMock.question.findFirst.mockResolvedValue(pendingQuestion);

    const res = await decide(
      makeRequest(`${BASE_URL}/question_1/decision`, {
        token: tokenFor(),
        method: "POST",
        body: {
          action: "approve",
          edits: {
            questionText: "Which mirror is best for a rear-view mirror?",
            options: [
              { label: "A", text: "Plane mirror", isCorrect: false },
              { label: "B", text: "Convex mirror", isCorrect: true },
              { label: "C", text: "Concave mirror", isCorrect: false },
            ],
            tags: ["optics", "mirrors"],
            difficulty: "MEDIUM",
            bloom: "APPLY",
          },
        },
      }),
      { params: Promise.resolve({ id: "question_1" }) }
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ success: true, status: "APPROVED" });
    expect(prismaMock.question.updateMany).toHaveBeenCalledWith({
      where: {
        id: "question_1",
        schoolId: "school_1",
        status: "PENDING",
        OR: [{ assignedTeacherId: "teacher_1" }, { assignedTeacherId: null }],
      },
      data: expect.objectContaining({
        status: "APPROVED",
        reviewedById: "teacher_1",
        questionText: "Which mirror is best for a rear-view mirror?",
        answerKey: "B",
        tags: ["optics", "mirrors"],
        difficulty: "MEDIUM",
        bloomLevel: "APPLY",
      }),
    });
    expect(notifyManyMock).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          userId: "admin_1",
          type: "QUESTION_REVIEWED",
          title: "A teacher approved a question",
        }),
      ])
    );
  });

  it("rejects without applying edits", async () => {
    prismaMock.question.findFirst.mockResolvedValue(pendingQuestion);

    const res = await decide(
      makeRequest(`${BASE_URL}/question_1/decision`, {
        token: tokenFor(),
        method: "POST",
        body: {
          action: "reject",
          edits: { questionText: "This edit must be ignored." },
        },
      }),
      { params: Promise.resolve({ id: "question_1" }) }
    );

    expect(res.status).toBe(200);
    expect(prismaMock.question.updateMany).toHaveBeenCalledWith({
      where: {
        id: "question_1",
        schoolId: "school_1",
        status: "PENDING",
        OR: [{ assignedTeacherId: "teacher_1" }, { assignedTeacherId: null }],
      },
      data: { status: "REJECTED", reviewedById: "teacher_1" },
    });
  });

  it("rejects MCQ edits without a correct option", async () => {
    const res = await decide(
      makeRequest(`${BASE_URL}/question_1/decision`, {
        token: tokenFor(),
        method: "POST",
        body: {
          action: "approve",
          edits: {
            options: [
              { label: "A", text: "Plane mirror", isCorrect: false },
              { label: "B", text: "Convex mirror", isCorrect: false },
            ],
          },
        },
      }),
      { params: Promise.resolve({ id: "question_1" }) }
    );

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      code: "INVALID_EDITS",
      error: "Mark at least one correct option.",
    });
    expect(prismaMock.question.updateMany).not.toHaveBeenCalled();
  });

  it("returns 409 when another device already reviewed the question", async () => {
    prismaMock.question.findFirst.mockResolvedValue(pendingQuestion);
    prismaMock.question.updateMany.mockResolvedValue({ count: 0 });

    const res = await decide(
      makeRequest(`${BASE_URL}/question_1/decision`, {
        token: tokenFor(),
        method: "POST",
        body: { action: "approve" },
      }),
      { params: Promise.resolve({ id: "question_1" }) }
    );

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      code: "ALREADY_REVIEWED",
      error: "This question was already reviewed.",
    });
  });

  it("returns 404 when the question is outside the assigned queue", async () => {
    prismaMock.question.findFirst.mockResolvedValue(null);

    const res = await decide(
      makeRequest(`${BASE_URL}/missing/decision`, {
        token: tokenFor(),
        method: "POST",
        body: { action: "approve" },
      }),
      { params: Promise.resolve({ id: "missing" }) }
    );

    expect(res.status).toBe(404);
    expect(prismaMock.question.updateMany).not.toHaveBeenCalled();
  });
});
