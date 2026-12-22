"use client";

import * as React from "react";
import { cn } from "cn";

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("placeholder-glow rounded bg-secondary-subtle", className)}
      {...props}
    >
      <span className="placeholder w-100 h-100 d-block rounded" />
    </div>
  );
}

export { Skeleton };
