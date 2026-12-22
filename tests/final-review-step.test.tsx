// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

// Mock next/navigation
const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}));

// Mock sonner toast
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock PPT and PDF export
const mockDownloadPaperPptx = vi.fn(async (_opts: any) => {});
vi.mock("@/lib/paper-pptx-export", () => ({
  downloadPaperPptx: (opts: any) => mockDownloadPaperPptx(opts),
}));

const mockDownloadPaperExport = vi.fn(async (_opts: any) => {});
vi.mock("@/lib/paper-export-client", () => ({
  downloadPaperExport: (opts: any) => mockDownloadPaperExport(opts),
}));

// Mock server actions
const mockSaveWizardDraftPaper = vi.fn(async (_input: any) => ({
  success: true,
  paperId: "paper-12345",
}));

const mockGetSelectedQuestionsDetailsAction = vi.fn(async (_ids: string[]) => [
  {
    id: "q-1",
    code: "979941",
    questionText: "વિદ્યુતભારનો SI એકમ જણાવો.",
    questionType: "MCQ",
    difficulty: "EASY",
    marks: 4,
    options: {
      choices: [
        { label: "A", text: "કુલંબ (Coulomb)" },
        { label: "B", text: "એમ્પિયર" },
        { label: "C", text: "વોલ્ટ" },
        { label: "D", text: "ઓહ્મ" },
      ],
    },
    answerKey: "A",
    explanation: "વિદ્યુતભારનો SI એકમ કુલંબ છે.",
    subjectId: "sub-phys",
    subjectName: "ભૌતિક વિજ્ઞાન (PHYSICS)",
    chapterId: "ch-1",
    chapterName: "વિદ્યુતભારો અને ક્ષેત્રો",
    topicId: "t-1",
    topicName: "વિદ્યુતભાર અને તેના ગુણધર્મો",
  },
  {
    id: "q-2",
    code: "833402",
    questionText: "કુલંબના નિયમનું સદિશ સ્વરૂપ લખો.",
    questionType: "MCQ",
    difficulty: "MEDIUM",
    marks: 4,
    options: null,
    answerKey: null,
    explanation: null,
    subjectId: "sub-phys",
    subjectName: "ભૌતિક વિજ્ઞાન (PHYSICS)",
    chapterId: "ch-1",
    chapterName: "વિદ્યુતભારો અને ક્ષેત્રો",
    topicId: "t-2",
    topicName: "કુલંબનો નિયમ",
  },
]);

vi.mock("@/app/(dashboard)/dashboard/papers/actions", () => ({
  saveWizardDraftPaper: (input: any) => mockSaveWizardDraftPaper(input),
  getSelectedQuestionsDetailsAction: (ids: any) => mockGetSelectedQuestionsDetailsAction(ids),
}));

import { FinalReviewStep } from "@/app/(dashboard)/dashboard/papers/new/final-review-step";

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

