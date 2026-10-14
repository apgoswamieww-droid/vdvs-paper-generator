"use client";

import { useTheme } from "next-themes";
import { Toaster as SonnerToaster } from "sonner";

export function AppToaster() {
  const { theme = "system" } = useTheme();

  return (
    <SonnerToaster
      theme={theme as "light" | "dark" | "system"}
      position="top-right"
      richColors
      closeButton
      duration={4000}
      toastOptions={{
        className:
          "font-[Nunito] border border-border bg-card text-card-foreground shadow-xl",
      }}
    />
  );
}
