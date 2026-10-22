// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

// Mock sonner toast
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock actions
const mockQuestionsData = [
  {
    id: "q-1",
    code: "PHY001",
    questionText: "What is the acceleration due to gravity on Earth surface?",
    questionType: "MCQ",
    difficulty: "EASY",
    marks: 4,
    options: {
      choices: [
        { label: "A", text: "9.8 m/s^2", isCorrect: true },
        { label: "B", text: "8.9 m/s^2", isCorrect: false },
        { label: "C", text: "10.8 m/s^2", isCorrect: false },
        { label: "D", text: "7.8 m/s^2", isCorrect: false },
      ],
    },
    answerKey: "A",
    explanation: "Standard acceleration due to gravity g = 9.8 m/s^2",
    subjectId: "sub-phys",
    subjectName: "Physics",
    subjectCode: "PHYSICS",
    chapterId: "ch-grav",
    chapterName: "Gravitation",
    topicId: "top-acc",
    topicName: "Acceleration due to Gravity",
  },
  {
    id: "q-2",
    code: "PHY002",
    questionText: "Calculate the escape velocity from Earth in km/s.",
    questionType: "NUMERIC",
    difficulty: "MEDIUM",
    marks: 4,
    options: null,
    answerKey: "11.2",
    explanation: "v_e = sqrt(2GM/R) = 11.2 km/s",
    subjectId: "sub-phys",
    subjectName: "Physics",
    subjectCode: "PHYSICS",
    chapterId: "ch-grav",
    chapterName: "Gravitation",
    topicId: "top-esc",
    topicName: "Escape Velocity",
  },
];

const mockGetSelectedQuestionsDetailsAction = vi.fn(async (_ids: string[]) => mockQuestionsData);

const mockGetReplacementQuestionsAction = vi.fn(async (_input: any) => ({
  success: true,
  sourceQuestion: {
    chapterName: "Gravitation",
    topicName: "Acceleration due to Gravity",
    subjectName: "Physics",
  },
  questions: [
    {
      id: "q-repl-1",
      code: "PHY099",
      questionText: "Alternative gravity question from the same topic?",
      questionType: "MCQ",
      difficulty: "EASY",
      marks: 4,
      options: {
        choices: [
          { label: "A", text: "9.8 m/s^2", isCorrect: true },
          { label: "B", text: "5.0 m/s^2", isCorrect: false },
        ],
      },
      answerKey: "A",
      explanation: "Test explanation",
      subjectName: "Physics",
      chapterName: "Gravitation",
      topicName: "Acceleration due to Gravity",
      isSameTopic: true,
      isSameChapter: true,
    },
  ],
}));

const mockConvertQuestionTypeAction = vi.fn(async (input: any) => {
  if (input.targetType === "NUMERIC") {
    return {
      success: true,
      question: {
        ...mockQuestionsData[0],
        questionType: "NUMERIC",
        answerKey: input.customAnswerKey || "9.8",
      },
    };
  } else {
    return {
      success: true,
      question: {
        ...mockQuestionsData[1],
        questionType: "MCQ",
        answerKey: "A",
      },
    };
  }
});

vi.mock("@/app/(dashboard)/dashboard/papers/actions", () => ({
  getSelectedQuestionsDetailsAction: (ids: any) => mockGetSelectedQuestionsDetailsAction(ids),
  getReplacementQuestionsAction: (input: any) => mockGetReplacementQuestionsAction(input),
  convertQuestionTypeAction: (input: any) => mockConvertQuestionTypeAction(input),
}));

import { QuestionPreviewStep } from "@/app/(dashboard)/dashboard/papers/new/question-preview-step";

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

