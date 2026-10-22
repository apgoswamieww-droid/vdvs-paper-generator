// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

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
vi.mock("@/app/(dashboard)/dashboard/papers/actions", () => ({
  listPapers: vi.fn(async () => ({
    items: [],
    meta: { page: 1, pageSize: 20, total: 0, totalPages: 1 },
  })),
  deletePaper: vi.fn(async () => ({ success: true })),
}));

// Mock pdf export
vi.mock("@/lib/paper-export-client", () => ({
  downloadPaperExport: vi.fn(async () => {}),
}));

import { PapersClient } from "@/app/(dashboard)/dashboard/papers/papers-client";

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

describe("Papers Listing - PapersClient", () => {
  it("displays paper with 'Unpublished' badge when status is DRAFT", async () => {
    const mockData = {
      items: [
        {
          id: "paper-1",
          title: "JEE-Mains Gujarati Paper 2026",
          totalMarks: 300,
          passingMarks: null,
          duration: 180,
          setCount: 1,
          status: "DRAFT" as const,
          generationMode: "MANUAL" as const,
          createdAt: new Date().toISOString(),
          subject: { id: "sub-1", name: "ભૌતિક વિજ્ઞાન (Physics)" },
          createdBy: { id: "user-1", name: "Teacher", email: "teacher@test.com" },
          _count: { sections: 3, totalQuestions: 75 },
        },
      ],
      meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    };

    const el = await render(<PapersClient initialData={mockData} />);

    // Verify paper title
    expect(el.textContent).toContain("JEE-Mains Gujarati Paper 2026");

    // Verify marks and question count
    expect(el.textContent).toContain("300 M");
    expect(el.textContent).toContain("75 Qs");

    // Verify Unpublished badge is displayed
    expect(el.textContent).toContain("Unpublished");

    // Verify Export PDF button exists
    expect(el.querySelector("#export-pdf-btn-paper-1")).not.toBeNull();
    // Verify Answer Key button exists
    expect(el.querySelector("#export-answer-key-btn-paper-1")).not.toBeNull();
    // Verify Solution button exists
    expect(el.querySelector("#export-solution-btn-paper-1")).not.toBeNull();
    // Verify OMR Sheet button exists
    expect(el.querySelector("#export-omr-btn-paper-1")).not.toBeNull();

    // Verify Edit button exists and links to edit flow for unpublished paper
    const editBtn = el.querySelector("#edit-paper-btn-paper-1");
    expect(editBtn).not.toBeNull();
    expect(editBtn?.getAttribute("href")).toBe("/dashboard/papers/paper-1/edit");

    // Verify old dropdown menu trigger is removed
    expect(el.querySelector("#export-dropdown-btn-paper-1")).toBeNull();
  });

  it("triggers separate exports for Question Paper, Answer Key, Solution, and OMR", async () => {
    const { downloadPaperExport } = await import("@/lib/paper-export-client");

    const mockData = {
      items: [
        {
          id: "paper-1",
          title: "JEE-Mains Gujarati Paper 2026",
          totalMarks: 300,
          passingMarks: null,
          duration: 180,
          setCount: 1,
          status: "DRAFT" as const,
          generationMode: "MANUAL" as const,
          createdAt: new Date().toISOString(),
          subject: { id: "sub-1", name: "ભૌતિક વિજ્ઞાન (Physics)" },
          createdBy: { id: "user-1", name: "Teacher", email: "teacher@test.com" },
          _count: { sections: 3, totalQuestions: 75 },
        },
      ],
      meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    };

    const el = await render(<PapersClient initialData={mockData} />);

    // 1. Download Question Paper PDF
    const paperBtn = el.querySelector("#export-pdf-btn-paper-1") as HTMLButtonElement;
    await act(async () => {
      paperBtn.click();
    });
    expect(downloadPaperExport).toHaveBeenCalledWith(
      expect.objectContaining({
        paperId: "paper-1",
        documentType: "paper",
        includeAnswerKey: false,
      })
    );

    // 2. Download Answer Key PDF
    const akBtn = el.querySelector("#export-answer-key-btn-paper-1") as HTMLButtonElement;
    await act(async () => {
      akBtn.click();
    });
    expect(downloadPaperExport).toHaveBeenCalledWith(
      expect.objectContaining({
        paperId: "paper-1",
        documentType: "answer-key",
      })
    );

    // 3. Download Solution PDF
    const solBtn = el.querySelector("#export-solution-btn-paper-1") as HTMLButtonElement;
    await act(async () => {
      solBtn.click();
    });
    expect(downloadPaperExport).toHaveBeenCalledWith(
      expect.objectContaining({
        paperId: "paper-1",
        documentType: "solution",
      })
    );

    // 4. Download OMR Sheet PDF
    const omrBtn = el.querySelector("#export-omr-btn-paper-1") as HTMLButtonElement;
    await act(async () => {
      omrBtn.click();
    });
    expect(downloadPaperExport).toHaveBeenCalledWith(
      expect.objectContaining({
        paperId: "paper-1",
        documentType: "omr",
      })
    );
  });

  it("disables edit button when paper status is PUBLISHED", async () => {
    const mockData = {
      items: [
        {
          id: "paper-pub-1",
          title: "Published Exam Paper",
          totalMarks: 300,
          passingMarks: null,
          duration: 180,
          setCount: 1,
          status: "PUBLISHED" as const,
          generationMode: "MANUAL" as const,
          createdAt: new Date().toISOString(),
          subject: { id: "sub-1", name: "Physics" },
          createdBy: { id: "user-1", name: "Teacher", email: "teacher@test.com" },
          _count: { sections: 3, totalQuestions: 75 },
        },
      ],
      meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    };

    const el = await render(<PapersClient initialData={mockData} />);
    const editBtn = el.querySelector("#edit-paper-btn-paper-pub-1") as HTMLButtonElement;
    expect(editBtn).not.toBeNull();
    expect(editBtn.disabled).toBe(true);
    expect(editBtn.getAttribute("title")).toContain("Published papers cannot be edited until unpublished");
  });
});
