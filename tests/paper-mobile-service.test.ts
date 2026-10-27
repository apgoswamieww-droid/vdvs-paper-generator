import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock } = vi.hoisted(() => {
  const mock = {
    teacherSubject: { findMany: vi.fn() },
    paper: { count: vi.fn(), findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    paperSection: { create: vi.fn(), deleteMany: vi.fn() },
    paperSectionQuestion: { createMany: vi.fn() },
    question: { count: vi.fn(), findMany: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    headerTemplate: { findFirst: vi.fn() },
    classLevel: { findMany: vi.fn() },
    subject: { findMany: vi.fn() },
    $transaction: vi.fn(),
  };
  mock.$transaction.mockImplementation(async (callback: (tx: typeof mock) => unknown) => callback(mock));
  return { prismaMock: mock };
});

vi.mock("@/lib/prisma", () => ({ default: prismaMock }));

import {
  deletePaperForTeacher,
  getPaperQuestionsForTeacher,
  listPapersForTeacher,
  sampleRandomQuestionsForTeacher,
  savePaperDraftForTeacher,
  type SavePaperDraftInput,
} from "@/lib/paper-mobile-service";
import type { MobileTeacher } from "@/lib/mobile-api";

const teacher: MobileTeacher = {
  id: "teacher_1",
  name: "Asha Patel",
  email: "asha@dps.edu",
  schoolId: "school_1",
  schoolName: "Delhi Public School",
  schoolSlug: "dps",
};

function draftInput(overrides: Partial<SavePaperDraftInput> = {}): SavePaperDraftInput {
  return {
    title: "NEET Mock 1",
    examId: "neet",
    languages: ["ENGLISH"],
    mode: "manual",
    setCount: 2,
    sections: [{ title: "Physics", subjectCode: "PHYSICS", questionIds: ["question_1"] }],
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  prismaMock.$transaction = vi.fn(async (callback: (tx: typeof prismaMock) => unknown) =>
    callback(prismaMock)
  );
  prismaMock.teacherSubject.findMany.mockResolvedValue([{ subjectId: "sub_1" }]);
  prismaMock.paperSection.create.mockResolvedValue({ id: "section_1" });
  prismaMock.paperSectionQuestion.createMany.mockResolvedValue({ count: 1 });
  prismaMock.paperSection.deleteMany.mockResolvedValue({ count: 0 });
  prismaMock.paper.create.mockResolvedValue({ id: "paper_1" });
  prismaMock.paper.update.mockResolvedValue({ id: "paper_1" });
});

describe("listPapersForTeacher", () => {
  it("scopes the library to assigned subjects and maps counts", async () => {
    prismaMock.paper.count.mockResolvedValue(1);
    prismaMock.paper.findMany.mockResolvedValue([
      {
        id: "paper_1",
        title: "NEET Mock 1",
        totalMarks: 720,
        passingMarks: null,
        duration: 200,
        setCount: 2,
        status: "DRAFT",
        generationMode: "MANUAL",
        createdAt: new Date("2026-10-20T10:00:00.000Z"),
        subject: { id: "sub_1", name: "Physics" },
        createdBy: { id: "teacher_1", name: "Asha Patel", email: "asha@dps.edu" },
        sections: [{ questions: [{ id: "sq1" }, { id: "sq2" }] }],
      },
    ]);

    const result = await listPapersForTeacher(teacher, {
      search: "NEET",
      status: "DRAFT",
      page: 2,
      pageSize: 10,
    });

    expect(prismaMock.paper.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          schoolId: "school_1",
          title: { contains: "NEET", mode: "insensitive" },
          status: "DRAFT",
          subjectId: { in: ["sub_1"] },
        }),
        skip: 10,
        take: 10,
      })
    );
    expect(result.items[0]._count).toEqual({ sections: 1, totalQuestions: 2 });
    expect(result.meta).toEqual({ page: 2, pageSize: 10, total: 1, totalPages: 1 });
  });

  it("returns an empty page when the teacher has no assigned subjects", async () => {
    prismaMock.teacherSubject.findMany.mockResolvedValue([]);
    prismaMock.paper.count.mockResolvedValue(0);
    prismaMock.paper.findMany.mockResolvedValue([]);

    await listPapersForTeacher(teacher, {});

    expect(prismaMock.paper.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ subjectId: { in: [] } }),
      })
    );
  });
});

