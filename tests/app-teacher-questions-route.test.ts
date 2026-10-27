import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    user: { findFirst: vi.fn() },
    teacherSubject: { findMany: vi.fn() },
    question: {
      count: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
  },
}));

vi.mock("@/lib/prisma", () => ({ default: prismaMock }));

import { GET as getQuestion } from "@/app/api/app/teacher/questions/[id]/route";
import { GET as getFilters } from "@/app/api/app/teacher/questions/filters/route";
import { GET as listQuestions, OPTIONS } from "@/app/api/app/teacher/questions/route";
import { signMobileToken } from "@/lib/jwt";

const BASE_URL = "http://localhost:3000/api/app/teacher/questions";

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

const QUESTION_ROWS = [
  {
    id: "question_1",
    code: "970001",
    questionText: "Convert $1011_2$ to decimal.",
    questionType: "MCQ",
    difficulty: "EASY",
    medium: "ENGLISH",
    bloomLevel: "APPLY",
    marks: 1,
    tags: ["number-systems"],
    previousYearTag: "GSEB 2023",
    createdAt: new Date("2026-10-20T10:00:00.000Z"),
    status: "APPROVED",
    createdByAi: false,
    translationGroupId: "group_1",
    subject: { id: "sub_1", name: "Computer Science", code: "CS" },
    chapter: { id: "chapter_1", name: "Number Systems" },
    topic: { id: "topic_1", name: "Binary" },
  },
  {
    id: "question_2",
    code: "970002",
    questionText: "Convert $1011_2$ to decimal.",
    questionType: "MCQ",
    difficulty: "EASY",
    medium: "GUJARATI",
    bloomLevel: "APPLY",
    marks: 1,
    tags: ["number-systems"],
    previousYearTag: "GSEB 2023",
    createdAt: new Date("2026-10-20T09:00:00.000Z"),
    status: "APPROVED",
    createdByAi: false,
    translationGroupId: "group_1",
    subject: { id: "sub_2", name: "Computer Science", code: "CS" },
    chapter: { id: "chapter_2", name: "Number Systems" },
    topic: { id: "topic_2", name: "Binary" },
  },
];

const DETAIL_ROW = {
  ...QUESTION_ROWS[0],
  options: {
    kind: "mcq",
    choices: [
      { label: "A", text: "11", isCorrect: false },
      { label: "B", text: "13", isCorrect: true },
      { label: "C", text: "9", isCorrect: false },
      { label: "D", text: "15", isCorrect: false },
    ],
  },
  answerKey: "B",
  explanation: "Binary 1011 equals decimal 13.",
  caseStudyFormat: null,
  imageUrl: null,
  examYear: null,
  assignedTeacherId: null,
  isActive: true,
  updatedAt: new Date("2026-10-21T10:00:00.000Z"),
  subject: {
    id: "sub_1",
    name: "Computer Science",
    code: "CS",
    classLevel: { name: "Std 11" },
  },
};

