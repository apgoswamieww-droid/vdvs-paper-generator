"use client";

import * as React from "react";
import BsButton from "react-bootstrap/Button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const buttonVariants = cva("btn", {
  variants: {
    variant: {
      default: "btn-primary",
      outline: "btn-outline-secondary",
      secondary: "btn-secondary",
      ghost: "btn-link text-body text-decoration-none",
      destructive: "btn-danger",
      link: "btn-link",
    },
    size: {
      default: "",
      xs: "btn-sm py-0 px-2 small",
      sm: "btn-sm",
      lg: "btn-lg",
      icon: "btn-sm p-1 d-inline-flex align-items-center justify-content-center",
      "icon-xs": "btn-sm p-0 d-inline-flex align-items-center justify-content-center",
      "icon-sm": "btn-sm p-1 d-inline-flex align-items-center justify-content-center",
      "icon-lg": "p-2 d-inline-flex align-items-center justify-content-center",
    },
  },
  defaultVariants: {
    variant: "default",
    size: "default",
  },
});

const BS_VARIANT_MAP = {
  default: "primary",
  outline: "outline-secondary",
  secondary: "secondary",
  ghost: "link",
  destructive: "danger",
  link: "link",
} as const;

type ButtonProps = Omit<React.ComponentPropsWithoutRef<"button">, "color"> &
  VariantProps<typeof buttonVariants>;

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", type = "button", ...props }, ref) => {
    const bsVariant = BS_VARIANT_MAP[variant ?? "default"];
    const bsSize = size === "lg" || size === "icon-lg" ? "lg" : size === "sm" || size === "xs" || size === "icon" || size === "icon-xs" || size === "icon-sm" ? "sm" : undefined;

    return (
      <BsButton
        ref={ref}
        type={type}
        variant={bsVariant}
        size={bsSize}
        data-slot="button"
        className={cn(buttonVariants({ variant, size }), className)}
        {...(props as React.ComponentProps<typeof BsButton>)}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
