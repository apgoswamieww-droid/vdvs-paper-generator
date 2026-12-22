"use client";

import type { Column } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface DataTableColumnHeaderProps<TData, TValue>
  extends React.HTMLAttributes<HTMLDivElement> {
  column: Column<TData, TValue>;
  title: string;
}

export function DataTableColumnHeader<TData, TValue>({
  column,
  title,
  className,
}: DataTableColumnHeaderProps<TData, TValue>) {
  if (!column.getCanSort()) {
    return (
      <div
        className={cn(
          "fw-bold text-uppercase text-body-secondary text-nowrap",
          className
        )}
        style={{ fontSize: "0.72rem", letterSpacing: "0.05em" }}
      >
        {title}
      </div>
    );
  }

  const isSorted = column.getIsSorted();

  return (
    <div className={cn("d-inline-flex align-items-center", className)}>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button
              type="button"
              className="btn btn-link btn-sm p-0 border-0 text-decoration-none d-inline-flex align-items-center gap-1 fw-bold text-uppercase text-body-secondary text-nowrap"
              style={{ fontSize: "0.72rem", letterSpacing: "0.05em" }}
            />
          }
        >
          <span>{title}</span>
          {isSorted === "desc" ? (
            <ArrowDown size={13} className="text-primary flex-shrink-0" />
          ) : isSorted === "asc" ? (
            <ArrowUp size={13} className="text-primary flex-shrink-0" />
          ) : (
            <ChevronsUpDown size={13} className="opacity-50 flex-shrink-0" />
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" style={{ minWidth: 150 }}>
          <DropdownMenuItem
            onClick={() => column.toggleSorting(false)}
            className="cursor-pointer gap-2 small"
          >
            <ArrowUp size={14} className="text-body-secondary" />
            <span>Ascending</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => column.toggleSorting(true)}
            className="cursor-pointer gap-2 small"
          >
            <ArrowDown size={14} className="text-body-secondary" />
            <span>Descending</span>
          </DropdownMenuItem>
          {isSorted && (
            <DropdownMenuItem
              onClick={() => column.clearSorting()}
              className="cursor-pointer gap-2 small"
            >
              <ChevronsUpDown size={14} className="text-body-secondary" />
              <span>Clear Sort</span>
            </DropdownMenuItem>
          )}
          {column.getCanHide() && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => column.toggleVisibility(false)}
                className="cursor-pointer gap-2 small"
              >
                <EyeOff size={14} className="text-body-secondary" />
                <span>Hide Column</span>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
