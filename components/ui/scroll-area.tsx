"use client";

import * as React from "react";
import { cn } from "cn";

function ScrollArea({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="scroll-area"
      className={cn("overflow-auto position-relative", className)}
      {...props}
    >
      {children}
    </div>
  );
}

function ScrollBar({
  className,
  ...props
}: React.ComponentProps<"div"> & { orientation?: "vertical" | "horizontal" }) {
  return <div data-slot="scroll-area-scrollbar" className={cn(className)} {...props} />;
}

export { ScrollArea, ScrollBar };
