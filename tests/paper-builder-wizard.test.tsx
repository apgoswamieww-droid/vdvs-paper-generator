// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

// Mock the server action
vi.mock("@/app/(dashboard)/dashboard/papers/actions", () => ({
  getLanguageQuestionCounts: vi.fn(async (languages: string[]) => {
    let total = 0;
    if (languages.includes("ENGLISH") && languages.includes("GUJARATI")) {
      total = 65;
    } else if (languages.includes("ENGLISH")) {
      total = 140;
    } else if (languages.includes("GUJARATI")) {
      total = 95;
    }
    return {
      englishCount: 140,
      gujaratiCount: 95,
      totalForSelected: total,
    };
  }),
}));

import { PaperBuilderWizard } from "@/app/(dashboard)/dashboard/papers/new/paper-builder-wizard";
import { LanguageSelectionStep } from "@/app/(dashboard)/dashboard/papers/new/language-selection-step";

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
});

describe("PaperBuilderWizard - Step 1, Step 2 & Progress Header", () => {
  it("renders on Step 1 initially with progress header and exam cards", async () => {
    const el = await render(
      <PaperBuilderWizard
        initialCounts={{ englishCount: 140, gujaratiCount: 95, totalForSelected: 140 }}
      />
    );

    // Progress header shows Step 1 and Step 2
    expect(el.textContent).toContain("Exam Pattern");
    expect(el.textContent).toContain("Language / Medium");

    // Step 1 cards are present
    expect(el.querySelector("#exam-card-jee-main")).not.toBeNull();
  });

  it("selects JEE-main, proceeds to Step 2, and displays English & Gujarati with question counts", async () => {
    const el = await render(
      <PaperBuilderWizard
        initialCounts={{ englishCount: 140, gujaratiCount: 95, totalForSelected: 140 }}
      />
    );

    // Click JEE-Mains
    const jeeMainCard = el.querySelector("#exam-card-jee-main") as HTMLElement;
    await act(async () => {
      jeeMainCard.click();
    });

    // Click Proceed to Step 2
    const proceedBtn = el.querySelector("#proceed-with-exam-btn") as HTMLElement;
    expect(proceedBtn).not.toBeNull();
    await act(async () => {
      proceedBtn.click();
    });

    // Now in Step 2: Language Selection
    expect(el.textContent).toContain("Select Question Paper Language");
    expect(el.textContent).toContain("English");
    expect(el.textContent).toContain("ગુજરાતી (Gujarati)");

    // English count displayed below checkbox
    const englishCountEl = el.querySelector("#english-available-count");
    expect(englishCountEl).not.toBeNull();
    expect(englishCountEl?.textContent).toContain("140 Questions");

    // Gujarati count displayed below checkbox
    const gujaratiCountEl = el.querySelector("#gujarati-available-count");
    expect(gujaratiCountEl).not.toBeNull();
    expect(gujaratiCountEl?.textContent).toContain("95 Questions");
  });

  it("preserves state when navigating between steps via header without resetting data", async () => {
    const el = await render(
      <PaperBuilderWizard
        initialCounts={{ englishCount: 140, gujaratiCount: 95, totalForSelected: 140 }}
      />
    );

    // 1. Select JEE-Mains
    const jeeMainCard = el.querySelector("#exam-card-jee-main") as HTMLElement;
    await act(async () => {
      jeeMainCard.click();
    });

    // 2. Proceed to Step 2
    const proceedBtn = el.querySelector("#proceed-with-exam-btn") as HTMLElement;
    await act(async () => {
      proceedBtn.click();
    });

    // 3. In Step 2: Check Gujarati as well (both languages selected)
    const gujaratiCard = el.querySelector("#language-card-gujarati") as HTMLElement;
    await act(async () => {
      gujaratiCard.click();
    });

    // Verify both are selected and bilingual banner is displayed
    expect(el.querySelector("#bilingual-summary-banner")).not.toBeNull();

    // 4. Click Step 1 in Progress Header
    const step1HeaderBtn = el.querySelector("#wizard-step-btn-1") as HTMLElement;
    expect(step1HeaderBtn).not.toBeNull();
    await act(async () => {
      step1HeaderBtn.click();
    });

    // Back in Step 1: JEE-Mains MUST still be selected!
    expect(el.querySelector("#selected-exam-bar")?.textContent).toContain("Selected: JEE-Mains");

    // 5. Click Step 2 in Progress Header
    const step2HeaderBtn = el.querySelector("#wizard-step-btn-2") as HTMLElement;
    expect(step2HeaderBtn).not.toBeNull();
    await act(async () => {
      step2HeaderBtn.click();
    });

    // In Step 2: BOTH languages MUST still be selected (data NOT reset)!
    expect(el.querySelector("#bilingual-summary-banner")).not.toBeNull();
    const englishCardAfter = el.querySelector("#language-card-english");
    const gujaratiCardAfter = el.querySelector("#language-card-gujarati");
    expect(englishCardAfter?.className).toContain("border-primary");
    expect(gujaratiCardAfter?.className).toContain("border-amber-500");
  });

  it("proceeds to Step 3, presents Manual, Random, and Expert options, and retains selection", async () => {
    const el = await render(
      <PaperBuilderWizard
        initialCounts={{ englishCount: 140, gujaratiCount: 95, totalForSelected: 140 }}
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

    // 3. Proceed to Step 3
    const proceedStep3Btn = el.querySelector("#btn-proceed-step3") as HTMLElement;
    expect(proceedStep3Btn).not.toBeNull();
    await act(async () => {
      proceedStep3Btn.click();
    });

    // Now in Step 3: Creation Mode
    expect(el.textContent).toContain("How would you like to build your paper?");
    expect(el.querySelector("#creation-mode-manual")).not.toBeNull();
    expect(el.querySelector("#creation-mode-random")).not.toBeNull();
    expect(el.querySelector("#creation-mode-expert")).not.toBeNull();

    expect(el.textContent).toContain("Manual");
    expect(el.textContent).toContain("Random");
    expect(el.textContent).toContain("Expert");

    // 4. Select "Random"
    await act(async () => {
      (el.querySelector("#creation-mode-random") as HTMLElement).click();
    });

    expect(el.querySelector("#selected-mode-bar")?.textContent).toContain("Creation Mode: Random");

    // 5. Select "Expert"
    await act(async () => {
      (el.querySelector("#creation-mode-expert") as HTMLElement).click();
    });

    expect(el.querySelector("#selected-mode-bar")?.textContent).toContain("Creation Mode: Expert");

    // 6. Navigate back to Step 2 via button
    await act(async () => {
      (el.querySelector("#btn-back-to-step2") as HTMLElement).click();
    });

    expect(el.textContent).toContain("Select Question Paper Language");

    // 7. Click Step 3 in header - Expert mode MUST still be selected!
    const step3HeaderBtn = el.querySelector("#wizard-step-btn-3") as HTMLElement;
    expect(step3HeaderBtn).not.toBeNull();
    await act(async () => {
      step3HeaderBtn.click();
    });

    expect(el.querySelector("#selected-mode-bar")?.textContent).toContain("Creation Mode: Expert");
  });

  it("disables Proceed button and displays warning in Step 2 when 0 questions are available for selected language", async () => {
    const el = await render(
      <LanguageSelectionStep
        selectedLanguages={["ENGLISH"]}
        counts={{ englishCount: 0, gujaratiCount: 50, totalForSelected: 0 }}
        isLoadingCounts={false}
        onToggleLanguage={vi.fn()}
        onBack={vi.fn()}
        onProceed={vi.fn()}
      />
    );

    // In Step 2 with English (count 0)
    const warning = el.querySelector("#no-questions-available-warning");
    expect(warning).not.toBeNull();
    expect(warning?.textContent).toContain("No Questions Available");

    // Proceed button must be disabled
    const proceedStep3Btn = el.querySelector("#btn-proceed-step3") as HTMLButtonElement;
    expect(proceedStep3Btn).not.toBeNull();
    expect(proceedStep3Btn.disabled).toBe(true);
  });

  it("restores wizard state and step across browser page reload via sessionStorage and URL query", async () => {
    // Simulate user previously being on Step 3 with Custom exam and Gujarati selected
    const savedDraft = {
      currentStep: 3,
      selectedExam: "custom",
      selectedLanguages: ["GUJARATI"],
      selectedMode: "random",
      customExamConfig: {
        testType: "TERM 1 EXAM",
        durationMinutes: 60,
        totalMarks: 50,
        marksPerQuestion: 1,
        negativeMarks: 0,
      },
      updatedAt: Date.now(),
    };
    sessionStorage.setItem("vdvs_paper_wizard_draft_new", JSON.stringify(savedDraft));
    window.history.replaceState(null, "", "/dashboard/papers/new?step=3");

    const el = await render(
      <PaperBuilderWizard
        initialCounts={{ englishCount: 140, gujaratiCount: 95, totalForSelected: 95 }}
        initialStep={3}
      />
    );

    // Should stay directly on Step 3!
    expect(el.textContent).toContain("How would you like to build your paper?");
    expect(el.querySelector("#creation-mode-random")).not.toBeNull();
    expect(el.querySelector("#creation-mode-manual")).not.toBeNull();

    // Summary should show the restored exam and language
    expect(el.textContent).toContain("TERM 1 EXAM");
    expect(el.textContent).toContain("Gujarati");

    // Auto-save indicator should show Step 3
    expect(el.textContent).toContain("Step 3 of 7");
    expect(el.textContent).toContain("Auto-saved in browser session");
  });

  it("saves progress to sessionStorage and updates URL search query when navigating steps", async () => {
    const el = await render(
      <PaperBuilderWizard
        initialCounts={{ englishCount: 140, gujaratiCount: 95, totalForSelected: 140 }}
      />
    );

    // 1. Select JEE-Mains
    await act(async () => {
      (el.querySelector("#exam-card-jee-main") as HTMLElement).click();
    });

    // 2. Click Proceed to Step 2
    await act(async () => {
      (el.querySelector("#proceed-with-exam-btn") as HTMLElement).click();
    });

    // Verify sessionStorage has currentStep 2 and selectedExam jee-main
    const savedAfterStep2 = JSON.parse(sessionStorage.getItem("vdvs_paper_wizard_draft_new") || "{}");
    expect(savedAfterStep2.currentStep).toBe(2);
    expect(savedAfterStep2.selectedExam).toBe("jee-main");
    expect(window.location.search).toContain("step=2");

    // 3. Click Proceed to Step 3
    await act(async () => {
      (el.querySelector("#btn-proceed-step3") as HTMLElement).click();
    });

    // Verify sessionStorage has currentStep 3
    const savedAfterStep3 = JSON.parse(sessionStorage.getItem("vdvs_paper_wizard_draft_new") || "{}");
    expect(savedAfterStep3.currentStep).toBe(3);
    expect(window.location.search).toContain("step=3");
  });

  it("allows user to reset draft to Step 1 via Start Over button", async () => {
    // Mock window.confirm to return true
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    const savedDraft = {
      currentStep: 3,
      selectedExam: "jee-main",
      selectedLanguages: ["ENGLISH"],
      selectedMode: "manual",
      updatedAt: Date.now(),
    };
    sessionStorage.setItem("vdvs_paper_wizard_draft_new", JSON.stringify(savedDraft));
    window.history.replaceState(null, "", "/dashboard/papers/new?step=3");

    const el = await render(
      <PaperBuilderWizard
        initialCounts={{ englishCount: 140, gujaratiCount: 95, totalForSelected: 140 }}
        initialStep={3}
      />
    );

    const resetBtn = el.querySelector("#btn-reset-wizard-draft") as HTMLElement;
    expect(resetBtn).not.toBeNull();

    await act(async () => {
      resetBtn.click();
    });

    expect(confirmSpy).toHaveBeenCalled();
    // After reset, wizard returns to Step 1
    expect(el.textContent).toContain("Exam Pattern");
    expect(el.querySelector("#exam-card-jee-main")).not.toBeNull();
    expect(window.location.search).not.toContain("step=3");

    confirmSpy.mockRestore();
  });
});
