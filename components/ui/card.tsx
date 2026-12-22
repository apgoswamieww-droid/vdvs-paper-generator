"use client";

import * as React from "react";
import BsCard from "react-bootstrap/Card";
import { cn } from "cn";

function Card({
  className,
  size = "default",
  ...props
}: React.ComponentProps<"div"> & { size?: "default" | "sm" }) {
  return (
    <BsCard
      data-slot="card"
      data-size={size}
      className={cn("shadow-sm", className)}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <BsCard.Header
      data-slot="card-header"
      className={cn(
        "bg-transparent border-bottom-0 pt-3 px-3 pb-1 d-flex flex-column gap-1",
        className
      )}
      {...props}
    />
  );
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <BsCard.Title
      as="div"
      data-slot="card-title"
      className={cn("h6 mb-0 fw-bold", className)}
      {...props}
    />
  );
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("small text-body-secondary", className)}
      {...props}
    />
  );
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn("ms-auto", className)}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <BsCard.Body
      data-slot="card-content"
      className={cn("p-3", className)}
      {...props}
    />
  );
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <BsCard.Footer
      data-slot="card-footer"
      className={cn("bg-body-tertiary d-flex align-items-center p-3", className)}
      {...props}
    />
  );
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
};
