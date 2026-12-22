"use client";

import * as React from "react";
import { cn } from "cn";

type SwitchProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "size" | "onChange"> & {
  size?: "sm" | "default";
  onCheckedChange?: (checked: boolean) => void;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
};

const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(
  ({ className, size = "default", checked, defaultChecked, onCheckedChange, onChange, ...props }, ref) => {
    return (
      <span className="form-check form-switch d-inline-flex align-items-center mb-0 min-h-0">
        <input
          ref={ref}
          type="checkbox"
          role="switch"
          data-slot="switch"
          data-size={size}
          checked={checked}
          defaultChecked={defaultChecked}
          onChange={(e) => {
            onChange?.(e);
            onCheckedChange?.(e.target.checked);
          }}
          className={cn("form-check-input cursor-pointer my-0", className)}
          {...props}
        />
      </span>
    );
  }
);
Switch.displayName = "Switch";

export { Switch };
