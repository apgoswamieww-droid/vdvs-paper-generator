"use client";

import type { Column } from "@tanstack/react-table";
import type { LucideIcon } from "lucide-react";
import { PlusCircle, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface FacetedOption {
  label: string;
  value: string;
  icon?: LucideIcon;
  count?: number;
}

interface DataTableFacetedFilterProps<TData, TValue> {
  column?: Column<TData, TValue>;
  title?: string;
  options: FacetedOption[];
}

export function DataTableFacetedFilter<TData, TValue>({
  column,
  title,
  options,
}: DataTableFacetedFilterProps<TData, TValue>) {
  const selectedValues = new Set((column?.getFilterValue() as string[]) || []);

  function handleSelect(value: string) {
    const next = new Set(selectedValues);
    if (next.has(value)) {
      next.delete(value);
    } else {
      next.add(value);
    }
    const filterValues = Array.from(next);
    column?.setFilterValue(filterValues.length ? filterValues : undefined);
  }

  function handleClear() {
    column?.setFilterValue(undefined);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="h-8 border-dashed text-xs font-medium cursor-pointer"
          >
            <PlusCircle className="mr-1.5 h-3.5 w-3.5" />
            <span>{title}</span>
            {selectedValues?.size > 0 && (
              <>
                <span className="mx-1 h-3.5 w-px bg-border" />
                <Badge
                  variant="secondary"
                  className="rounded-sm px-1.5 py-0 text-[10px] font-bold lg:hidden"
                >
                  {selectedValues.size}
                </Badge>
                <div className="hidden gap-1 lg:flex">
                  {selectedValues.size > 2 ? (
                    <Badge
                      variant="secondary"
                      className="rounded-sm px-1.5 py-0 text-[10px] font-bold"
                    >
                      {selectedValues.size} selected
                    </Badge>
                  ) : (
                    options
                      .filter((opt) => selectedValues.has(opt.value))
                      .map((opt) => (
                        <Badge
                          variant="secondary"
                          key={opt.value}
                          className="rounded-sm px-1.5 py-0 text-[10px] font-bold"
                        >
                          {opt.label}
                        </Badge>
                      ))
                  )}
                </div>
              </>
            )}
          </Button>
        }
      />
      <DropdownMenuContent align="start" className="w-48">
        <DropdownMenuLabel className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Filter by {title}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {options.map((option) => {
          const isSelected = selectedValues.has(option.value);
          return (
            <DropdownMenuCheckboxItem
              key={option.value}
              checked={isSelected}
              onCheckedChange={() => handleSelect(option.value)}
              className="cursor-pointer gap-2 text-xs"
            >
              {option.icon && (
                <option.icon className="h-3.5 w-3.5 text-muted-foreground" />
              )}
              <span className="flex-1">{option.label}</span>
              {typeof option.count === "number" && (
                <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                  {option.count}
                </span>
              )}
            </DropdownMenuCheckboxItem>
          );
        })}
        {selectedValues.size > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={handleClear}
              className="cursor-pointer justify-center text-center text-xs font-semibold text-primary"
            >
              Clear filters
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

