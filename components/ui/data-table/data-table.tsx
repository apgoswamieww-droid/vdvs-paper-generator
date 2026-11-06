"use client";

import * as React from "react";
import {
  flexRender,
  getCoreRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnFiltersState,
  type PaginationState,
  type SortingState,
  type VisibilityState,
  type Table as TanStackTable,
  type OnChangeFn,
} from "@tanstack/react-table";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { DataTablePagination } from "./data-table-pagination";
import { DataTableToolbar } from "./data-table-toolbar";
import { DataTableSkeleton } from "./data-table-skeleton";
import { FileQuestion } from "lucide-react";

export interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  searchKey?: string;
  searchPlaceholder?: string;
  pageSizeOptions?: number[];
  initialPageSize?: number;
  enablePagination?: boolean;
  enableColumnVisibility?: boolean;
  enableExport?: boolean;
  exportFilename?: string;
  loading?: boolean;
  emptyMessage?: React.ReactNode;
  toolbarChildren?: React.ReactNode;
  toolbarActions?: React.ReactNode;
  manualPagination?: boolean;
  pageCount?: number;
  pagination?: PaginationState;
  onPaginationChange?: OnChangeFn<PaginationState>;
  columnFilters?: ColumnFiltersState;
  onColumnFiltersChange?: OnChangeFn<ColumnFiltersState>;
  sorting?: SortingState;
  onSortingChange?: OnChangeFn<SortingState>;
  tableInstanceCallback?: (table: TanStackTable<TData>) => void;
  getRowId?: (row: TData, index: number) => string;
  onRowClick?: (row: TData) => void;
}

export function DataTable<TData, TValue>({
  columns,
  data,
  searchKey,
  searchPlaceholder,
  pageSizeOptions = [10, 25, 50, 100],
  initialPageSize = 10,
  enablePagination = true,
  enableColumnVisibility = true,
  enableExport = true,
  exportFilename,
  loading = false,
  emptyMessage,
  toolbarChildren,
  toolbarActions,
  manualPagination = false,
  pageCount,
  pagination: controlledPagination,
  onPaginationChange: setControlledPagination,
  columnFilters: controlledColumnFilters,
  onColumnFiltersChange: setControlledColumnFilters,
  sorting: controlledSorting,
  onSortingChange: setControlledSorting,
  tableInstanceCallback,
  getRowId,
  onRowClick,
}: DataTableProps<TData, TValue>) {
  const [rowSelection, setRowSelection] = React.useState({});
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  const [internalColumnFilters, setInternalColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [internalSorting, setInternalSorting] = React.useState<SortingState>([]);
  const [internalPagination, setInternalPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: initialPageSize,
  });

  const columnFilters = controlledColumnFilters ?? internalColumnFilters;
  const onColumnFiltersChange = setControlledColumnFilters ?? setInternalColumnFilters;
  const sorting = controlledSorting ?? internalSorting;
  const onSortingChange = setControlledSorting ?? setInternalSorting;
  const pagination = controlledPagination ?? internalPagination;
  const onPaginationChange = setControlledPagination ?? setInternalPagination;

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      columnVisibility,
      rowSelection,
      columnFilters,
      pagination,
    },
    enableRowSelection: true,
    manualPagination,
    pageCount: manualPagination ? pageCount : undefined,
    onRowSelectionChange: setRowSelection,
    onSortingChange,
    onColumnFiltersChange,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: enablePagination ? getPaginationRowModel() : undefined,
    getSortedRowModel: getSortedRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    getRowId,
  });

  React.useEffect(() => {
    if (tableInstanceCallback) {
      tableInstanceCallback(table);
    }
  }, [table, tableInstanceCallback]);

  return (
    <div className="space-y-3">
      {/* Table Toolbar (Search, Faceted Filters, Export, Column Visibility) */}
      <DataTableToolbar
        table={table}
        searchKey={searchKey}
        searchPlaceholder={searchPlaceholder}
        enableExport={enableExport}
        exportFilename={exportFilename}
        enableColumnVisibility={enableColumnVisibility}
        actions={toolbarActions}
      >
        {toolbarChildren}
      </DataTableToolbar>

      {/* Table Wrapper Card */}
      <Card className="overflow-hidden border border-border/70 bg-card/80 shadow-xs">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/40">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id} className="hover:bg-transparent">
                  {headerGroup.headers.map((header) => {
                    return (
                      <TableHead
                        key={header.id}
                        colSpan={header.colSpan}
                        className="py-3 font-bold text-xs uppercase tracking-wider text-muted-foreground whitespace-nowrap"
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {loading ? (
                <DataTableSkeleton columnCount={columns.length} rowCount={pagination.pageSize} />
              ) : table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() && "selected"}
                    className={cn(
                      "hover:bg-muted/30 transition-colors",
                      onRowClick && "cursor-pointer"
                    )}
                    onClick={() => onRowClick?.(row.original)}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id} className="py-3">
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="h-44 text-center text-muted-foreground text-sm"
                  >
                    {emptyMessage ?? (
                      <div className="flex flex-col items-center justify-center space-y-2 py-6">
                        <FileQuestion className="h-8 w-8 text-muted-foreground/40" />
                        <span className="font-semibold text-foreground">No records found</span>
                        <p className="text-xs text-muted-foreground max-w-sm">
                          Try adjusting your search criteria or clear active filters.
                        </p>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination bar with per-page dropdown and records counter */}
        {enablePagination && (
          <div className="border-t border-border/50">
            <DataTablePagination
              table={table}
              pageSizeOptions={pageSizeOptions}
            />
          </div>
        )}
      </Card>
    </div>
  );
}
