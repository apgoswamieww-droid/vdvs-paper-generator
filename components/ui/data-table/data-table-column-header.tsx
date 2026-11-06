"use client";

import type { Column } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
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
    return <div className={cn("text-xs font-bold uppercase tracking-wider", className)}>{title}</div>;
  }

  const isSorted = column.getIsSorted();

  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 h-8 data-popup-open:bg-accent text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <span>{title}</span>
              {isSorted === "desc" ? (
                <ArrowDown className="ml-1 h-3.5 w-3.5 text-primary" />
              ) : isSorted === "asc" ? (
                <ArrowUp className="ml-1 h-3.5 w-3.5 text-primary" />
              ) : (
                <ChevronsUpDown className="ml-1 h-3.5 w-3.5 opacity-50" />
              )}
            </Button>
          }
        />
        <DropdownMenuContent align="start" className="w-40">
          <DropdownMenuItem
            onClick={() => column.toggleSorting(false)}
            className="cursor-pointer gap-2 text-xs"
          >
            <ArrowUp className="h-3.5 w-3.5 text-muted-foreground" />
            <span>Ascending</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => column.toggleSorting(true)}
            className="cursor-pointer gap-2 text-xs"
          >
            <ArrowDown className="h-3.5 w-3.5 text-muted-foreground" />
            <span>Descending</span>
          </DropdownMenuItem>
          {isSorted && (
            <DropdownMenuItem
              onClick={() => column.clearSorting()}
              className="cursor-pointer gap-2 text-xs"
            >
              <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Clear Sort</span>
            </DropdownMenuItem>
          )}
          {column.getCanHide() && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => column.toggleVisibility(false)}
                className="cursor-pointer gap-2 text-xs"
              >
                <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Hide Column</span>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

