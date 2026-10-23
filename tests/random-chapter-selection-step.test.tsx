// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

// Mock router
const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}));

// Mock sonner
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock server actions
const mockGetExamSubjectTaxonomy = vi.fn(async (_args?: any) => [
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
          {
            id: "ch-phys-2",
            name: "પ્રવાહ વિદ્યુત",
            order: 2,
            questionCount: 20,
            topics: [
              {
                id: "topic-3",
                name: "વિદ્યુતપ્રવાહ અને ઓહ્મનો નિયમ",
                order: 1,
                questionCount: 20,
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
            name: "દ્રાવણો",
            order: 1,
            questionCount: 15,
            topics: [],
          },
        ],
      },
    ],
  },
]);

const mockSampleRandomQuestionsAction = vi.fn(async (_args?: any) => ({
  success: true,
  selectedQuestionsMap: {
    PHYSICS: ["q-rand-1", "q-rand-2", "q-rand-3"],
  },
  totalPicked: 3,
}));

const mockGetSelectedQuestionsDetailsAction = vi.fn(async (_args?: any) => [
  {
    id: "q-rand-1",
    code: "112233",
    questionText: "રેન્ડમ પ્રશ્ન ૧ (Random Question 1)",
    questionType: "MCQ",
    difficulty: "EASY",
    marks: 4,
    options: { choices: [{ label: "A", text: "Option A" }] },
    answerKey: "A",
    explanation: null,
    subjectId: "sub-phys",
    subjectName: "ભૌતિક વિજ્ઞાન",
    chapterId: "ch-phys-1",
    chapterName: "વિદ્યુતભારો અને ક્ષેત્રો",
    topicId: "topic-1",
    topicName: "વિદ્યુતભાર અને તેના ગુણધર્મો",
  },
]);

const mockGetLanguageQuestionCounts = vi.fn(async (_args?: any) => ({
  englishCount: 100,
  gujaratiCount: 80,
  totalForSelected: 80,
}));

vi.mock("@/app/(dashboard)/dashboard/papers/actions", () => ({
  getExamSubjectTaxonomy: (args: any) => mockGetExamSubjectTaxonomy(args),
  sampleRandomQuestionsAction: (args: any) => mockSampleRandomQuestionsAction(args),
  getSelectedQuestionsDetailsAction: (args: any) => mockGetSelectedQuestionsDetailsAction(args),
  getLanguageQuestionCounts: (args: any) => mockGetLanguageQuestionCounts(args),
  saveWizardDraftPaper: vi.fn(async () => ({ success: true, paperId: "paper-draft-id" })),
}));

import {
  PaperBuilderWizard,
  formatDurationLabel,
} from "@/app/(dashboard)/dashboard/papers/new/paper-builder-wizard";
import { RandomChapterSelectionStep } from "@/app/(dashboard)/dashboard/papers/new/random-chapter-selection-step";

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
  vi.clearAllMocks();
});

