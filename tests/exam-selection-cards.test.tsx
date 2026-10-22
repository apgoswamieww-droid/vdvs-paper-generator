// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

vi.mock("@/app/(dashboard)/dashboard/papers/actions", () => ({
  getSchoolClassesAndSubjects: vi.fn(async () => [
    {
      id: "cl-10",
      name: "Std 10",
      order: 1,
      subjects: [
        {
          id: "sub-sci",
          name: "Science",
          code: "SCI",
          medium: "ENGLISH",
          chaptersCount: 10,
          questionsCount: 50,
        },
      ],
    },
  ]),
}));

import { ExamSelectionClient } from "@/app/(dashboard)/dashboard/papers/new/exam-selection-client";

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

describe("ExamSelectionClient", () => {
  it("renders all 5 exam cards: JEE-Mains, JEE-Advanced, NEET, GUJCET, and CUSTOM", async () => {
    const el = await render(<ExamSelectionClient />);

    expect(el.querySelector("#exam-card-jee-main")).not.toBeNull();
    expect(el.querySelector("#exam-card-jee-advanced")).not.toBeNull();
    expect(el.querySelector("#exam-card-neet")).not.toBeNull();
    expect(el.querySelector("#exam-card-gujcet")).not.toBeNull();
    expect(el.querySelector("#exam-card-custom")).not.toBeNull();

    expect(el.textContent).toContain("JEE-Mains");
    expect(el.textContent).toContain("JEE-Advanced");
    expect(el.textContent).toContain("NEET");
    expect(el.textContent).toContain("GUJCET");
    expect(el.textContent).toContain("CUSTOM");
  });

  it("selects an exam card when clicked and displays the confirmation proceed bar", async () => {
    const onSelect = vi.fn();
    const el = await render(<ExamSelectionClient onSelectExam={onSelect} />);

    // Initially no selected bar
    expect(el.querySelector("#selected-exam-bar")).toBeNull();

    // Click JEE-Mains card
    const jeeMainCard = el.querySelector("#exam-card-jee-main") as HTMLElement;
    await act(async () => {
      jeeMainCard.click();
    });

    expect(onSelect).toHaveBeenCalledWith("jee-main");
    expect(el.querySelector("#selected-exam-bar")).not.toBeNull();
    expect(el.querySelector("#selected-exam-bar")?.textContent).toContain("Selected: JEE-Mains");

    // Click NEET card
    const neetCard = el.querySelector("#exam-card-neet") as HTMLElement;
    await act(async () => {
      neetCard.click();
    });

    expect(onSelect).toHaveBeenCalledWith("neet");
    expect(el.querySelector("#selected-exam-bar")?.textContent).toContain("Selected: NEET");
  });

  it("selects CUSTOM card, renders configuration panel, and validates subject selection", async () => {
    const onSelect = vi.fn();
    const el = await render(
      <ExamSelectionClient
        onSelectExam={onSelect}
        customConfig={{
          testType: "UNIT TEST 1",
          classLevelId: "cl-10",
          classLevelName: "Std 10",
          subjectIds: ["sub-sci"],
          durationMinutes: 60,
          totalMarks: 50,
          marksPerQuestion: 1,
          negativeMarks: 0,
        }}
      />
    );

    // Click CUSTOM card
    const customCard = el.querySelector("#exam-card-custom") as HTMLElement;
    await act(async () => {
      customCard.click();
    });

    expect(onSelect).toHaveBeenCalledWith("custom");
    // Configuration panel should be rendered
    expect(el.querySelector("#custom-exam-config-panel")).not.toBeNull();
    expect(el.textContent).toContain("Custom Exam Pattern Blueprint");

    // Selected exam bar shows custom summary
    const bar = el.querySelector("#selected-exam-bar");
    expect(bar).not.toBeNull();
    expect(bar?.textContent).toContain("Selected: CUSTOM");
    expect(bar?.textContent).toContain("(UNIT TEST 1)");
    expect(bar?.textContent).toContain("Std 10 • 1 Subject(s) • 50 Marks • 60 mins");

    // Proceed button should be enabled since 1 subject is selected
    const proceedBtn = el.querySelector("#proceed-with-exam-btn") as HTMLButtonElement;
    expect(proceedBtn.disabled).toBe(false);
  });

  it("disables proceed button when CUSTOM exam has no subjects selected", async () => {
    const el = await render(
      <ExamSelectionClient
        selectedExam="custom"
        customConfig={{
          testType: "CHAPTER TEST",
          classLevelId: "cl-10",
          classLevelName: "Std 10",
          subjectIds: [], // Empty
          durationMinutes: 45,
          totalMarks: 25,
          marksPerQuestion: 1,
          negativeMarks: 0,
        }}
      />
    );

    const proceedBtn = el.querySelector("#proceed-with-exam-btn") as HTMLButtonElement;
    expect(proceedBtn).not.toBeNull();
    expect(proceedBtn.disabled).toBe(true);
  });
});
