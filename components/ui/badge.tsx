"use client";

import * as React from "react";
import BsBadge from "react-bootstrap/Badge";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const badgeVariants = cva(
  "badge rounded-pill d-inline-flex align-items-center gap-1 fw-semibold",
  {
    variants: {
      variant: {
        default: "bg-primary text-white",
        secondary: "bg-body-tertiary text-body border",
        destructive: "bg-danger-subtle text-danger-emphasis border border-danger-subtle",
        outline: "border bg-transparent text-body",
        ghost: "bg-body-tertiary text-body-secondary",
        link: "text-primary text-decoration-underline bg-transparent",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

type BadgeProps = React.ComponentPropsWithoutRef<"span"> &
  VariantProps<typeof badgeVariants> & {
    render?: React.ReactElement;
  };

function Badge({ className, variant = "default", render, children, ...props }: BadgeProps) {
  if (render && React.isValidElement(render)) {
    const renderProps = render.props as Record<string, unknown>;
    return React.cloneElement(render, {
      ...props,
      className: cn(badgeVariants({ variant }), renderProps.className as string | undefined, className),
      "data-slot": "badge",
    } as Record<string, unknown>);
  }

  return (
    <BsBadge
      pill
      bg={undefined}
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    >
      {children}
    </BsBadge>
  );
}

export { Badge, badgeVariants };
