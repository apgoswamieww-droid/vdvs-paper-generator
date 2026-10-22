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
  renderHorizontalAnswerKeyTable,
  buildAnswerKeyBody,
  type PaperForExport,
} from "@/app/api/export-pdf/route";

describe("Answer Key Export - Simple Black & White Horizontal Table", () => {
  it("renders a clean black-and-white horizontal table with 10 columns per row", () => {
    const items = [
      { number: 1, answer: "A" },
      { number: 2, answer: "B" },
      { number: 3, answer: "C" },
      { number: 4, answer: "D" },
      { number: 5, answer: "A" },
      { number: 6, answer: "B" },
      { number: 7, answer: "C" },
      { number: 8, answer: "D" },
      { number: 9, answer: "A" },
      { number: 10, answer: "B" },
      { number: 11, answer: "C" },
      { number: 12, answer: "D" },
    ];

    const html = renderHorizontalAnswerKeyTable(items);

    // Verify it uses the black-and-white table class
    expect(html).toContain('<table class="ak-bw-table">');

    // Verify Q. No. and Ans. labels are present in the lead cells
    expect(html).toContain('<th class="ak-lead-cell">Q. No.</th>');
    expect(html).toContain('<th class="ak-lead-cell">Ans.</th>');

    // Verify question numbers 1 through 12
    expect(html).toContain("<th>1</th>");
    expect(html).toContain("<th>10</th>");
    expect(html).toContain("<th>11</th>");
    expect(html).toContain("<th>12</th>");

    // Verify answers are bolded inside cells
    expect(html).toContain("<strong>A</strong>");
    expect(html).toContain("<strong>C</strong>");

    // Verify padding cells for the incomplete second chunk (10 - 2 = 8 empty cells)
    expect(html).toContain('<th class="ak-empty-cell">&nbsp;</th>');
    expect(html).toContain('<td class="ak-empty-cell">&nbsp;</td>');
  });

  it("renders section-wise when paper has multiple sections", () => {
    const multiSectionPaper: PaperForExport = {
      id: "paper-multi",
      title: "JEE Mains Mock Test",
      setCount: 1,
      totalMarks: 200,
      passingMarks: null,
      duration: 180,
      instructions: null,
      schoolHeader: null,
      watermarkText: null,
      pageConfig: null,
      createdAt: new Date(),
      headerTemplate: null,
      subject: { name: "Physics & Chemistry", classLevel: { name: "12th" } },
      school: null,
      sections: [
        {
          title: "Section A: Physics",
          instructions: null,
          totalMarks: 100,
          negativeMarks: null,
          questions: [
            {
              order: 1,
              marksOverride: null,
              question: {
                questionText: "Q1",
                questionType: "MCQ",
                marks: 4,
                options: null,
                answerKey: "A",
                explanation: "exp1",
              },
            },
            {
              order: 2,
              marksOverride: null,
              question: {
                questionText: "Q2",
                questionType: "MCQ",
                marks: 4,
                options: null,
                answerKey: "B",
                explanation: "exp2",
              },
            },
          ],
        },
        {
          title: "Section B: Chemistry",
          instructions: null,
          totalMarks: 100,
          negativeMarks: null,
          questions: [
            {
              order: 1,
              marksOverride: null,
              question: {
                questionText: "Q3",
                questionType: "MCQ",
                marks: 4,
                options: null,
                answerKey: "C",
                explanation: "exp3",
              },
            },
          ],
        },
      ],
    };

    const html = buildAnswerKeyBody(multiSectionPaper);

    // Must have the Answer Key document heading
    expect(html).toContain("<h1>Answer Key</h1>");
    expect(html).toContain("JEE Mains Mock Test");

    // Must render section-wise headers
    expect(html).toContain("Section A: Physics");
    expect(html).toContain("Section B: Chemistry");
    expect(html).toContain('<div class="ak-section-header">');

    // Must render horizontal tables
    expect(html).toContain('<table class="ak-bw-table">');
    expect(html).toContain("<strong>A</strong>");
    expect(html).toContain("<strong>B</strong>");
    expect(html).toContain("<strong>C</strong>");
  });

  it("renders a simple horizontal table directly when sections are not available (single section)", () => {
    const singleSectionPaper: PaperForExport = {
      id: "paper-single",
      title: "Physics Unit Test 1",
      setCount: 1,
      totalMarks: 40,
      passingMarks: null,
      duration: 60,
      instructions: null,
      schoolHeader: null,
      watermarkText: null,
      pageConfig: null,
      createdAt: new Date(),
      headerTemplate: null,
      subject: { name: "Physics", classLevel: null },
      school: null,
      sections: [
        {
          title: "General",
          instructions: null,
          totalMarks: 40,
          negativeMarks: null,
          questions: [
            {
              order: 1,
              marksOverride: null,
              question: {
                questionText: "Q1",
                questionType: "MCQ",
                marks: 4,
                options: null,
                answerKey: "D",
                explanation: null,
              },
            },
            {
              order: 2,
              marksOverride: null,
              question: {
                questionText: "Q2",
                questionType: "MCQ",
                marks: 4,
                options: null,
                answerKey: "A",
                explanation: null,
              },
            },
          ],
        },
      ],
    };

    const html = buildAnswerKeyBody(singleSectionPaper);

    // Must have the Answer Key document heading
    expect(html).toContain("<h1>Answer Key</h1>");
    expect(html).toContain("Physics Unit Test 1");

    // Sections are not available: must NOT render ak-section-header
    expect(html).not.toContain('<div class="ak-section-header">');
    expect(html).not.toContain("General");

    // Must render the simple horizontal table inside ak-single-block
    expect(html).toContain('<div class="ak-single-block">');
    expect(html).toContain('<table class="ak-bw-table">');
    expect(html).toContain('<th class="ak-lead-cell">Q. No.</th>');
    expect(html).toContain("<strong>D</strong>");
    expect(html).toContain("<strong>A</strong>");
  });

  it("resolves full option text in answerKey to choice label and keeps horizontal table", () => {
    const paperWithFullTextAnswers: PaperForExport = {
      id: "paper-full-text",
      title: "JEE-Mains Examination Paper",
      setCount: 1,
      totalMarks: 100,
      passingMarks: null,
      duration: 180,
      instructions: null,
      schoolHeader: null,
      watermarkText: null,
      pageConfig: null,
      createdAt: new Date(),
      headerTemplate: null,
      subject: { name: "Physics", classLevel: null },
      school: null,
      sections: [
        {
          title: "Physics",
          instructions: null,
          totalMarks: 100,
          negativeMarks: null,
          questions: [
            {
              order: 1,
              marksOverride: null,
              question: {
                questionText: "Q1",
                questionType: "MCQ",
                marks: 4,
                options: {
                  kind: "mcq",
                  choices: [
                    { label: "A", text: "Option A text" },
                    { label: "B", text: "સંતુલન સ્થિતિમાં તે કોષમાંથી કોઈ પ્રવાહ ખેંચતું નથી (શૂન્ય પ્રવાહ પદ્ધતિ)." },
                    { label: "C", text: "Option C text" },
                    { label: "D", text: "Option D text" },
                  ],
                },
                answerKey: "સંતુલન સ્થિતિમાં તે કોષમાંથી કોઈ પ્રવાહ ખેંચતું નથી (શૂન્ય પ્રવાહ પદ્ધતિ).",
                explanation: null,
              },
            },
            {
              order: 2,
              marksOverride: null,
              question: {
                questionText: "Q2",
                questionType: "MCQ",
                marks: 4,
                options: {
                  kind: "mcq",
                  choices: [
                    { label: "A", text: "Ans A" },
                    { label: "B", text: "Ans B" },
                    { label: "C", text: "42 \\times 10^3 \\Omega \\pm 5% (42 k\\Omega \\pm 5%)" },
                    { label: "D", text: "Ans D" },
                  ],
                },
                answerKey: "42 × 10³ Ω ± 5% (42 kΩ ± 5%)",
                explanation: null,
              },
            },
          ],
        },
      ],
    };

    const html = buildAnswerKeyBody(paperWithFullTextAnswers);

    // Must resolve Q1 to "B" and Q2 to "C"
    expect(html).toContain("<strong>B</strong>");
    expect(html).toContain("<strong>C</strong>");

    // Must be horizontal table, NEVER vertical long table
    expect(html).toContain('<table class="ak-bw-table">');
    expect(html).not.toContain("ak-bw-long-table");
    expect(html).not.toContain("સંતુલન સ્થિતિમાં");
  });

  it("renders '*' in table cells for descriptive / short answers and outputs them below the table", () => {
    const paperWithShortAnswers: PaperForExport = {
      id: "paper-short-answers",
      title: "JEE-Mains Examination Paper (English + Gujarati)",
      setCount: 1,
      totalMarks: 100,
      passingMarks: null,
      duration: 180,
      instructions: null,
      schoolHeader: null,
      watermarkText: null,
      pageConfig: null,
      createdAt: new Date(),
      headerTemplate: null,
      subject: { name: "Physics", classLevel: null },
      school: null,
      sections: [
        {
          title: "Physics",
          instructions: null,
          totalMarks: 100,
          negativeMarks: null,
          questions: [
            {
              order: 1,
              marksOverride: null,
              question: {
                questionText: "MCQ Q1",
                questionType: "MCQ",
                marks: 4,
                options: {
                  kind: "mcq",
                  choices: [
                    { label: "A", text: "Opt A" },
                    { label: "B", text: "Opt B" },
                  ],
                },
                answerKey: "B",
                explanation: null,
              },
            },
            {
              order: 2,
              marksOverride: null,
              question: {
                questionText: "Short Answer Q2",
                questionType: "SHORT_ANSWER",
                marks: 2,
                options: null,
                answerKey: "સંતુલન સ્થિતિમાં તે કોષમાંથી કોઈ પ્રવાહ ખેંચતું નથી (શૂન્ય પ્રવાહ પદ્ધતિ).",
                explanation: null,
              },
            },
            {
              order: 3,
              marksOverride: null,
              question: {
                questionText: "MCQ Q3",
                questionType: "MCQ",
                marks: 4,
                options: {
                  kind: "mcq",
                  choices: [
                    { label: "A", text: "Opt A" },
                    { label: "B", text: "Opt B" },
                    { label: "C", text: "Opt C" },
                  ],
                },
                answerKey: "C",
                explanation: null,
              },
            },
          ],
        },
      ],
    };

    const html = buildAnswerKeyBody(paperWithShortAnswers);

    // Q1 should be "B", Q2 should be "*", Q3 should be "C" inside the table
    expect(html).toContain("<strong>B</strong>");
    expect(html).toContain("<strong>*</strong>");
    expect(html).toContain("<strong>C</strong>");

    // The table cell must NOT contain the full sentence
    const tablePart = html.substring(0, html.indexOf("ak-descriptive-section"));
    expect(tablePart).not.toContain("સંતુલન સ્થિતિમાં");

    // The descriptive section below must contain the full answer
    expect(html).toContain('<div class="ak-descriptive-section">');
    expect(html).toContain("Descriptive / Short Answers");
    expect(html).toContain("Q. 2:");
    expect(html).toContain("સંતુલન સ્થિતિમાં તે કોષમાંથી કોઈ પ્રવાહ ખેંચતું નથી (શૂન્ય પ્રવાહ પદ્ધતિ).");
  });
});
