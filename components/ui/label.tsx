"use client";

import * as React from "react";
import FormLabel from "react-bootstrap/FormLabel";
import { cn } from "cn";

function Label({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <FormLabel
      data-slot="label"
      className={cn(
        "form-label d-inline-flex align-items-center gap-2 fw-semibold small mb-1",
        className
      )}
      {...props}
    />
  );
}

export { Label };
