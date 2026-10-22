// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

// Mock the server actions
vi.mock("@/app/(dashboard)/dashboard/papers/actions", () => ({
  getLanguageQuestionCounts: vi.fn(async () => ({
    englishCount: 140,
    gujaratiCount: 95,
    totalForSelected: 95,
  })),
  getExamSubjectTaxonomy: vi.fn(async () => [
    {
      code: "PHYSICS",
      title: "ભૌતિક વિજ્ઞાન (Physics)",
      englishName: "Physics",
      marksPerQuestion: 4,
      standards: [
        {
          classLevelId: "std-12-id",
          classLevelName: "Std 12",
          subjectId: "sub-phys-id",
          subjectName: "ભૌતિક વિજ્ઞાન",
          chapters: [
            {
              id: "ch-phys-1",
              name: "વિદ્યુતભારો અને ક્ષેત્રો",
              order: 1,
              questionCount: 20,
              topics: [
                {
                  id: "topic-1",
                  name: "વિદ્યુતભાર અને તેના ગુણધર્મો",
                  order: 1,
                  questionCount: 10,
                },
                {
                  id: "topic-2",
                  name: "કુલંબનો નિયમ",
                  order: 2,
                  questionCount: 10,
                },
              ],
            },
          ],
        },
      ],
    },
    {
      code: "CHEMISTRY",
      title: "રસાયણ વિજ્ઞાન (Chemistry)",
      englishName: "Chemistry",
      marksPerQuestion: 4,
      standards: [
        {
          classLevelId: "std-12-id",
          classLevelName: "Std 12",
          subjectId: "sub-chem-id",
          subjectName: "રસાયણ વિજ્ઞાન",
          chapters: [
            {
              id: "ch-chem-1",
              name: "દ્રાવણો (Solutions)",
              order: 1,
              questionCount: 15,
              topics: [],
            },
          ],
        },
      ],
    },
    {
      code: "MATHEMATICS",
      title: "ગણિત (Mathematics)",
      englishName: "Mathematics",
      marksPerQuestion: 4,
      standards: [
        {
          classLevelId: "std-12-id",
          classLevelName: "Std 12",
          subjectId: "sub-math-id",
          subjectName: "ગણિત",
          chapters: [
            {
              id: "ch-math-1",
              name: "સંબંધ અને વિધેય",
              order: 1,
              questionCount: 12,
              topics: [],
            },
          ],
        },
      ],
    },
  ]),
  getChapterQuestionsAction: vi.fn(async (params: { chapterId: string; topicId?: string }) => {
    if (params.topicId === "topic-2") {
      return [
        {
          id: "q-2",
          code: "833402",
          questionText: "બે બિંદુવત વિદ્યુતભારો વચ્ચે પ્રવર્તતું કુલંબીય બળ $F$ શોધો.",
          questionType: "MCQ",
          difficulty: "MEDIUM",
          marks: 4,
          options: {
            choices: [
              { label: "A", text: "$F = k \\frac{q_1 q_2}{r^2}$" },
              { label: "B", text: "$F = k \\frac{q_1 q_2}{r}$" },
            ],
          },
          chapterId: "ch-phys-1",
          topicId: "topic-2",
          chapterName: "વિદ્યુતભારો અને ક્ષેત્રો",
          topicName: "કુલંબનો નિયમ",
        },
      ];
    }

    return [
      {
        id: "q-1",
        code: "979941",
        questionText: "વિદ્યુતભારનું ક્વોન્ટમીકરણ $q = ne$ સમીકરણ દ્વારા દર્શાવાય છે.",
        questionType: "MCQ",
        difficulty: "EASY",
        marks: 4,
        options: {
          choices: [
            { label: "A", text: "સાચું" },
            { label: "B", text: "ખોટું" },
          ],
        },
        chapterId: "ch-phys-1",
        topicId: "topic-1",
        chapterName: "વિદ્યુતભારો અને ક્ષેત્રો",
        topicName: "વિદ્યુતભાર અને તેના ગુણધર્મો",
      },
      {
        id: "q-2",
        code: "833402",
        questionText: "બે બિંદુવત વિદ્યુતભારો વચ્ચે પ્રવર્તતું કુલંબીય બળ $F$ શોધો.",
        questionType: "MCQ",
        difficulty: "MEDIUM",
        marks: 4,
        options: {
          choices: [
            { label: "A", text: "$F = k \\frac{q_1 q_2}{r^2}$" },
            { label: "B", text: "$F = k \\frac{q_1 q_2}{r}$" },
          ],
        },
        chapterId: "ch-phys-1",
        topicId: "topic-2",
        chapterName: "વિદ્યુતભારો અને ક્ષેત્રો",
        topicName: "કુલંબનો નિયમ",
      },
    ];
  }),
}));

