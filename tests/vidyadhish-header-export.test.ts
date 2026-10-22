// @vitest-environment node
import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/session", () => ({
  requireSession: vi.fn(),
  getSession: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({
  default: {},
}));

import {
  buildVidyadhishHeaderConfig,
  headerConfigToHTML,
  buildHeaderContext,
  type HeaderConfig,
} from "@/lib/paper-header";
import { buildPaperHTML, type PaperForExport } from "@/app/api/export-pdf/route";
import { DEFAULT_PAGE_CONFIG } from "@/lib/paper-page";

describe("Vidyadhish Grid Table - Header Generation & PDF Export", () => {
  const sampleVidyadhishData = {
    schoolName: "VIDYADHISH VIDHYASANKUL",
    session: "2025-2026",
    examType: "JEE MAIN MOCK TEST 1",
    batch: "B1, B2",
    className: "11-TH",
    testType: "FULL SYLLABUS",
    medium: "ENGLISH MEDIUM",
    timeAllowed: "3 Hours",
    totalMarks: "300",
    date: "25-10-2026",
  };

  it("buildVidyadhishHeaderConfig creates valid canvas HeaderConfig with vidyadhishTable block", () => {
    const config = buildVidyadhishHeaderConfig(sampleVidyadhishData);
    expect(config.canvas).toBeDefined();
    expect(config.canvas?.blocks).toHaveLength(1);

    const block = config.canvas?.blocks[0];
    expect(block?.kind).toBe("vidyadhishTable");
    if (block?.kind === "vidyadhishTable") {
      expect(block.schoolName).toBe("VIDYADHISH VIDHYASANKUL");
      expect(block.batch).toBe("B1, B2");
      expect(block.className).toBe("11-TH");
      expect(block.testType).toBe("FULL SYLLABUS");
      expect(block.medium).toBe("ENGLISH MEDIUM");
    }
  });

  it("headerConfigToHTML outputs structured 4-row grid table HTML", () => {
    const config = buildVidyadhishHeaderConfig(sampleVidyadhishData);
    const ctx = buildHeaderContext({
      paperTitle: "JEE Main Exam",
      date: new Date("2026-10-25"),
      className: "11-TH",
      subjectName: "Physics",
      totalMarks: 300,
      duration: 180,
      school: {
        name: "VIDYADHISH VIDHYASANKUL",
      },
    });

    const html = headerConfigToHTML(config, ctx, null);

    // Verify Vidyadhish table container
    expect(html).toContain('class="vidyadhish-header-table"');

    // Row 1: Time, School Name, Exam Type
    expect(html).toContain("Time:");
    expect(html).toContain("180 minutes");
    expect(html).toContain("VIDYADHISH VIDHYASANKUL");
    expect(html).toContain("JEE MAIN MOCK TEST 1");

    // Row 2: Max Marks, Session, Date
    expect(html).toContain("Max. Marks : 300");
    expect(html).toContain("2025-2026");
    expect(html).toContain("25 Oct 2026");

    // Row 3: Badges (BATCH, CLASS, TEST TYPE)
    expect(html).toContain("BATCH : B1, B2");
    expect(html).toContain("CLASS : 11-TH");
    expect(html).toContain("TEST TYPE : FULL SYLLABUS");

    // Row 4: MEDIUM banner
    expect(html).toContain("ENGLISH MEDIUM");
  });

  it("buildPaperHTML prioritizes paper.headerConfig with vidyadhishTable over school default header", () => {
    const vidyadhishConfig = buildVidyadhishHeaderConfig(sampleVidyadhishData);

    const paper: PaperForExport = {
      id: "paper-1",
      title: "JEE Main Official Exam",
      setCount: 1,
      passingMarks: null,
      instructions: "No negative marking",
      watermarkText: null,
      totalMarks: 300,
      duration: 180,
      createdAt: new Date("2026-10-25"),
      schoolHeader: "Default School Header Text",
      headerConfig: vidyadhishConfig,
      headerTemplate: null,
      subject: null,
      school: {
        name: "General School Name",
        address: null,
        phone: null,
        board: null,
        academicYear: null,
        logoUrl: null,
        headerConfig: {
          rows: [
            {
              id: "r1",
              columns: [{ id: "c1", content: "School Profile Default Header", align: "center", bold: true, uppercase: true, fontSize: 16 }],
            },
          ],
        },
      },
      pageConfig: DEFAULT_PAGE_CONFIG,
      sections: [
        {
          title: "Section - PHYSICS",
          instructions: null,
          totalMarks: 100,
          negativeMarks: null,
          questions: [
            {
              order: 1,
              marksOverride: null,
              question: {
                questionText: "What is acceleration due to gravity?",
                questionType: "MCQ",
                marks: 4,
                options: [
                  { label: "A", text: "9.8 m/s^2", isCorrect: true },
                  { label: "B", text: "8.9 m/s^2", isCorrect: false },
                ],
                answerKey: "A",
                explanation: null,
              },
            },
          ],
        },
      ],
    };

    const html = buildPaperHTML(paper, false, DEFAULT_PAGE_CONFIG, "paper", null);

    // Must render Vidyadhish table, NOT the default school rows or plain text
    expect(html).toContain('class="vidyadhish-header-table"');
    expect(html).toContain("VIDYADHISH VIDHYASANKUL");
    expect(html).toContain("ENGLISH MEDIUM");
    expect(html).not.toContain("School Profile Default Header");
    expect(html).not.toContain("Default School Header Text");
  });

  it("buildPaperHTML falls back to wizardState.vidyadhishHeader if paper.headerConfig is null", () => {
    const paper: PaperForExport = {
      id: "paper-2",
      title: "JEE Main Exam 2",
      setCount: 1,
      passingMarks: null,
      instructions: null,
      watermarkText: null,
      totalMarks: 300,
      duration: 180,
      createdAt: new Date("2026-10-25"),
      schoolHeader: "Default School Header Text",
      headerConfig: null, // Null in database, but wizardState has it
      headerTemplate: null,
      subject: null,
      school: {
        name: "Default School Name",
        address: null,
        phone: null,
        board: null,
        academicYear: null,
        logoUrl: null,
        headerConfig: null,
      },
      pageConfig: {
        ...DEFAULT_PAGE_CONFIG,
        wizardState: {
          examId: "jee-main",
          languages: ["ENGLISH"],
          mode: "manual",
          headerStyle: "vidyadhish",
          vidyadhishHeader: {
            ...sampleVidyadhishData,
            schoolName: "FALLBACK VIDHYASANKUL",
            batch: "BATCH C",
          },
        },
      },
      sections: [],
    };

    const html = buildPaperHTML(paper, false, DEFAULT_PAGE_CONFIG, "paper", null);

    // Must render Vidyadhish table with fallback values
    expect(html).toContain('class="vidyadhish-header-table"');
    expect(html).toContain("FALLBACK VIDHYASANKUL");
    expect(html).toContain("BATCH C");
    expect(html).not.toContain("Default School Header Text");
  });
});
