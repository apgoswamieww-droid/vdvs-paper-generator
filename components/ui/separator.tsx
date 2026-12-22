"use client";

import * as React from "react";
import { cn } from "cn";

function Separator({
  className,
  orientation = "horizontal",
  ...props
}: React.ComponentProps<"div"> & {
  orientation?: "horizontal" | "vertical";
}) {
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      data-slot="separator"
      className={cn(
        orientation === "vertical"
          ? "vr align-self-stretch"
          : "border-top w-100 my-1",
        className
      )}
      {...props}
    />
  );
}

export { Separator };
