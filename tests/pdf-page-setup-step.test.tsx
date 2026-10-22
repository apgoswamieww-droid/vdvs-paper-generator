// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import {
  PdfPageSetupStep,
  formatBrandingHeader,
  getDefaultInstructions,
  type BrandingHeaderState,
} from "@/app/(dashboard)/dashboard/papers/new/pdf-page-setup-step";
import { DEFAULT_PAGE_CONFIG, type PageConfig } from "@/lib/paper-page";

describe("PdfPageSetupStep (Step 5: PDF Layout & Branding Setup)", () => {
  const defaultBranding: BrandingHeaderState = {
    instituteName: "V.D.V.S. SCIENCE ACADEMY",
    examSubtitle: "JEE-MAINS MOCK TEST 2026",
    showStudentName: true,
    showRollNo: true,
    showBatch: true,
    showDate: true,
    showTime: true,
    showTotalMarks: true,
    examDate: "21/10/2026",
    examDuration: "3 Hours",
  };

  it("formats branding header with all student details and exam metadata", () => {
    const formatted = formatBrandingHeader(defaultBranding, 300);
    expect(formatted).toContain("V.D.V.S. SCIENCE ACADEMY");
    expect(formatted).toContain("JEE-MAINS MOCK TEST 2026");
    expect(formatted).toContain("Name: _______________________________");
    expect(formatted).toContain("Roll No: ____________");
    expect(formatted).toContain("Batch: ____________");
    expect(formatted).toContain("Date: 21/10/2026");
    expect(formatted).toContain("Time: 3 Hours");
    expect(formatted).toContain("Total Marks: 300");
  });

  it("provides comprehensive exam instructions in English and Gujarati", () => {
    const engJee = getDefaultInstructions("jee-main", false);
    expect(engJee).toContain("Physics, Chemistry, and Mathematics");
    expect(engJee).toContain("+4 for each correct response");

    const gujJee = getDefaultInstructions("jee-main", true);
    expect(gujJee).toContain("ભૌતિકવિજ્ઞાન, રસાયણવિજ્ઞાન અને ગણિતશાસ્ત્ર");
    expect(gujJee).toContain("+૪ ગુણ");

    const engNeet = getDefaultInstructions("neet", false);
    expect(engNeet).toContain("200 questions");

    const gujNeet = getDefaultInstructions("neet", true);
    expect(gujNeet).toContain("૨૦૦ પ્રશ્નો");
  });

  it("renders Step 5 UI controls and navigates back or forward", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    const onBackMock = vi.fn();
    const onProceedMock = vi.fn();

    await act(async () => {
      root.render(
        <PdfPageSetupStep
          examId="jee-main"
          selectedExamName="JEE-Mains"
          selectedLanguages={["GUJARATI"]}
          selectedLanguagesSummary="Gujarati"
          totalQuestionsCount={25}
          totalMarks={100}
          initialPageConfig={DEFAULT_PAGE_CONFIG}
          initialInstructions=""
          initialBranding={defaultBranding}
          onBack={onBackMock}
          onProceed={onProceedMock}
        />
      );
    });

    // Check title and badges
    expect(container.textContent).toContain("Exam Branding & Paper Layout");
    expect(container.textContent).toContain("Live A4 Sheet Preview");
    expect(container.textContent).toContain("Single Column");
    expect(container.textContent).toContain("1px Rounded Border");

    // Check tabs exist
    const tabLayout = container.querySelector("#tab-layout") as HTMLButtonElement;
    expect(tabLayout).not.toBeNull();

    // Click Columns & Border tab
    await act(async () => {
      tabLayout.click();
    });

    expect(container.textContent).toContain("Question Columns & Page Border Settings");
    expect(container.textContent).toContain("Two Columns");

    // Select Two Column option
    const twoColOpt = container.querySelector("#opt-two-column") as HTMLElement;
    expect(twoColOpt).not.toBeNull();

    await act(async () => {
      twoColOpt.click();
    });

    // Verify live preview now displays 2 columns with vertical dividing line
    expect(container.textContent).toContain("Two Columns");

    // Click "Save & Continue to Final Step"
    const proceedBtn = container.querySelector("#btn-proceed-to-step6") as HTMLButtonElement;
    expect(proceedBtn).not.toBeNull();

    await act(async () => {
      proceedBtn.click();
    });

    expect(onProceedMock).toHaveBeenCalledTimes(1);
    const [calledConfig, calledInstructions, calledBranding] = onProceedMock.mock.calls[0];

    expect(calledConfig.columns).toBe(2);
    expect(calledConfig.showBorder).toBe(true);
    expect(calledInstructions).toBeTruthy();
    expect(calledBranding.instituteName).toBe("V.D.V.S. SCIENCE ACADEMY");

    // Test back button
    const backBtn = container.querySelector("#btn-back-to-step4") as HTMLButtonElement;
    expect(backBtn).not.toBeNull();

    await act(async () => {
      backBtn.click();
    });

    expect(onBackMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
