"use client";

import type { Table } from "@tanstack/react-table";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { DataTableViewOptions } from "./data-table-view-options";
import { DataTableExport } from "./data-table-export";

interface DataTableToolbarProps<TData> {
  table: Table<TData>;
  searchKey?: string;
  searchPlaceholder?: string;
  enableExport?: boolean;
  exportFilename?: string;
  enableColumnVisibility?: boolean;
  children?: React.ReactNode;
  actions?: React.ReactNode;
}

export function DataTableToolbar<TData>({
  table,
  searchKey,
  searchPlaceholder = "Search...",
  enableExport = true,
  exportFilename,
  enableColumnVisibility = true,
  children,
  actions,
}: DataTableToolbarProps<TData>) {
  const isFiltered = table.getState().columnFilters.length > 0;
  const searchColumn = searchKey ? table.getColumn(searchKey) : null;
  const searchValue = (searchColumn?.getFilterValue() as string) ?? "";

  return (
    <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2 py-2">
      {/* Search and faceted filters */}
      <div className="d-flex flex-grow-1 flex-wrap align-items-center gap-2">
        {searchColumn && (
          <div className="input-group input-group-sm" style={{ maxWidth: 320 }}>
            <span className="input-group-text bg-body border-end-0 text-body-secondary">
              <Search size={14} />
            </span>
            <Input
              placeholder={searchPlaceholder}
              value={searchValue}
              onChange={(event) => searchColumn.setFilterValue(event.target.value)}
              className="form-control-sm border-start-0 ps-1"
            />
            {searchValue ? (
              <button
                type="button"
                onClick={() => searchColumn.setFilterValue("")}
                className="btn btn-outline-secondary btn-sm border-start-0"
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            ) : null}
          </div>
        )}

        {/* Faceted filters injected as children */}
        {children}

        {/* Reset button when filtered */}
        {isFiltered && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => table.resetColumnFilters()}
            className="text-body-secondary"
          >
            Reset
            <X size={14} />
          </Button>
        )}
      </div>

      {/* Right side actions, export & column view options */}
      <div className="d-flex align-items-center gap-2">
        {actions}
        {enableExport && (
          <DataTableExport table={table} filename={exportFilename} />
        )}
        {enableColumnVisibility && <DataTableViewOptions table={table} />}
      </div>
    </div>
  );
}