describe("savePaperDraftForTeacher", () => {
  it("creates a draft and replaces its sections", async () => {
    prismaMock.question.findMany.mockResolvedValue([
      { id: "question_1", marks: 4, subjectId: "sub_1" },
    ]);

    const result = await savePaperDraftForTeacher(teacher, draftInput());

    expect(result).toEqual({ success: true, paperId: "paper_1" });
    expect(prismaMock.paper.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          title: "NEET Mock 1",
          status: "DRAFT",
          generationMode: "MANUAL",
          schoolId: "school_1",
          createdById: "teacher_1",
          subjectId: "sub_1",
          setCount: 2,
          totalMarks: 4,
          duration: 200,
        }),
      })
    );
    expect(prismaMock.paperSection.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ title: "Physics", order: 0, totalMarks: 4 }),
      })
    );
    expect(prismaMock.paperSectionQuestion.createMany).toHaveBeenCalledWith({
      data: [
        {
          order: 0,
          sectionId: "section_1",
          questionId: "question_1",
          marksOverride: 4,
        },
      ],
    });
  });

  it("rejects questions outside the teacher's assigned, approved bank", async () => {
    prismaMock.question.findMany.mockResolvedValue([]);

    const result = await savePaperDraftForTeacher(teacher, draftInput());

    expect(result.success).toBe(false);
    expect(result.error).toContain("unavailable");
    expect(prismaMock.paper.create).not.toHaveBeenCalled();
  });

  it("refuses to edit a published paper", async () => {
    prismaMock.paper.findFirst.mockResolvedValue({ id: "paper_1", status: "PUBLISHED" });

    const result = await savePaperDraftForTeacher(
      teacher,
      draftInput({ paperId: "paper_1" })
    );

    expect(result).toEqual({
      success: false,
      error: "Published papers cannot be edited until unpublished.",
    });
    expect(prismaMock.question.findMany).not.toHaveBeenCalled();
  });

  it("updates an existing draft instead of creating a new paper", async () => {
    prismaMock.paper.findFirst.mockResolvedValue({ id: "paper_1", status: "DRAFT" });
    prismaMock.question.findMany.mockResolvedValue([
      { id: "question_1", marks: 4, subjectId: "sub_1" },
    ]);

    const result = await savePaperDraftForTeacher(
      teacher,
      draftInput({ paperId: "paper_1", title: "Updated paper" })
    );

    expect(result.success).toBe(true);
    expect(prismaMock.paper.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "paper_1" },
        data: expect.objectContaining({ title: "Updated paper" }),
      })
    );
    expect(prismaMock.paperSection.deleteMany).toHaveBeenCalledWith({
      where: { paperId: "paper_1" },
    });
    expect(prismaMock.paper.create).not.toHaveBeenCalled();
  });
});

describe("getPaperQuestionsForTeacher", () => {
  it("only returns approved, active questions from assigned subjects", async () => {
    prismaMock.question.count.mockResolvedValue(1);
    prismaMock.question.findMany.mockResolvedValue([
      {
        id: "question_1",
        code: "970001",
        questionText: "Question",
        questionType: "MCQ",
        difficulty: "EASY",
        marks: 4,
        options: null,
        answerKey: "B",
        explanation: null,
        chapterId: "chapter_1",
        topicId: null,
        chapter: { name: "Kinematics" },
        topic: null,
      },
    ]);

    const result = await getPaperQuestionsForTeacher(teacher, {
      chapterId: "chapter_1",
      page: 1,
      pageSize: 50,
    });

    expect(prismaMock.question.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          schoolId: "school_1",
          chapterId: "chapter_1",
          status: "APPROVED",
          isActive: true,
          subjectId: { in: ["sub_1"] },
        }),
      })
    );
    expect(result.items[0].chapterName).toBe("Kinematics");
    expect(result.meta.total).toBe(1);
  });
});

describe("sampleRandomQuestionsForTeacher", () => {
  it("samples from the requested medium within assigned subjects", async () => {
    prismaMock.question.findMany.mockResolvedValue([
      { id: "q1" },
      { id: "q2" },
      { id: "q3" },
    ]);

    const result = await sampleRandomQuestionsForTeacher(teacher, {
      languages: ["GUJARATI"],
      subjectSelections: {
        PHYSICS: { chapterIds: ["chapter_1"], topicIds: [], questionCount: 2 },
      },
    });

    expect(result.success).toBe(true);
    expect(result.totalPicked).toBe(2);
    expect(result.selectedQuestionsMap.PHYSICS).toHaveLength(2);
    expect(prismaMock.question.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          schoolId: "school_1",
          medium: "GUJARATI",
          status: "APPROVED",
          isActive: true,
          subjectId: { in: ["sub_1"] },
        }),
      })
    );
  });
});

describe("deletePaperForTeacher", () => {
  it("scopes deletion to the teacher's school", async () => {
    prismaMock.paper.findFirst.mockResolvedValue(null);

    const result = await deletePaperForTeacher(teacher, "paper_1");

    expect(result).toEqual({ success: false, error: "Paper not found." });
    expect(prismaMock.paper.delete).not.toHaveBeenCalled();
  });

  it("deletes a paper that belongs to the school", async () => {
    prismaMock.paper.findFirst.mockResolvedValue({ id: "paper_1" });
    prismaMock.paper.delete.mockResolvedValue({ id: "paper_1" });

    const result = await deletePaperForTeacher(teacher, "paper_1");

    expect(result).toEqual({ success: true });
    expect(prismaMock.paper.delete).toHaveBeenCalledWith({ where: { id: "paper_1" } });
  });
});
