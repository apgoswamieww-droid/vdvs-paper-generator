// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { DEFAULT_PAGE_CONFIG } from "@/lib/paper-page";

// Mock router
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}));

// Mock toast
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock actions
const mockSaveWizardDraftPaper = vi.fn(async (_input: any) => ({
  success: true,
  paperId: "existing-paper-1",
}));

const mockGetSelectedQuestionsDetailsAction = vi.fn(async () => [
  {
    id: "q-1",
    code: "Q001",
    questionText: "What is velocity?",
    questionType: "MCQ",
    difficulty: "EASY",
    medium: "ENGLISH",
    marks: 4,
    options: [{ label: "A", text: "Rate of displacement", isCorrect: true }],
    answerKey: "A",
    explanation: "Standard physics definition",
    subject: { name: "Physics" },
    chapter: { name: "Kinematics" },
  },
]);

vi.mock("@/app/(dashboard)/dashboard/papers/actions", () => ({
  getLanguageQuestionCounts: vi.fn(async () => ({
    englishCount: 10,
    gujaratiCount: 5,
    totalForSelected: 10,
  })),
  getExamSubjectTaxonomy: vi.fn(async () => [
    {
      code: "PHYSICS",
      name: "Physics",
      standards: [
        {
          classLevelId: "std-11",
          classLevelName: "Standard 11",
          id: "std-11",
          name: "Standard 11",
          chapters: [{ id: "ch-1", name: "Kinematics", topics: [] }],
        },
      ],
    },
  ]),
  getChapterQuestionsAction: vi.fn(async () => []),
  getSelectedQuestionsDetailsAction: () => mockGetSelectedQuestionsDetailsAction(),
  saveWizardDraftPaper: (input: any) => mockSaveWizardDraftPaper(input),
  listHeaderTemplates: vi.fn(async () => []),
}));