describe("Step 6: QuestionPreviewStep", () => {
  const defaultProps = {
    selectedQuestionsMap: { PHYSICS: ["q-1", "q-2"] },
    selectedLanguages: ["ENGLISH"],
    selectedLanguagesSummary: "English",
    selectedExamName: "JEE-Mains",
    onReplaceQuestion: vi.fn(),
    onBack: vi.fn(),
    onProceed: vi.fn(),
  };

  it("renders full preview of questions, options, badges, and formulas", async () => {
    const el = await render(<QuestionPreviewStep {...defaultProps} />);

    // Step Header
    expect(el.textContent).toContain("Step 6: Questions Preview & Refinement");
    expect(el.textContent).toContain("Full Question & Option Preview");

    // Summary counts
    expect(el.textContent).toContain("2 Questions");
    expect(el.textContent).toContain("8 Marks");
    expect(el.textContent).toContain("1 MCQ");
    expect(el.textContent).toContain("1 Numeric");

    // Question 1 (MCQ) content
    expect(el.textContent).toContain("What is the acceleration due to gravity on Earth surface?");
    expect(el.textContent).toContain("9.8 m/s^2");
    expect(el.textContent).toContain("8.9 m/s^2");
    expect(el.textContent).toContain("Correct"); // badge on Option A

    // Question 2 (NUMERIC) content
    expect(el.textContent).toContain("Calculate the escape velocity from Earth in km/s.");
    expect(el.textContent).toContain("Numerical Value Question");
    expect(el.textContent).toContain("11.2");

    // Action buttons present on cards
    expect(el.querySelector("#replace-btn-q-1")).not.toBeNull();
    expect(el.querySelector("#convert-numeric-btn-q-1")).not.toBeNull();
    expect(el.querySelector("#replace-btn-q-2")).not.toBeNull();
    expect(el.querySelector("#convert-mcq-btn-q-2")).not.toBeNull();
  });

  it("handles Replace button: opens modal with same chapter & topic candidates, and confirms replacement", async () => {
    const onReplaceQuestion = vi.fn();
    const el = await render(
      <QuestionPreviewStep {...defaultProps} onReplaceQuestion={onReplaceQuestion} />
    );

    const replaceBtn = el.querySelector("#replace-btn-q-1") as HTMLElement;
    expect(replaceBtn).not.toBeNull();

    // Click Replace
    await act(async () => {
      replaceBtn.click();
    });

    // Verify modal appears and action was called
    expect(mockGetReplacementQuestionsAction).toHaveBeenCalledWith({
      questionId: "q-1",
      excludeQuestionIds: ["q-1", "q-2"],
    });

    expect(el.textContent).toContain("Replace Question #PHY001");
    expect(el.textContent).toContain("Gravitation");
    expect(el.textContent).toContain("Acceleration due to Gravity");
    expect(el.textContent).toContain("Alternative gravity question from the same topic?");

    // Click "Swap into Paper" button
    const swapBtn = el.querySelector("#confirm-swap-q-repl-1") as HTMLElement;
    expect(swapBtn).not.toBeNull();

    await act(async () => {
      swapBtn.click();
    });

    // onReplaceQuestion called with subjectCode, oldId, newId
    expect(onReplaceQuestion).toHaveBeenCalledWith("PHYSICS", "q-1", "q-repl-1");

    // Question #PHY099 is now in preview
    expect(el.textContent).toContain("Alternative gravity question from the same topic?");
  });

  it("handles Convert to Numeric: pre-fills detected numeric answer and converts question", async () => {
    const el = await render(<QuestionPreviewStep {...defaultProps} />);

    const convertNumericBtn = el.querySelector("#convert-numeric-btn-q-1") as HTMLElement;
    expect(convertNumericBtn).not.toBeNull();

    // Click Convert to Numeric
    await act(async () => {
      convertNumericBtn.click();
    });

    // Modal opens
    expect(el.textContent).toContain("Convert to Numeric Question");
    expect(el.textContent).toContain("Question #PHY001 will print as a numerical answer question.");

    // Input has pre-filled numeric answer extracted from correct option (9.8 m/s^2 -> 9.8)
    const answerInput = el.querySelector("input[placeholder='e.g. 15.5 or 42']") as HTMLInputElement;
    expect(answerInput).not.toBeNull();
    expect(answerInput.value).toContain("9.8");

    // Click Confirm & Convert
    const confirmBtn = Array.from(el.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Confirm & Convert to Numeric")
    );
    expect(confirmBtn).toBeDefined();

    await act(async () => {
      confirmBtn!.click();
    });

    expect(mockConvertQuestionTypeAction).toHaveBeenCalledWith({
      questionId: "q-1",
      targetType: "NUMERIC",
      customAnswerKey: expect.stringContaining("9.8"),
    });
  });

  it("handles Convert to MCQ for numeric questions", async () => {
    const el = await render(<QuestionPreviewStep {...defaultProps} />);

    const convertMcqBtn = el.querySelector("#convert-mcq-btn-q-2") as HTMLElement;
    expect(convertMcqBtn).not.toBeNull();

    await act(async () => {
      convertMcqBtn.click();
    });

    expect(mockConvertQuestionTypeAction).toHaveBeenCalledWith({
      questionId: "q-2",
      targetType: "MCQ",
      customAnswerKey: undefined,
    });
  });

  it("navigates back and forward with onBack and onProceed", async () => {
    const onBack = vi.fn();
    const onProceed = vi.fn();

    const el = await render(
      <QuestionPreviewStep {...defaultProps} onBack={onBack} onProceed={onProceed} />
    );

    // Click Back
    const backBtn = Array.from(el.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Back to Page & Branding Setup")
    );
    expect(backBtn).toBeDefined();
    await act(async () => {
      backBtn!.click();
    });
    expect(onBack).toHaveBeenCalledTimes(1);

    // Click Proceed
    const proceedBtn = el.querySelector("#proceed-to-final-review-btn") as HTMLElement;
    expect(proceedBtn).not.toBeNull();
    await act(async () => {
      proceedBtn.click();
    });
    expect(onProceed).toHaveBeenCalledTimes(1);
  });
});