const FILTER_ROWS = [
  {
    subject: {
      id: "sub_1",
      name: "Computer Science",
      code: "CS",
      medium: "ENGLISH",
      classLevel: { id: "class_1", name: "Std 11" },
      chapters: [
        {
          id: "chapter_1",
          name: "Number Systems",
          topics: [{ id: "topic_1", name: "Binary" }],
        },
      ],
    },
  },
  {
    subject: {
      id: "sub_2",
      name: "कंप्यूटर विज्ञान",
      code: "CS",
      medium: "HINDI",
      classLevel: { id: "class_2", name: "Std 12" },
      chapters: [],
    },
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

function makeRequest(url = BASE_URL, token?: string) {
  return new Request(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  prismaMock.user.findFirst.mockResolvedValue(TEACHER_USER);
  prismaMock.teacherSubject.findMany.mockResolvedValue([{ subjectId: "sub_1" }]);
  prismaMock.question.count.mockResolvedValue(2);
  prismaMock.question.findMany.mockResolvedValue([]);
});

describe("GET /api/app/teacher/questions", () => {
  it("requires a Bearer token", async () => {
    const res = await listQuestions(makeRequest());

    expect(res.status).toBe(401);
    expect(prismaMock.user.findFirst).not.toHaveBeenCalled();
  });

  it("rejects a student token", async () => {
    const res = await listQuestions(makeRequest(BASE_URL, tokenFor("STUDENT")));

    expect(res.status).toBe(403);
    expect(prismaMock.user.findFirst).not.toHaveBeenCalled();
  });

  it("rejects invalid filters", async () => {
    const res = await listQuestions(
      makeRequest(`${BASE_URL}?medium=INVALID`, tokenFor("TEACHER"))
    );

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      code: "INVALID_FILTERS",
      error: "Check the selected filters and try again.",
    });
  });

  it("marks questions linked when their translation partner is on the same page", async () => {
    prismaMock.question.findMany
      .mockResolvedValueOnce(QUESTION_ROWS)
      .mockResolvedValueOnce([]);

    const res = await listQuestions(
      makeRequest(`${BASE_URL}?pageSize=5`, tokenFor("TEACHER"))
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(body.items).toHaveLength(2);
    expect(body.items[0].linked).toBe(true);
    expect(body.items[1].linked).toBe(true);
    expect(body.meta).toEqual({
      page: 1,
      pageSize: 5,
      total: 2,
      totalPages: 1,
    });

    expect(prismaMock.question.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({
          schoolId: "school_1",
          AND: expect.any(Array),
        }),
        take: 5,
      })
    );
    expect(prismaMock.question.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({
          schoolId: "school_1",
          translationGroupId: { in: ["group_1"] },
          id: { notIn: ["question_1", "question_2"] },
        }),
      })
    );
  });
});

describe("GET /api/app/teacher/questions/[id]", () => {
  it("returns a linked question with its options and class", async () => {
    prismaMock.question.findFirst.mockResolvedValue(DETAIL_ROW);
    prismaMock.question.findMany.mockResolvedValue([
      { translationGroupId: "group_1", medium: "GUJARATI" },
    ]);

    const res = await getQuestion(
      makeRequest(`${BASE_URL}/question_1`, tokenFor("TEACHER")),
      { params: Promise.resolve({ id: "question_1" }) }
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.code).toBe("970001");
    expect(body.className).toBe("Std 11");
    expect(body.options.choices).toHaveLength(4);
    expect(body.answerKey).toBe("B");
    expect(body.linked).toBe(true);
  });

  it("returns 404 when the question is outside the teacher scope", async () => {
    prismaMock.question.findFirst.mockResolvedValue(null);

    const res = await getQuestion(
      makeRequest(`${BASE_URL}/missing`, tokenFor("TEACHER")),
      { params: Promise.resolve({ id: "missing" }) }
    );

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      code: "NOT_FOUND",
      error: "Question not found.",
    });
  });
});

describe("GET /api/app/teacher/questions/filters", () => {
  it("returns assigned subjects, taxonomy and available medium options", async () => {
    prismaMock.teacherSubject.findMany.mockResolvedValue(FILTER_ROWS);

    const res = await getFilters(
      makeRequest(`${BASE_URL}/filters`, tokenFor("TEACHER"))
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.subjects).toHaveLength(2);
    expect(body.subjects[0].classLevel.name).toBe("Std 11");
    expect(body.subjects[0].chapters[0].topics[0].name).toBe("Binary");
    expect(body.mediums).toEqual([
      { value: "ENGLISH", label: "English" },
      { value: "HINDI", label: "Hindi" },
    ]);
    expect(body.questionTypes).toHaveLength(8);
    expect(body.difficulties).toHaveLength(3);
    expect(body.bloomLevels).toHaveLength(6);
  });
});

describe("OPTIONS /api/app/teacher/questions", () => {
  it("answers the CORS preflight", async () => {
    const res = await OPTIONS();

    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
  });
});
