"use client";

import type { Table } from "@tanstack/react-table";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

interface DataTableExportProps<TData> {
  table: Table<TData>;
  filename?: string;
  excludeColumns?: string[];
}

export function DataTableExport<TData>({
  table,
  filename = "export.csv",
  excludeColumns = ["actions", "select"],
}: DataTableExportProps<TData>) {
  function handleExportCsv() {
    const visibleColumns = table
      .getAllLeafColumns()
      .filter(
        (col) =>
          col.getIsVisible() &&
          !excludeColumns.includes(col.id.toLowerCase())
      );

    const headers = visibleColumns.map((col) => {
      const headerVal = col.columnDef.header;
      if (typeof headerVal === "string") return headerVal;
      return col.id.replace(/([A-Z])/g, " $1");
    });

    const rows = table.getFilteredRowModel().rows.map((row) => {
      return visibleColumns.map((col) => {
        const val = row.getValue(col.id);
        if (val === null || val === undefined) return "";
        if (typeof val === "object") return JSON.stringify(val);
        const str = String(val).replace(/"/g, '""');
        return `"${str}"`;
      });
    });

    const csvContent = [
      headers.map((h) => `"${h}"`).join(","),
      ...rows.map((r) => r.join(",")),
    ].join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleExportCsv}
      className="h-8 gap-1.5 text-xs font-semibold cursor-pointer"
      title="Export to CSV"
    >
      <Download className="h-3.5 w-3.5" />
      <span className="hidden sm:inline">Export CSV</span>
    </Button>
  );
}

