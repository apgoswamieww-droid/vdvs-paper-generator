"use client";

import * as React from "react";
import FormControl from "react-bootstrap/FormControl";
import { cn } from "cn";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, size: _size, ...props }, ref) => {
    return (
      <FormControl
        ref={ref}
        type={type}
        data-slot="input"
        className={cn("form-control", className)}
        {...(props as React.ComponentProps<typeof FormControl>)}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