import { PaperBuilderWizard } from "@/app/(dashboard)/dashboard/papers/new/paper-builder-wizard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

async function render(node: ReactNode): Promise<HTMLElement> {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root!.render(node);
  });
  return container;
}

afterEach(async () => {
  if (root) {
    await act(async () => root!.unmount());
  }
  container?.remove();
  root = null;
  container = null;
  document.body.innerHTML = "";
});

describe("Step 4 - Manual Question Selection", () => {
  it("navigates through Step 1 (JEE-Mains), Step 2 (Gujarati), Step 3 (Manual) to Step 4", async () => {
    const el = await render(
      <PaperBuilderWizard
        initialCounts={{ englishCount: 140, gujaratiCount: 95, totalForSelected: 95 }}
      />
    );

    // 1. Select JEE-Mains
    await act(async () => {
      (el.querySelector("#exam-card-jee-main") as HTMLElement).click();
    });

    // 2. Proceed to Step 2
    await act(async () => {
      (el.querySelector("#proceed-with-exam-btn") as HTMLElement).click();
    });

    // In Step 2: Uncheck English, Check Gujarati
    await act(async () => {
      (el.querySelector("#language-card-english") as HTMLElement).click();
      (el.querySelector("#language-card-gujarati") as HTMLElement).click();
    });

    // 3. Proceed to Step 3
    await act(async () => {
      (el.querySelector("#btn-proceed-step3") as HTMLElement).click();
    });

    // In Step 3: Select Manual mode
    await act(async () => {
      (el.querySelector("#creation-mode-manual") as HTMLElement).click();
    });

    // 4. Proceed to Step 4
    await act(async () => {
      (el.querySelector("#btn-proceed-step4") as HTMLElement).click();
    });

    // Verify 3 subject tabs exist
    expect(el.querySelector("#subject-tab-physics")).not.toBeNull();
    expect(el.querySelector("#subject-tab-chemistry")).not.toBeNull();
    expect(el.querySelector("#subject-tab-mathematics")).not.toBeNull();

    // Verify initial scores are 0 X 4 = 0
    expect(el.querySelector("#subject-score-physics")?.textContent).toBe("0 X 4 = 0");
    expect(el.querySelector("#subject-score-chemistry")?.textContent).toBe("0 X 4 = 0");
    expect(el.querySelector("#subject-score-mathematics")?.textContent).toBe("0 X 4 = 0");

    // Verify Gujarati chapter name is displayed under Std 12
    expect(el.textContent).toContain("Std 12");
    expect(el.textContent).toContain("વિદ્યુતભારો અને ક્ષેત્રો");

    // Verify the two chapter tabs exist: 1. All Questions, 2. Topic Wise
    expect(el.querySelector("#tab-all-questions")).not.toBeNull();
    expect(el.querySelector("#tab-topic-wise")).not.toBeNull();

    // Verify questions in All Questions
    expect(el.textContent).toContain("#979941");
    expect(el.textContent).toContain("#833402");

    // Select question q-1
    const selectBtnQ1 = el.querySelector("#select-question-btn-q-1") as HTMLElement;
    expect(selectBtnQ1).not.toBeNull();
    await act(async () => {
      selectBtnQ1.click();
    });

    // Verify Physics counter dynamically updated from 0 X 4 = 0 to 1 X 4 = 4!
    expect(el.querySelector("#subject-score-physics")?.textContent).toBe("1 X 4 = 4");

    // Select question q-2
    const selectBtnQ2 = el.querySelector("#select-question-btn-q-2") as HTMLElement;
    await act(async () => {
      selectBtnQ2.click();
    });

    // Verify Physics counter updated to 2 X 4 = 8!
    expect(el.querySelector("#subject-score-physics")?.textContent).toBe("2 X 4 = 8");

    // Switch to Topic Wise tab
    const topicTabBtn = el.querySelector("#tab-topic-wise") as HTMLElement;
    await act(async () => {
      topicTabBtn.click();
    });

    expect(el.textContent).toContain("Select a Topic to filter questions:");
    expect(el.textContent).toContain("વિદ્યુતભાર અને તેના ગુણધર્મો");
    expect(el.textContent).toContain("કુલંબનો નિયમ");
  });
});
