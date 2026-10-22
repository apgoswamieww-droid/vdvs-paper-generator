import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, requireSessionMock } = vi.hoisted(() => ({
  prismaMock: {
    paper: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    headerTemplate: {
      findFirst: vi.fn(),
    },
    question: {
      findMany: vi.fn(),
    },
    paperSection: {
      deleteMany: vi.fn(),
      create: vi.fn(),
    },
    paperSectionQuestion: {
      createMany: vi.fn(),
    },
    subject: {
      findMany: vi.fn(),
    },
    $transaction: vi.fn(async (callback: any) => callback(prismaMock)),
  },
  requireSessionMock: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ default: prismaMock }));
vi.mock("@/lib/session", () => ({ requireSession: requireSessionMock }));
vi.mock("@/lib/question-scope", () => ({
  teacherSubjectIds: vi.fn(async () => ["sub-math-1", "sub-sci-1"]),
}));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

import {
  getPaperForWizardEdit,
  saveWizardDraftPaper,
  getExamSubjectTaxonomy,
} from "@/app/(dashboard)/dashboard/papers/actions";

beforeEach(() => {
  vi.clearAllMocks();
  requireSessionMock.mockResolvedValue({
    id: "user-1",
    schoolId: "school-1",
    role: "TEACHER",
  });
});

