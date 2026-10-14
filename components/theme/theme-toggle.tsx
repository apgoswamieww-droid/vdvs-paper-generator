"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { Sun, Moon, Laptop, Check, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export function ThemeToggle({
  className,
  showLabel = true,
}: {
  className?: string;
  showLabel?: boolean;
}) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const currentTheme = mounted ? (theme === "system" ? resolvedTheme : theme) : undefined;
  const isDark = currentTheme === "dark";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-lg border border-border/80 bg-card px-2.5 py-1.5 text-xs font-semibold text-foreground shadow-xs transition-all hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
          className
        )}
        aria-label="Toggle theme"
      >
        {/* Sun icon for light mode */}
        <Sun className="h-4 w-4 text-amber-500 dark:hidden shrink-0" />
        {/* Moon icon for dark mode */}
        <Moon className="h-4 w-4 text-amber-400 hidden dark:block shrink-0" />

        {showLabel && (
          <span className="font-[Nunito] capitalize select-none">
            {mounted ? (isDark ? "Dark" : "Light") : "Theme"}
          </span>
        )}

        <ChevronDown className="h-3 w-3 text-muted-foreground opacity-60" />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-40 p-1.5 z-50">
        <DropdownMenuItem
          onClick={() => setTheme("light")}
          className="flex items-center justify-between cursor-pointer rounded-md px-2.5 py-2 text-xs font-[Nunito] font-medium transition-colors hover:bg-accent"
        >
          <span className="flex items-center gap-2">
            <Sun className="h-4 w-4 text-amber-500" />
            <span>Light</span>
          </span>
          {mounted && theme === "light" && <Check className="h-3.5 w-3.5 text-primary" />}
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={() => setTheme("dark")}
          className="flex items-center justify-between cursor-pointer rounded-md px-2.5 py-2 text-xs font-[Nunito] font-medium transition-colors hover:bg-accent"
        >
          <span className="flex items-center gap-2">
            <Moon className="h-4 w-4 text-amber-400" />
            <span>Dark</span>
          </span>
          {mounted && theme === "dark" && <Check className="h-3.5 w-3.5 text-primary" />}
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={() => setTheme("system")}
          className="flex items-center justify-between cursor-pointer rounded-md px-2.5 py-2 text-xs font-[Nunito] font-medium transition-colors hover:bg-accent"
        >
          <span className="flex items-center gap-2">
            <Laptop className="h-4 w-4 text-muted-foreground" />
            <span>System</span>
          </span>
          {mounted && theme === "system" && <Check className="h-3.5 w-3.5 text-primary" />}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

