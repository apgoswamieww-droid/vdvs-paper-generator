// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { OmrGeneratorWizard } from "@/app/(dashboard)/dashboard/papers/[id]/omr/omr-generator-wizard";
import type { PaperOmrDetailDTO } from "@/app/(dashboard)/dashboard/papers/actions";

// Mock sonner
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
}));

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

const mockPaper: PaperOmrDetailDTO = {
  id: "paper-test-123",
  title: "JEE Main Physics Practice Exam",
  status: "DRAFT",
  totalMarks: 100,
  duration: 180,
  instructions: "Read instructions carefully",
  setCount: 1,
  schoolName: "VIDYADHISH VIDYASANKUL",
  subjectName: "Physics",
  className: "Standard 12",
  totalQuestions: 25,
  questions: [
    {
      number: 1,
      questionText: "What is velocity?",
      questionType: "MCQ",
      optionsCount: 4,
      options: [
        { label: "A", text: "Rate of change of position" },
        { label: "B", text: "Rate of change of acceleration" },
        { label: "C", text: "Mass x acceleration" },
        { label: "D", text: "None of above" },
      ],
      answerKey: "A",
      sectionTitle: "Section A",
    },
    {
      number: 2,
      questionText: "Acceleration due to gravity is 9.8 m/s^2",
      questionType: "TRUE_FALSE",
      optionsCount: 2,
      options: [
        { label: "T", text: "True" },
        { label: "F", text: "False" },
      ],
      answerKey: "True",
      sectionTitle: "Section A",
    },
  ],
  branding: {
    instituteName: "VIDYADHISH VIDYASANKUL",
    examSubtitle: "Practice Test",
    examDuration: "3 Hours",
    examDate: "2026-10-23",
  },
};

describe("OmrGeneratorWizard Component", () => {
  it("renders Step 1 with paper metadata and default header inputs", async () => {
    const el = await render(<OmrGeneratorWizard paper={mockPaper} />);

    // Step 1 header
    expect(el.textContent).toContain("Custom OMR Sheet Designer");
    const schoolInput = el.querySelector<HTMLInputElement>("#omr-school");
    expect(schoolInput?.value).toBe("VIDYADHISH VIDYASANKUL");
    const titleInput = el.querySelector<HTMLInputElement>("#omr-title");
    expect(titleInput?.value).toBe("JEE Main Physics Practice Exam");

    // Stepper buttons exist
    expect(el.textContent).toContain("Header & Student Info");
    expect(el.textContent).toContain("Grid & Bubbles");
    expect(el.textContent).toContain("Preview & Print");
  });

  it("navigates smoothly through Step 1 -> Step 2 -> Step 3", async () => {
    const el = await render(<OmrGeneratorWizard paper={mockPaper} />);

    // Click Next to Step 2
    const nextToStep2Btn = Array.from(el.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Next: Bubble & Grid Geometry")
    );
    expect(nextToStep2Btn).toBeDefined();

    await act(async () => {
      nextToStep2Btn?.click();
    });

    // Verify Step 2 content
    expect(el.textContent).toContain("Question Count & Options Geometry");
    expect(el.textContent).toContain("Options Per Question");
    expect(el.textContent).toContain("Bubble Lettering Style");

    // Click Next to Step 3
    const nextToStep3Btn = Array.from(el.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Next: Live Preview & Print")
    );
    expect(nextToStep3Btn).toBeDefined();

    await act(async () => {
      nextToStep3Btn?.click();
    });

    // Verify Step 3 Preview & Print content
    expect(el.textContent).toContain("Student Blank Sheet");
    expect(el.textContent).toContain("Teacher Master Answer Key");
    expect(el.textContent).toContain("Print OMR Sheet");
    expect(el.textContent).toContain("Save as PDF");
    expect(el.textContent).toContain("SHEET REF: OMR-VDVS-ST-123");
  });

  it("switches to Teacher Master Key and fills correct answer bubbles", async () => {
    const el = await render(<OmrGeneratorWizard paper={mockPaper} />);

    // Jump directly to Step 3 by clicking the step 3 tab
    const step3Tab = Array.from(el.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Preview & Print")
    );
    await act(async () => {
      step3Tab?.click();
    });

    // In Blank mode initially
    expect(el.textContent).not.toContain("TEACHER MASTER ANSWER KEY — EVALUATION COPY");

    // Switch to Master Key mode
    const masterKeyBtn = Array.from(el.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Teacher Master Answer Key")
    );
    expect(masterKeyBtn).toBeDefined();

    await act(async () => {
      masterKeyBtn?.click();
    });

    // In Master Key mode
    expect(el.textContent).toContain("TEACHER MASTER ANSWER KEY — EVALUATION COPY");
    expect(el.textContent).toContain("Teacher Master Answer Key Active");

    // Check filled bubbles exist (styled with bg-black text-white)
    const filledBubbles = el.querySelectorAll(".bg-black.text-white");
    expect(filledBubbles.length).toBeGreaterThan(0);
  });
});
