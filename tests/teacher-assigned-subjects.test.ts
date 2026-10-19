import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, requireSessionMock } = vi.hoisted(() => ({
  prismaMock: {
    classLevel: { findMany: vi.fn() },
    subject: { findFirst: vi.fn(), findMany: vi.fn() },
    chapter: { findFirst: vi.fn() },
    question: { findMany: vi.fn(), count: vi.fn(), findFirst: vi.fn() },
    teacherSubject: { findMany: vi.fn() },
    headerTemplate: { findFirst: vi.fn() },
    paper: { create: vi.fn(), findFirst: vi.fn() },
    paperSection: { create: vi.fn() },
    paperSectionQuestion: { createMany: vi.fn() },
    $transaction: vi.fn(),
  },
  requireSessionMock: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ default: prismaMock }));
vi.mock("@/lib/session", () => ({
  requireSession: requireSessionMock,
  getSession: vi.fn(async () => null),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));

import { getTaxonomyTree } from "@/app/(dashboard)/dashboard/questions/actions";
import { createBlueprintPaper, createManualPaper } from "@/app/(dashboard)/dashboard/papers/actions";

describe("Teacher Assigned Subjects Scoping", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getTaxonomyTree", () => {
    it("returns all subjects for SCHOOL_ADMIN", async () => {
      requireSessionMock.mockResolvedValue({
        id: "admin-1",
        role: "SCHOOL_ADMIN",
        schoolId: "sch-1",
      });

      prismaMock.classLevel.findMany.mockResolvedValue([
        {
          id: "cl-1",
          name: "Std 10",
          subjects: [
            { id: "sub-1", name: "Maths", code: "M10", medium: "ENGLISH", _count: { questions: 5 }, chapters: [] },
            { id: "sub-2", name: "Science", code: "S10", medium: "ENGLISH", _count: { questions: 8 }, chapters: [] },
          ],
        },
      ]);

      const tree = await getTaxonomyTree();

      expect(prismaMock.teacherSubject.findMany).not.toHaveBeenCalled();
      expect(prismaMock.classLevel.findMany).toHaveBeenCalledWith({
        where: { schoolId: "sch-1" },
        orderBy: { order: "asc" },
        include: expect.objectContaining({
          subjects: expect.objectContaining({ where: {} }),
        }),
      });
      expect(tree).toHaveLength(1);
      expect(tree[0].children).toHaveLength(2);
    });

    it("restricts subjects and classes to assigned subjects for TEACHER", async () => {
      requireSessionMock.mockResolvedValue({
        id: "teacher-1",
        role: "TEACHER",
        schoolId: "sch-1",
      });

      prismaMock.teacherSubject.findMany.mockResolvedValue([
        { subjectId: "sub-1" },
      ]);

      prismaMock.classLevel.findMany.mockResolvedValue([
        {
          id: "cl-1",
          name: "Std 10",
          subjects: [
            { id: "sub-1", name: "Maths", code: "M10", medium: "ENGLISH", _count: { questions: 5 }, chapters: [] },
          ],
        },
      ]);

      const tree = await getTaxonomyTree();

      expect(prismaMock.teacherSubject.findMany).toHaveBeenCalledWith({
        where: { teacherId: "teacher-1" },
        select: { subjectId: true },
      });
      expect(prismaMock.classLevel.findMany).toHaveBeenCalledWith({
        where: {
          schoolId: "sch-1",
          subjects: { some: { id: { in: ["sub-1"] } } },
        },
        orderBy: { order: "asc" },
        include: expect.objectContaining({
          subjects: expect.objectContaining({
            where: { id: { in: ["sub-1"] } },
          }),
        }),
      });
      expect(tree).toHaveLength(1);
      expect(tree[0].children).toHaveLength(1);
      expect(tree[0].children[0].id).toBe("sub-1");
    });

    it("returns empty tree when teacher has no assigned subjects", async () => {
      requireSessionMock.mockResolvedValue({
        id: "teacher-2",
        role: "TEACHER",
        schoolId: "sch-1",
      });

      prismaMock.teacherSubject.findMany.mockResolvedValue([]);
      prismaMock.classLevel.findMany.mockResolvedValue([]);

      const tree = await getTaxonomyTree();

      expect(tree).toEqual([]);
      expect(prismaMock.classLevel.findMany).toHaveBeenCalledWith({
        where: {
          schoolId: "sch-1",
          subjects: { some: { id: { in: [] } } },
        },
        orderBy: { order: "asc" },
        include: expect.anything(),
      });
    });
  });

  describe("Paper Generation Authorization", () => {
    it("refuses createBlueprintPaper when subject is not assigned to teacher", async () => {
      requireSessionMock.mockResolvedValue({
        id: "teacher-1",
        role: "TEACHER",
        schoolId: "sch-1",
      });

      prismaMock.subject.findFirst.mockResolvedValue({
        id: "sub-unassigned",
        schoolId: "sch-1",
      });

      prismaMock.teacherSubject.findMany.mockResolvedValue([
        { subjectId: "sub-assigned" },
      ]);

      const fd = new FormData();
      fd.set(
        "payload",
        JSON.stringify({
          title: "Unit Test",
          generationMode: "BLUEPRINT",
          subjectId: "sub-unassigned",
          classLevelId: "cl-1",
          totalMarks: 25,
          duration: 45,
          rules: [
            {
              chapterId: "ch-1",
              questionType: "MCQ",
              count: 5,
              marksEach: 1,
              difficultyDistribution: { easy: 50, medium: 50, hard: 0 },
            },
          ],
        })
      );

      const res = await createBlueprintPaper(null, fd);
      expect(res).toEqual({
        success: false,
        error: "You can only generate papers in your assigned subjects.",
      });
    });

    it("refuses createManualPaper when selecting questions outside assigned subjects", async () => {
      requireSessionMock.mockResolvedValue({
        id: "teacher-1",
        role: "TEACHER",
        schoolId: "sch-1",
      });

      prismaMock.question.findMany.mockResolvedValue([
        { id: "q-1", marks: 1, status: "APPROVED", subjectId: "sub-unassigned" },
      ]);

      prismaMock.teacherSubject.findMany.mockResolvedValue([
        { subjectId: "sub-assigned" },
      ]);

      const fd = new FormData();
      fd.set(
        "payload",
        JSON.stringify({
          title: "Unit Test",
          generationMode: "MANUAL",
          totalMarks: 1,
          sections: [{ title: "Section A", questionIds: ["q-1"] }],
        })
      );

      const res = await createManualPaper(null, fd);
      expect(res).toEqual({
        success: false,
        error: "You can only select questions from your assigned subjects.",
      });
    });
  });
});
