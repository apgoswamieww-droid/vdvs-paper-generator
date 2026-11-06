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
    <div className="flex flex-col gap-3 py-2 sm:flex-row sm:items-center sm:justify-between">
      {/* Search and faceted filters */}
      <div className="flex flex-1 flex-wrap items-center gap-2">
        {searchColumn && (
          <div className="relative w-full sm:w-64 md:w-80">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={searchPlaceholder}
              value={searchValue}
              onChange={(event) => searchColumn.setFilterValue(event.target.value)}
              className="h-8 pl-8 pr-8 text-xs bg-background/80"
            />
            {searchValue ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => searchColumn.setFilterValue("")}
                className="absolute right-1 top-1/2 h-6 w-6 -translate-y-1/2 p-0 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3 w-3" />
                <span className="sr-only">Clear search</span>
              </Button>
            ) : null}
          </div>
        )}

        {/* Faceted filters injected as children */}
        {children}

        {/* Reset button when filtered */}
        {isFiltered && (
          <Button
            variant="ghost"
            onClick={() => table.resetColumnFilters()}
            className="h-8 px-2 lg:px-3 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
          >
            Reset
            <X className="ml-1.5 h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {/* Right side actions, export & column view options */}
      <div className="flex items-center gap-2">
        {actions}
        {enableExport && (
          <DataTableExport table={table} filename={exportFilename} />
        )}
        {enableColumnVisibility && <DataTableViewOptions table={table} />}
      </div>
    </div>
  );
}

