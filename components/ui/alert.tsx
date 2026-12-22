"use client";

import * as React from "react";
import BsAlert from "react-bootstrap/Alert";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const alertVariants = cva("alert mb-0", {
  variants: {
    variant: {
      default: "alert-light border",
      destructive: "alert-danger",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

function Alert({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return (
    <BsAlert
      variant={variant === "destructive" ? "danger" : "light"}
      data-slot="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <BsAlert.Heading
      as="div"
      data-slot="alert-title"
      className={cn("h6 fw-semibold mb-1", className)}
      {...props}
    />
  );
}

function AlertDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn("small mb-0", className)}
      {...props}
    />
  );
}

function AlertAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-action"
      className={cn("position-absolute top-0 end-0 m-2", className)}
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription, AlertAction };