vi.mock("@/lib/paper-export-client", () => ({
  downloadPaperExport: vi.fn(async () => {}),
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

beforeEach(() => {
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

afterEach(async () => {
  if (root) {
    await act(async () => root!.unmount());
  }
  container?.remove();
  root = null;
  container = null;
  document.body.innerHTML = "";
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  vi.clearAllMocks();
});

describe("Paper Builder Wizard - Edit Flow", () => {
  const initialPaper = {
    id: "existing-paper-1",
    title: "JEE Mains Midterm Exam 2026",
    status: "DRAFT",
    examId: "jee-main" as const,
    selectedLanguages: ["ENGLISH"],
    selectedMode: "manual" as const,
    selectedQuestionsMap: {
      PHYSICS: ["q-1"],
    },
    pageConfig: DEFAULT_PAGE_CONFIG,
    headerTemplateId: "vidyadhish",
    examInstructions: "Please read all questions carefully.",
  };

  it("pre-loads paper data and renders editing banner with jump links", async () => {
    const el = await render(
      <PaperBuilderWizard
        initialCounts={{ englishCount: 10, gujaratiCount: 5, totalForSelected: 10 }}
        initialPaper={initialPaper}
      />
    );

    // Verify editing banner is shown with paper title
    expect(el.textContent).toContain("Editing Unpublished Paper");
    expect(el.textContent).toContain("JEE Mains Midterm Exam 2026");

    // Verify Quick Jump buttons exist
    expect(el.textContent).toContain("Step 1: Exam");
    expect(el.textContent).toContain("Step 2: Medium");
    expect(el.textContent).toContain("Step 4: Questions (1)");
    expect(el.textContent).toContain("Step 5: Layout");
    expect(el.textContent).toContain("Step 6: Questions Preview");
    expect(el.textContent).toContain("Step 7: Review & Save");
  });

  it("allows jumping directly to Step 7 (Final Review) and updates existing paper with paperId", async () => {
    const el = await render(
      <PaperBuilderWizard
        initialCounts={{ englishCount: 10, gujaratiCount: 5, totalForSelected: 10 }}
        initialPaper={initialPaper}
      />
    );

    // Find and click Jump to Step 7 button
    const buttons = Array.from(el.querySelectorAll("button"));
    const jumpToReviewBtn = buttons.find((btn) => btn.textContent?.includes("Step 7: Review & Save"));
    expect(jumpToReviewBtn).toBeDefined();

    await act(async () => {
      jumpToReviewBtn!.click();
    });

    // Allow getSelectedQuestionsDetailsAction to resolve and populate state
    await act(async () => {
      await Promise.resolve();
    });

    // Verify we are on Step 7 Review & Update Paper
    const saveBtn = el.querySelector("#save-paper-btn") as HTMLButtonElement;
    expect(saveBtn).not.toBeNull();
    expect(saveBtn.textContent).toContain("Update Draft");

    // Click Update Paper
    await act(async () => {
      saveBtn.click();
    });

    await act(async () => {
      await Promise.resolve();
    });

    // Verify saveWizardDraftPaper was invoked with paperId and full wizardState
    expect(mockSaveWizardDraftPaper).toHaveBeenCalledWith(
      expect.objectContaining({
        paperId: "existing-paper-1",
        title: "JEE Mains Midterm Exam 2026",
        examId: "jee-main",
        languages: ["ENGLISH"],
        sections: expect.arrayContaining([
          expect.objectContaining({
            subjectCode: "PHYSICS",
            questionIds: ["q-1"],
          }),
        ]),
        wizardState: expect.objectContaining({
          examId: "jee-main",
          mode: "manual",
          languages: ["ENGLISH"],
          selectedQuestionsMap: {
            PHYSICS: ["q-1"],
          },
        }),
      })
    );
  });

  it("Step 1 verifies JEE-Mains is accurately pre-selected and NOT NEET", async () => {
    const el = await render(
      <PaperBuilderWizard
        initialCounts={{ englishCount: 10, gujaratiCount: 5, totalForSelected: 10 }}
        initialPaper={initialPaper}
      />
    );

    // Initial step is Step 1: Exam Selection
    expect(el.textContent).toContain("Step 1");
    expect(el.textContent).toContain("Choose an Exam Pattern");
    
    // Progress header shows JEE-Mains
    expect(el.textContent).toContain("JEE-Mains");
    expect(el.textContent).toContain("Selected: JEE-Mains");

    const jeeBtn = el.querySelector("#exam-card-jee-main") as HTMLElement;
    expect(jeeBtn).not.toBeNull();
    expect(jeeBtn.textContent).toContain("JEE-Mains");

    // NEET card is present but NOT selected in header
    const neetBtn = el.querySelector("#exam-card-neet") as HTMLElement;
    expect(neetBtn).not.toBeNull();
    expect(neetBtn.textContent).toContain("NEET");
    expect(el.textContent).not.toContain("Selected: NEET");
  });

  it("Step 2 preserves bilingual English + Gujarati language selection", async () => {
    const bilingualPaper = {
      ...initialPaper,
      selectedLanguages: ["ENGLISH", "GUJARATI"],
    };

    const el = await render(
      <PaperBuilderWizard
        initialCounts={{ englishCount: 10, gujaratiCount: 5, totalForSelected: 15 }}
        initialPaper={bilingualPaper}
      />
    );

    // Jump to Step 2
    const buttons = Array.from(el.querySelectorAll("button"));
    const jumpToStep2Btn = buttons.find((btn) => btn.textContent?.includes("Step 2: Medium"));
    expect(jumpToStep2Btn).toBeDefined();

    await act(async () => {
      jumpToStep2Btn!.click();
    });

    // Verify progress header summary
    expect(el.textContent).toContain("English + Gujarati");
    expect(el.textContent).toContain("Step 2");
    expect(el.textContent).toContain("Paper Medium");
  });

  it("Step 3 & 4 preserve Random creation mode and selected chapters", async () => {
    const randomPaper = {
      ...initialPaper,
      selectedMode: "random" as const,
      selectedRandomChapters: ["ch-1"],
      selectedRandomTopics: ["top-1"],
    };

    const el = await render(
      <PaperBuilderWizard
        initialCounts={{ englishCount: 10, gujaratiCount: 5, totalForSelected: 10 }}
        initialPaper={randomPaper}
      />
    );

    // Click Jump to Step 4
    const buttons = Array.from(el.querySelectorAll("button"));
    const jumpToStep4Btn = buttons.find((btn) => btn.textContent?.includes("Step 4: Questions"));
    expect(jumpToStep4Btn).toBeDefined();

    await act(async () => {
      jumpToStep4Btn!.click();
    });

    // In random mode, Step 4 renders Random Chapter Selection Step
    expect(el.textContent).toContain("Random Mode Selection");
    expect(el.textContent).toContain("Select Chapters & Topics for Random Generation");
    expect(el.textContent).toContain("Creation ModeRandom");
  });

  it("allows jumping directly to Step 6 (Questions Preview) and displays full preview of questions with Replace button", async () => {
    const el = await render(
      <PaperBuilderWizard
        initialCounts={{ englishCount: 10, gujaratiCount: 5, totalForSelected: 10 }}
        initialPaper={initialPaper}
      />
    );

    // Find and click Jump to Step 6 button
    const buttons = Array.from(el.querySelectorAll("button"));
    const jumpToPreviewBtn = buttons.find((btn) => btn.textContent?.includes("Step 6: Questions Preview"));
    expect(jumpToPreviewBtn).toBeDefined();

    await act(async () => {
      jumpToPreviewBtn!.click();
    });

    await act(async () => {
      await Promise.resolve();
    });

    // Check that Step 6 preview is rendered
    expect(el.textContent).toContain("Step 6: Questions Preview & Refinement");
    expect(el.textContent).toContain("Full Question & Option Preview");
    expect(el.textContent).toContain("What is velocity?");
    expect(el.textContent).toContain("Rate of displacement");
    expect(el.querySelector("#replace-btn-q-1")).not.toBeNull();
  });
});

