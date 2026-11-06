// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { DataTable } from "@/components/ui/data-table";
import { DataTableColumnHeader } from "@/components/ui/data-table/data-table-column-header";
import type { ColumnDef } from "@tanstack/react-table";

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

function changeInputValue(input: HTMLInputElement, value: string) {
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  )?.set;
  nativeInputValueSetter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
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

type TestItem = {
  id: string;
  name: string;
  role: string;
  score: number;
};

const TEST_DATA: TestItem[] = Array.from({ length: 35 }).map((_, i) => ({
  id: `item-${i + 1}`,
  name: `User ${i + 1}`,
  role: i % 2 === 0 ? "Teacher" : "Student",
  score: (i + 1) * 2,
}));

const COLUMNS: ColumnDef<TestItem>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Name" />,
    cell: ({ row }) => <span className="cell-name">{row.getValue("name")}</span>,
  },
  {
    accessorKey: "role",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Role" />,
    cell: ({ row }) => <span>{row.getValue("role")}</span>,
  },
  {
    accessorKey: "score",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Score" />,
    cell: ({ row }) => <span>{row.getValue("score")}</span>,
  },
];

describe("DataTable Suite", () => {
  it("renders table with data and default page size", async () => {
    const el = await render(
      <DataTable
        columns={COLUMNS}
        data={TEST_DATA}
        searchKey="name"
        initialPageSize={10}
      />
    );

    // Initial page shows 10 items
    const cells = el.querySelectorAll(".cell-name");
    expect(cells.length).toBe(10);
    expect(cells[0].textContent).toBe("User 1");

    // Shows total records
    expect(el.textContent).toContain("Showing");
    expect(el.textContent).toContain("of");
    expect(el.textContent).toContain("35");
  });

  it("filters rows when searching", async () => {
    const el = await render(
      <DataTable
        columns={COLUMNS}
        data={TEST_DATA}
        searchKey="name"
        searchPlaceholder="Search by name..."
        initialPageSize={10}
      />
    );

    const input = el.querySelector("input") as HTMLInputElement;
    expect(input).not.toBeNull();

    await act(async () => {
      changeInputValue(input, "User 12");
    });

    const cells = el.querySelectorAll(".cell-name");
    expect(cells.length).toBe(1);
    expect(cells[0].textContent).toBe("User 12");
  });

  it("navigates pages via pagination controls", async () => {
    const el = await render(
      <DataTable
        columns={COLUMNS}
        data={TEST_DATA}
        searchKey="name"
        initialPageSize={10}
      />
    );

    const nextBtn = el.querySelector('button[title="Go to next page"]') as HTMLButtonElement;
    expect(nextBtn).not.toBeNull();

    await act(async () => {
      nextBtn.click();
    });

    const cells = el.querySelectorAll(".cell-name");
    expect(cells[0].textContent).toBe("User 11");
    expect(el.textContent).toContain("Page 2 of 4");
  });

  it("displays empty state when no records match", async () => {
    const el = await render(
      <DataTable
        columns={COLUMNS}
        data={TEST_DATA}
        searchKey="name"
        searchPlaceholder="Search by name..."
      />
    );

    const input = el.querySelector("input") as HTMLInputElement;
    await act(async () => {
      changeInputValue(input, "NonExistentXYZ");
    });

    expect(el.textContent).toContain("No records found");
  });

  it("opens column visibility options dropdown without MenuGroupContext error", async () => {
    const el = await render(
      <DataTable
        columns={COLUMNS}
        data={TEST_DATA}
        searchKey="name"
        enableColumnVisibility={true}
      />
    );

    // Find the "Columns" button
    const columnsBtn = Array.from(el.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Columns")
    );
    expect(columnsBtn).toBeDefined();

    // Clicking it opens the dropdown without throwing MenuGroupContext error
    await act(async () => {
      columnsBtn?.click();
    });

    // Content should show "Toggle Columns"
    expect(document.body.textContent).toContain("Toggle Columns");
  });
});