describe("Random Mode - Chapter & Topic Selection Workflow", () => {
  it("renders RandomChapterSelectionStep with standard-wise chapters, checkboxes, and topics inspector", async () => {
    const onToggleChapter = vi.fn();
    const onToggleTopic = vi.fn();
    const onSelectAll = vi.fn();
    const onDeselectAll = vi.fn();
    const onChangeCount = vi.fn();
    const onProceed = vi.fn();

    const el = await render(
      <RandomChapterSelectionStep
        examId="jee-main"
        selectedExamName="JEE-Mains"
        selectedLanguages={["GUJARATI"]}
        selectedLanguagesSummary="Gujarati"
        selectedModeName="Random"
        selectedChapterIds={["ch-phys-1"]}
        selectedTopicIds={["topic-1"]}
        onToggleChapter={onToggleChapter}
        onToggleTopic={onToggleTopic}
        onSelectAllTopicsInChapter={onSelectAll}
        onDeselectAllTopicsInChapter={onDeselectAll}
        questionsCountMap={{ PHYSICS: 25, CHEMISTRY: 25 }}
        onChangeQuestionsCount={onChangeCount}
        onBack={vi.fn()}
        onProceed={onProceed}
      />
    );

    // Verify step title
    expect(el.textContent).toContain("Select Chapters & Topics for Random Generation");

    // Verify standards and chapters
    expect(el.textContent).toContain("Std 12");
    expect(el.textContent).toContain("વિદ્યુતભારો અને ક્ષેત્રો");
    expect(el.textContent).toContain("પ્રવાહ વિદ્યુત");

    // Verify topics for active chapter
    expect(el.textContent).toContain("વિદ્યુતભાર અને તેના ગુણધર્મો");
    expect(el.textContent).toContain("કુલંબનો નિયમ");

    // Verify checkboxes exist
    const chCheckbox = el.querySelector("#checkbox-chapter-ch-phys-1");
    expect(chCheckbox).not.toBeNull();

    const topicCheckbox = el.querySelector("#checkbox-topic-topic-1");
    expect(topicCheckbox).not.toBeNull();

    // Verify Select All & Deselect All buttons exist
    expect(el.querySelector("#btn-select-all-topics")).not.toBeNull();
    expect(el.querySelector("#btn-deselect-all-topics")).not.toBeNull();

    // Verify Generate Paper button exists
    const generateBtn = el.querySelector("#btn-generate-random-paper");
    expect(generateBtn).not.toBeNull();
  });

  it("navigates through wizard from Step 1 to Step 3 Random, selects chapters/topics in Step 4, and generates paper in Step 5", async () => {
    const el = await render(<PaperBuilderWizard />);

    // 1. Step 1: Select JEE-Mains
    await act(async () => {
      (el.querySelector("#exam-card-jee-main") as HTMLElement).click();
    });
    await act(async () => {
      (el.querySelector("#proceed-with-exam-btn") as HTMLElement).click();
    });

    // 2. Step 2: Language Selection (select Gujarati)
    await act(async () => {
      (el.querySelector("#language-card-english") as HTMLElement).click();
      (el.querySelector("#language-card-gujarati") as HTMLElement).click();
    });
    await act(async () => {
      (el.querySelector("#btn-proceed-step3") as HTMLElement).click();
    });

    // 3. Step 3: Select RANDOM mode
    const randomCard = el.querySelector("#creation-mode-random") as HTMLElement;
    expect(randomCard).not.toBeNull();
    await act(async () => {
      randomCard.click();
    });

    // Click Continue to Next Step (Step 4)
    await act(async () => {
      (el.querySelector("#btn-proceed-step4") as HTMLElement).click();
    });

    // Now in Step 4 Random Selection!
    expect(el.textContent).toContain("Random Mode Selection");
    expect(el.textContent).toContain("Select Chapters & Topics for Random Generation");

    // Select Chapter 1 by clicking its checkbox
    const ch1Checkbox = el.querySelector("#checkbox-chapter-ch-phys-1") as HTMLElement;
    expect(ch1Checkbox).not.toBeNull();
    await act(async () => {
      ch1Checkbox.click();
    });

    // Click "Generate Paper with Random Questions"
    const generateBtn = el.querySelector("#btn-generate-random-paper") as HTMLElement;
    expect(generateBtn).not.toBeNull();

    await act(async () => {
      generateBtn.click();
    });

    // Verify sampleRandomQuestionsAction was called
    expect(mockSampleRandomQuestionsAction).toHaveBeenCalledTimes(1);

    // Verify it transitioned to Step 5 (PDF Layout & Branding Setup)
    expect(el.textContent).toContain("Step 5: PDF Layout & Branding Setup");
    expect(el.textContent).toContain("Exam Branding & Paper Layout");

    // Click Save & Continue to Questions Preview (Step 6)
    const proceedToStep6Btn = el.querySelector("#btn-proceed-to-step6") as HTMLButtonElement;
    expect(proceedToStep6Btn).not.toBeNull();

    await act(async () => {
      proceedToStep6Btn.click();
    });

    // Verify it transitioned to Step 6 (Questions Preview & Refinement)
    expect(el.textContent).toContain("Step 6: Questions Preview & Refinement");
    expect(el.textContent).toContain("Full Question & Option Preview");
    expect(el.textContent).toContain("Replace");
    expect(el.textContent).toContain("Convert to Numeric");

    // Click Proceed to Final Step (Step 7)
    const proceedToFinalBtn = el.querySelector("#proceed-to-final-review-btn") as HTMLButtonElement;
    expect(proceedToFinalBtn).not.toBeNull();

    await act(async () => {
      proceedToFinalBtn.click();
    });

    // Verify it transitioned to Step 7 (Final Step)
    expect(el.textContent).toContain("Step 7: Final Step");
    expect(el.textContent).toContain("Paper Summary & Review");

    // Verify Save Paper and Next buttons exist in Step 7
    expect(el.querySelector("#save-paper-btn")).not.toBeNull();
    expect(el.querySelector("#next-step-btn")).not.toBeNull();
  });

  it("formats exam duration labels accurately for hours and minutes", () => {
    expect(formatDurationLabel(60)).toBe("1 Hour");
    expect(formatDurationLabel(120)).toBe("2 Hours");
    expect(formatDurationLabel(180)).toBe("3 Hours");
    expect(formatDurationLabel(45)).toBe("45 Minutes");
    expect(formatDurationLabel(90)).toBe("1 hr 30 min");
    expect(formatDurationLabel(undefined)).toBe("3 Hours");
  });

  it("calculates custom exam target questions (50 Qs) and requests 50 questions when generating paper", async () => {
    const onProceed = vi.fn();
    const onChangeCount = vi.fn();

    const customExamConfig = {
      testType: "UNIT TEST 1",
      durationMinutes: 60,
      totalMarks: 50,
      marksPerQuestion: 1,
      subjectIds: ["sub-phys"],
    };

    mockGetExamSubjectTaxonomy.mockResolvedValueOnce([
      {
        code: "PHYSICS",
        title: "ભૌતિક વિજ્ઞાન (Physics)",
        englishName: "Physics",
        marksPerQuestion: 1,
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
                ],
              },
            ],
          },
        ],
      },
    ]);

    const el = await render(
      <RandomChapterSelectionStep
        examId="custom"
        selectedExamName="UNIT TEST 1"
        selectedLanguages={["GUJARATI"]}
        selectedLanguagesSummary="Gujarati"
        selectedModeName="Random"
        customExamConfig={customExamConfig}
        selectedChapterIds={["ch-phys-1"]}
        selectedTopicIds={["topic-1"]}
        onToggleChapter={vi.fn()}
        onToggleTopic={vi.fn()}
        onSelectAllTopicsInChapter={vi.fn()}
        onDeselectAllTopicsInChapter={vi.fn()}
        questionsCountMap={{ PHYSICS: 50 }}
        onChangeQuestionsCount={onChangeCount}
        onBack={vi.fn()}
        onProceed={onProceed}
      />
    );

    // Button should display 50 Qs • 50 Marks (NOT 100 Qs • 100 Marks!)
    const generateBtn = el.querySelector("#btn-generate-random-paper") as HTMLElement;
    expect(generateBtn).not.toBeNull();
    expect(generateBtn.textContent).toContain("Generate Paper (50 Qs • 50 Marks)");

    // Preset button for 50 Qs should exist
    const preset50 = Array.from(el.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "50 Qs"
    );
    expect(preset50).not.toBeUndefined();

    // Click generate paper
    await act(async () => {
      generateBtn.click();
    });

    // Verify sampleRandomQuestionsAction was called with questionCount = 50
    expect(mockSampleRandomQuestionsAction).toHaveBeenCalledWith(
      expect.objectContaining({
        subjectSelections: expect.objectContaining({
          PHYSICS: expect.objectContaining({
            questionCount: 50,
          }),
        }),
      })
    );
  });
});