describe("Step 5 - FinalReviewStep (Save Paper & Next Options)", () => {
  it("renders Step 5 Paper Review with summary, total marks, and two options: Save Paper and Next", async () => {
    const el = await render(
      <FinalReviewStep
        examId="jee-main"
        selectedExamName="JEE-Mains"
        selectedLanguages={["GUJARATI"]}
        selectedLanguagesSummary="Gujarati"
        selectedModeName="Manual"
        selectedQuestionsMap={{ PHYSICS: ["q-1", "q-2"] }}
        onBack={vi.fn()}
      />
    );

    // Verify Title & Step indicator
    expect(el.textContent).toContain("Final Step");
    expect(el.textContent).toContain("Paper Summary & Review");
    expect(el.textContent).toContain("JEE-Mains");
    expect(el.textContent).toContain("Gujarati");
    expect(el.textContent).toContain("Manual");
    expect(el.textContent).toContain("Unpublished (Draft)");

    // Verify Questions count and Total marks (2 questions × 4 = 8 marks)
    expect(el.textContent).toContain("2 Questions");
    expect(el.textContent).toContain("8 Total Marks");

    // Verify Question text is rendered
    expect(el.textContent).toContain("વિદ્યુતભારનો SI એકમ જણાવો.");
    expect(el.textContent).toContain("કુલંબ (Coulomb)");

    // Verify the TWO primary buttons: Save Paper & Next
    const savePaperBtn = el.querySelector("#save-paper-btn");
    const nextBtn = el.querySelector("#next-step-btn");
    expect(savePaperBtn).not.toBeNull();
    expect(nextBtn).not.toBeNull();
    expect(savePaperBtn?.textContent).toContain("Save as Draft");
    expect(nextBtn?.textContent).toContain("Next");
  });

  it("handles Save Paper by generating/storing draft paper and redirecting to listing as unpublished", async () => {
    const el = await render(
      <FinalReviewStep
        examId="jee-main"
        selectedExamName="JEE-Mains"
        selectedLanguages={["GUJARATI"]}
        selectedLanguagesSummary="Gujarati"
        selectedModeName="Manual"
        selectedQuestionsMap={{ PHYSICS: ["q-1", "q-2"] }}
        onBack={vi.fn()}
      />
    );

    const savePaperBtn = el.querySelector("#save-paper-btn") as HTMLElement;
    expect(savePaperBtn).not.toBeNull();

    await act(async () => {
      savePaperBtn.click();
    });

    // Verify saveWizardDraftPaper was called
    expect(mockSaveWizardDraftPaper).toHaveBeenCalledTimes(1);
    expect(mockSaveWizardDraftPaper).toHaveBeenCalledWith(
      expect.objectContaining({
        examId: "jee-main",
        languages: ["GUJARATI"],
        totalMarks: 8,
      })
    );

    // Verify router redirected to /dashboard/papers
    expect(mockPush).toHaveBeenCalledWith("/dashboard/papers");
  });

  it("when user clicks Next, presents the 3 options: PDF, Online Mock Test (NTA pattern), and PPT of Selected Questions", async () => {
    const el = await render(
      <FinalReviewStep
        examId="jee-main"
        selectedExamName="JEE-Mains"
        selectedLanguages={["GUJARATI"]}
        selectedLanguagesSummary="Gujarati"
        selectedModeName="Manual"
        selectedQuestionsMap={{ PHYSICS: ["q-1", "q-2"] }}
        onBack={vi.fn()}
      />
    );

    const nextBtn = el.querySelector("#next-step-btn") as HTMLElement;
    await act(async () => {
      nextBtn.click();
    });

    // Verify view transitioned to Options view
    expect(el.textContent).toContain("Choose an Option for your Paper");

    // Verify Option 1: Generate Complete Paper PDF and separate document buttons
    expect(el.querySelector("#card-generate-pdf")).not.toBeNull();
    expect(el.textContent).toContain("1. Generate Complete Paper PDF");
    expect(el.querySelector("#btn-download-pdf")).not.toBeNull();
    expect(el.querySelector("#btn-download-answer-key")).not.toBeNull();
    expect(el.querySelector("#btn-download-solution")).not.toBeNull();
    expect(el.querySelector("#btn-download-omr")).not.toBeNull();

    // Verify Option 2: Create Online Mock Test for Students (Exact NTA Pattern - Developing in Future)
    expect(el.querySelector("#card-online-mock-test")).not.toBeNull();
    expect(el.textContent).toContain("2. Create Online Mock Test");
    expect(el.textContent).toContain("Exact NTA Pattern for Students");
    expect(el.textContent).toContain("Developing in Future");
    expect(el.querySelector("#btn-mock-test-info")).not.toBeNull();

    // Verify Option 3: Create PPT of Selected Questions (Presentation slides for classroom teaching)
    expect(el.querySelector("#card-create-ppt")).not.toBeNull();
    expect(el.textContent).toContain("3. Create PPT of Selected Questions");
    expect(el.textContent).toContain("Presentation slides for classroom teaching");
    expect(el.querySelector("#btn-download-pptx")).not.toBeNull();
  });

  it("triggers separate Question Paper, Answer Key, Solution, and OMR downloads without leaked answers in paper", async () => {
    const el = await render(
      <FinalReviewStep
        examId="jee-main"
        selectedExamName="JEE-Mains"
        selectedLanguages={["GUJARATI"]}
        selectedLanguagesSummary="Gujarati"
        selectedModeName="Manual"
        selectedQuestionsMap={{ PHYSICS: ["q-1", "q-2"] }}
        onBack={vi.fn()}
      />
    );

    // Transition to Options view
    await act(async () => {
      (el.querySelector("#next-step-btn") as HTMLElement).click();
    });

    // 1. Download Question Paper PDF — must NOT include answer key
    const downloadPdfBtn = el.querySelector("#btn-download-pdf") as HTMLElement;
    await act(async () => {
      downloadPdfBtn.click();
    });
    expect(mockDownloadPaperExport).toHaveBeenCalledWith(
      expect.objectContaining({
        documentType: "paper",
        includeAnswerKey: false,
      })
    );

    // 2. Download Answer Key PDF
    const downloadAkBtn = el.querySelector("#btn-download-answer-key") as HTMLElement;
    await act(async () => {
      downloadAkBtn.click();
    });
    expect(mockDownloadPaperExport).toHaveBeenCalledWith(
      expect.objectContaining({
        documentType: "answer-key",
      })
    );

    // 3. Download Solution PDF
    const downloadSolBtn = el.querySelector("#btn-download-solution") as HTMLElement;
    await act(async () => {
      downloadSolBtn.click();
    });
    expect(mockDownloadPaperExport).toHaveBeenCalledWith(
      expect.objectContaining({
        documentType: "solution",
      })
    );

    // 4. Download OMR Sheet PDF
    const downloadOmrBtn = el.querySelector("#btn-download-omr") as HTMLElement;
    await act(async () => {
      downloadOmrBtn.click();
    });
    expect(mockDownloadPaperExport).toHaveBeenCalledWith(
      expect.objectContaining({
        documentType: "omr",
      })
    );
  });

  it("triggers PowerPoint presentation download when Option 3 is clicked", async () => {
    const el = await render(
      <FinalReviewStep
        examId="jee-main"
        selectedExamName="JEE-Mains"
        selectedLanguages={["GUJARATI"]}
        selectedLanguagesSummary="Gujarati"
        selectedModeName="Manual"
        selectedQuestionsMap={{ PHYSICS: ["q-1", "q-2"] }}
        onBack={vi.fn()}
      />
    );

    // Click Next
    await act(async () => {
      (el.querySelector("#next-step-btn") as HTMLElement).click();
    });

    // Click Download PPTX
    const downloadPptBtn = el.querySelector("#btn-download-pptx") as HTMLElement;
    expect(downloadPptBtn).not.toBeNull();

    await act(async () => {
      downloadPptBtn.click();
    });

    expect(mockDownloadPaperPptx).toHaveBeenCalledTimes(1);
    expect(mockDownloadPaperPptx).toHaveBeenCalledWith(
      expect.objectContaining({
        examName: "JEE-Mains",
        totalMarks: 8,
      })
    );
  });

  it("configures multiple paper sets (e.g. 4 sets) and saves paper with setCount", async () => {
    const el = await render(
      <FinalReviewStep
        examId="jee-main"
        selectedExamName="JEE-Mains"
        selectedLanguages={["GUJARATI"]}
        selectedLanguagesSummary="Gujarati"
        selectedModeName="Manual"
        selectedQuestionsMap={{ PHYSICS: ["q-1", "q-2"] }}
        onBack={vi.fn()}
      />
    );

    // Initial state: 0 (Original Master Paper)
    expect(el.querySelector("#card-paper-sets-config")).not.toBeNull();
    expect(el.textContent).toContain("Single Master Question Paper");

    // Click 4 Sets button
    const btn4Sets = el.querySelector("#btn-set-count-4") as HTMLElement;
    expect(btn4Sets).not.toBeNull();
    await act(async () => {
      btn4Sets.click();
    });

    // Verify 4 sets are now active and pills are displayed
    expect(el.textContent).toContain("4 Multiple Sets Configured");
    expect(el.textContent).toContain("Set A (Master Order)");
    expect(el.textContent).toContain("Set B (Shuffled)");
    expect(el.textContent).toContain("Set C (Shuffled)");
    expect(el.textContent).toContain("Set D (Shuffled)");

    // Save Paper — verify saveWizardDraftPaper receives setCount = 4
    const saveBtn = el.querySelector("#save-paper-btn") as HTMLElement;
    await act(async () => {
      saveBtn.click();
    });

    expect(mockSaveWizardDraftPaper).toHaveBeenCalledWith(
      expect.objectContaining({
        setCount: 4,
      })
    );
  });

  it("allows setting 0 sets to generate original master paper or selecting specific sets (e.g. Set B) for export", async () => {
    const el = await render(
      <FinalReviewStep
        examId="jee-main"
        selectedExamName="JEE-Mains"
        selectedLanguages={["GUJARATI"]}
        selectedLanguagesSummary="Gujarati"
        selectedModeName="Manual"
        selectedQuestionsMap={{ PHYSICS: ["q-1", "q-2"] }}
        onBack={vi.fn()}
      />
    );

    // Select 2 Sets
    const btn2Sets = el.querySelector("#btn-set-count-2") as HTMLElement;
    await act(async () => {
      btn2Sets.click();
    });

    // Click Next to enter Options view
    await act(async () => {
      (el.querySelector("#next-step-btn") as HTMLElement).click();
    });

    // Verify set selector tabs exist in Options view
    expect(el.querySelector("#export-set-all-btn")).not.toBeNull();
    expect(el.querySelector("#export-set-A-btn")).not.toBeNull();
    expect(el.querySelector("#export-set-B-btn")).not.toBeNull();

    // 1. Export All Sets
    const downloadPdfBtn = el.querySelector("#btn-download-pdf") as HTMLElement;
    expect(downloadPdfBtn.textContent).toContain("Download All Sets PDF (2 Sets)");

    await act(async () => {
      downloadPdfBtn.click();
    });

    expect(mockDownloadPaperExport).toHaveBeenCalledWith(
      expect.objectContaining({
        documentType: "paper",
        setCount: 2,
        setIndex: undefined,
      })
    );

    // 2. Select Set B tab
    const setBBtn = el.querySelector("#export-set-B-btn") as HTMLElement;
    await act(async () => {
      setBBtn.click();
    });

    // Button label now reflects Set B
    expect(downloadPdfBtn.textContent).toContain("Download Set B PDF");

    // Click Download Answer Key for Set B
    const downloadAkBtn = el.querySelector("#btn-download-answer-key") as HTMLElement;
    expect(downloadAkBtn.textContent).toContain("Set B Key");

    await act(async () => {
      downloadAkBtn.click();
    });

    expect(mockDownloadPaperExport).toHaveBeenCalledWith(
      expect.objectContaining({
        documentType: "answer-key",
        setCount: 2,
        setIndex: 1, // Set B is 0-indexed index 1
      })
    );
  });
});

