"use client";

import * as React from "react";
import FormControl from "react-bootstrap/FormControl";
import { cn } from "cn";

const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.ComponentProps<"textarea">
>(({ className, ...props }, ref) => {
  return (
    <FormControl
      as="textarea"
      ref={ref}
      data-slot="textarea"
      className={cn("form-control", className)}
      {...(props as React.ComponentProps<typeof FormControl>)}
    />
  );
});
Textarea.displayName = "Textarea";

export { Textarea };