describe("Paper Wizard History & Edit Verification", () => {
  it("prioritizes stored wizardState examId 'jee-main' even if headerTemplate contains 'NEET'", async () => {
    prismaMock.paper.findFirst.mockResolvedValue({
      id: "paper-jee-1",
      title: "Science Assessment 2026",
      status: "DRAFT",
      totalMarks: 100,
      instructions: "No negative marking",
      schoolHeader: null,
      headerTemplateId: "tmpl-neet",
      headerTemplate: {
        id: "tmpl-neet",
        name: "NEET Official Vidyadhish Format",
      },
      pageConfig: {
        size: "A4",
        orientation: "portrait",
        wizardState: {
          examId: "jee-main",
          languages: ["ENGLISH", "GUJARATI"],
          mode: "random",
          randomChapters: ["ch-101", "ch-102"],
          randomTopics: ["top-501"],
          randomQuestionsCountMap: { PHYSICS: 20, CHEMISTRY: 20 },
          setCount: 4,
        },
      },
      setCount: 4,
      sections: [
        {
          id: "sec-1",
          title: "Section - PHYSICS",
          questions: [
            {
              order: 1,
              question: {
                id: "q-1",
                medium: "ENGLISH",
                subject: { id: "sub-1", name: "Physics", code: "PHYSICS" },
              },
            },
          ],
        },
      ],
    });

    const result = await getPaperForWizardEdit("paper-jee-1");
    expect(result).not.toBeNull();
    // Must be jee-main from stored history, NOT neet from the headerTemplate name!
    expect(result?.examId).toBe("jee-main");
    expect(result?.selectedMode).toBe("random");
    expect(result?.selectedLanguages).toEqual(["ENGLISH", "GUJARATI"]);
    expect(result?.selectedRandomChapters).toEqual(["ch-101", "ch-102"]);
    expect(result?.selectedRandomTopics).toEqual(["top-501"]);
    expect(result?.randomQuestionsCountMap).toEqual({ PHYSICS: 20, CHEMISTRY: 20 });
    expect(result?.setCount).toBe(4);
  });

  it("handles legacy papers without wizardState: title 'JEE Main' takes precedence over headerTemplate 'NEET'", async () => {
    prismaMock.paper.findFirst.mockResolvedValue({
      id: "paper-legacy-jee",
      title: "JEE Main 2026 Practice Paper",
      status: "DRAFT",
      totalMarks: 300,
      instructions: null,
      schoolHeader: null,
      headerTemplateId: "tmpl-neet-2",
      headerTemplate: {
        id: "tmpl-neet-2",
        name: "NEET Vidyadhish Table Format",
      },
      pageConfig: null, // Legacy paper with no wizardState
      setCount: 1,
      sections: [
        {
          id: "sec-1",
          title: "Section - PHYSICS",
          questions: [
            {
              order: 1,
              question: {
                id: "q-10",
                medium: "ENGLISH",
                subject: { id: "sub-1", name: "Physics", code: "PHYSICS" },
              },
            },
          ],
        },
      ],
    });

    const result = await getPaperForWizardEdit("paper-legacy-jee");
    expect(result).not.toBeNull();
    // Title says "JEE Main", so it must resolve to jee-main, NOT neet!
    expect(result?.examId).toBe("jee-main");
    expect(result?.selectedMode).toBe("manual");
  });

  it("saveWizardDraftPaper persists wizardState into pageConfig and does NOT search for NEET template when saving JEE", async () => {
    prismaMock.question.findMany.mockResolvedValue([
      { id: "q-1", marks: 4, subjectId: "sub-1" },
    ]);
    prismaMock.headerTemplate.findFirst.mockResolvedValue(null);
    prismaMock.paper.create.mockResolvedValue({ id: "created-paper-id" });
    prismaMock.paperSection.create.mockResolvedValue({ id: "sec-1" });

    const result = await saveWizardDraftPaper({
      title: "JEE Main Mock Paper 1",
      examId: "jee-main",
      languages: ["ENGLISH"],
      mode: "manual",
      sections: [
        {
          title: "Section - PHYSICS",
          subjectCode: "PHYSICS",
          questionIds: ["q-1"],
        },
      ],
      setCount: 3,
      wizardState: {
        examId: "jee-main",
        languages: ["ENGLISH"],
        mode: "manual",
        selectedQuestionsMap: { PHYSICS: ["q-1"] },
        setCount: 3,
      },
    });

    expect(result.success).toBe(true);
    expect(result.paperId).toBe("created-paper-id");

    // Verify headerTemplate search was NOT for NEET
    if (prismaMock.headerTemplate.findFirst.mock.calls.length > 0) {
      const searchCall = prismaMock.headerTemplate.findFirst.mock.calls[0][0];
      const searchStr = JSON.stringify(searchCall);
      expect(searchStr).not.toContain('"NEET"');
      expect(searchStr).toContain('"jee-main"');
    }

    // Verify paper.create received wizardState embedded in pageConfig
    expect(prismaMock.paper.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          title: "JEE Main Mock Paper 1",
          setCount: 3,
          pageConfig: expect.objectContaining({
            wizardState: expect.objectContaining({
              examId: "jee-main",
              mode: "manual",
              languages: ["ENGLISH"],
              setCount: 3,
            }),
          }),
        }),
      })
    );
  });

  it("saveWizardDraftPaper persists Vidyadhish Grid Table into headerConfig and clears headerTemplateId", async () => {
    prismaMock.question.findMany.mockResolvedValue([
      { id: "q-1", marks: 4, subjectId: "sub-1" },
    ]);
    prismaMock.paper.create.mockResolvedValue({ id: "paper-vidyadhish-created" });
    prismaMock.paperSection.create.mockResolvedValue({ id: "sec-1" });

    const vidyadhishData = {
      schoolName: "VIDYADHISH VIDHYASANKUL",
      session: "2025-2026",
      examType: "JEE MAIN MOCK 1",
      batch: "B1, B2",
      className: "11-TH",
      testType: "FULL SYLLABUS",
      medium: "ENGLISH MEDIUM",
      timeAllowed: "3 Hours",
      totalMarks: "300",
      date: "25-10-2026",
    };

    const result = await saveWizardDraftPaper({
      title: "JEE Main Vidyadhish Exam",
      examId: "jee-main",
      languages: ["ENGLISH"],
      mode: "manual",
      sections: [
        {
          title: "Section - PHYSICS",
          subjectCode: "PHYSICS",
          questionIds: ["q-1"],
        },
      ],
      headerTemplateId: "vidyadhish",
      wizardState: {
        examId: "jee-main",
        languages: ["ENGLISH"],
        mode: "manual",
        selectedQuestionsMap: { PHYSICS: ["q-1"] },
        headerStyle: "vidyadhish",
        vidyadhishHeader: vidyadhishData,
      },
    });

    expect(result.success).toBe(true);

    // Verify paper.create was called with resolved headerTemplateId = null and headerConfig set
    expect(prismaMock.paper.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          title: "JEE Main Vidyadhish Exam",
          headerTemplateId: null,
          headerConfig: expect.objectContaining({
            canvas: expect.objectContaining({
              version: 2,
              blocks: expect.arrayContaining([
                expect.objectContaining({
                  kind: "vidyadhishTable",
                  schoolName: "VIDYADHISH VIDHYASANKUL",
                  batch: "B1, B2",
                  className: "11-TH",
                  testType: "FULL SYLLABUS",
                  medium: "ENGLISH MEDIUM",
                }),
              ]),
            }),
          }),
        }),
      })
    );
  });

  it("getPaperForWizardEdit restores headerStyle and vidyadhishHeader from paper.headerConfig", async () => {
    prismaMock.paper.findFirst.mockResolvedValue({
      id: "paper-with-vidyadhish",
      title: "Science Paper",
      status: "DRAFT",
      totalMarks: 300,
      instructions: null,
      schoolHeader: null,
      headerTemplateId: null,
      headerTemplate: null,
      headerConfig: {
        version: 2,
        canvas: {
          width: 794,
          height: 180,
          background: "#ffffff",
          blocks: [
            {
              id: "blk-vtable",
              kind: "vidyadhishTable",
              x: 0,
              y: 0,
              width: 794,
              height: 180,
              schoolName: "CUSTOM VIDHYASANKUL",
              session: "2026-2027",
              examType: "UNIT TEST 1",
              batch: "BATCH A",
              className: "12-TH",
              testType: "CHAPTERWISE",
              medium: "GUJARATI MEDIUM",
              timeAllowed: "2 Hours",
              totalMarks: "100",
              date: "30-10-2026",
            },
          ],
        },
      },
      pageConfig: {
        size: "A4",
        orientation: "portrait",
        wizardState: {
          examId: "jee-main",
          languages: ["GUJARATI"],
          mode: "manual",
        },
      },
      setCount: 1,
      sections: [],
    });

    const result = await getPaperForWizardEdit("paper-with-vidyadhish");
    expect(result).not.toBeNull();
    expect(result?.headerStyle).toBe("vidyadhish");
    expect(result?.vidyadhishHeader).toEqual(
      expect.objectContaining({
        schoolName: "CUSTOM VIDHYASANKUL",
        session: "2026-2027",
        examType: "UNIT TEST 1",
        batch: "BATCH A",
        className: "12-TH",
        testType: "CHAPTERWISE",
        medium: "GUJARATI MEDIUM",
      })
    );
  });

  it("saveWizardDraftPaper persists customExamConfig, custom duration, and Vidyadhish header pre-fill", async () => {
    prismaMock.question.findMany.mockResolvedValue([
      { id: "q-custom-1", marks: 2, subjectId: "sub-sci-1" },
      { id: "q-custom-2", marks: 2, subjectId: "sub-sci-1" },
    ]);
    prismaMock.headerTemplate.findFirst.mockResolvedValue(null);
    prismaMock.paper.create.mockResolvedValue({ id: "paper-custom-1" });
    prismaMock.paperSection.create.mockResolvedValue({ id: "sec-custom-1" });

    const customExamConfig = {
      testType: "CHAPTER TEST 1",
      classLevelId: "cl-10",
      classLevelName: "Std 10",
      subjectIds: ["sub-sci-1"],
      durationMinutes: 45,
      totalMarks: 30,
      marksPerQuestion: 2,
      negativeMarks: 0,
    };

    const result = await saveWizardDraftPaper({
      title: "Std 10 Chapter Test 1",
      examId: "custom",
      languages: ["ENGLISH"],
      mode: "manual",
      totalMarks: 30,
      sections: [
        {
          title: "Section - SCIENCE",
          subjectCode: "SCIENCE",
          questionIds: ["q-custom-1", "q-custom-2"],
        },
      ],
      headerTemplateId: null,
      wizardState: {
        examId: "custom",
        languages: ["ENGLISH"],
        mode: "manual",
        customExamConfig,
        headerStyle: "vidyadhish",
      },
    });

    expect(result.success).toBe(true);
    expect(result.paperId).toBe("paper-custom-1");

    // Verify paper.create was called with custom duration: 45
    expect(prismaMock.paper.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          title: "Std 10 Chapter Test 1",
          duration: 45,
          pageConfig: expect.objectContaining({
            wizardState: expect.objectContaining({
              examId: "custom",
              customExamConfig: expect.objectContaining({
                testType: "CHAPTER TEST 1",
                classLevelName: "Std 10",
                durationMinutes: 45,
                marksPerQuestion: 2,
              }),
            }),
          }),
          headerConfig: expect.objectContaining({
            canvas: expect.objectContaining({
              blocks: expect.arrayContaining([
                expect.objectContaining({
                  kind: "vidyadhishTable",
                  examType: "CHAPTER TEST 1",
                  className: "Std 10",
                }),
              ]),
            }),
          }),
        }),
      })
    );
  });

  it("getPaperForWizardEdit restores customExamConfig and examId 'custom'", async () => {
    prismaMock.paper.findFirst.mockResolvedValue({
      id: "paper-custom-edit",
      title: "Std 10 Chapter Test 1",
      status: "DRAFT",
      totalMarks: 30,
      instructions: null,
      schoolHeader: null,
      headerTemplateId: null,
      headerTemplate: null,
      headerConfig: null,
      pageConfig: {
        size: "A4",
        orientation: "portrait",
        wizardState: {
          examId: "custom",
          languages: ["ENGLISH"],
          mode: "manual",
          customExamConfig: {
            testType: "CHAPTER TEST 1",
            classLevelId: "cl-10",
            classLevelName: "Std 10",
            subjectIds: ["sub-sci-1"],
            durationMinutes: 45,
            totalMarks: 30,
            marksPerQuestion: 2,
            negativeMarks: 0,
          },
        },
      },
      setCount: 1,
      sections: [],
    });

    const result = await getPaperForWizardEdit("paper-custom-edit");
    expect(result).not.toBeNull();
    expect(result?.examId).toBe("custom");
    expect(result?.customExamConfig).toEqual({
      testType: "CHAPTER TEST 1",
      classLevelId: "cl-10",
      classLevelName: "Std 10",
      subjectIds: ["sub-sci-1"],
      durationMinutes: 45,
      totalMarks: 30,
      marksPerQuestion: 2,
      negativeMarks: 0,
    });
  });

  it("getExamSubjectTaxonomy supports examId 'custom' and filters by customExamConfig", async () => {
    prismaMock.subject.findMany.mockResolvedValue([
      {
        id: "sub-sci-1",
        name: "Science",
        code: "SCIENCE",
        classLevelId: "cl-10",
        classLevel: { id: "cl-10", name: "Std 10", order: 1 },
        chapters: [
          {
            id: "ch-chem-1",
            name: "Chemical Reactions",
            order: 1,
            _count: { questions: 20 },
            topics: [
              {
                id: "top-chem-1",
                name: "Oxidation",
                order: 1,
                _count: { questions: 10 },
              },
            ],
          },
        ],
      },
    ]);

    const taxonomy = await getExamSubjectTaxonomy({
      examId: "custom",
      languages: ["ENGLISH"],
      customExamConfig: {
        testType: "CHAPTER TEST 1",
        classLevelId: "cl-10",
        classLevelName: "Std 10",
        subjectIds: ["sub-sci-1"],
        durationMinutes: 45,
        totalMarks: 30,
        marksPerQuestion: 2,
        negativeMarks: 0,
      },
    });

    expect(taxonomy.length).toBe(1);
    expect(taxonomy[0].code).toBe("SCIENCE");
    expect(taxonomy[0].marksPerQuestion).toBe(2);
    expect(taxonomy[0].standards[0].classLevelName).toBe("Std 10");
    expect(taxonomy[0].standards[0].chapters[0].name).toBe("Chemical Reactions");
    expect(taxonomy[0].standards[0].chapters[0].questionCount).toBe(20);
  });
});

