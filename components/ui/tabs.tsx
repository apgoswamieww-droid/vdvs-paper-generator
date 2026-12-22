"use client";

import * as React from "react";
import Nav from "react-bootstrap/Nav";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

type TabsContextValue = {
  value?: string;
  onValueChange?: (value: string) => void;
};

const TabsContext = React.createContext<TabsContextValue>({});

type TabsProps = React.ComponentProps<"div"> & {
  value?: string;
  defaultValue?: string;
  orientation?: "horizontal" | "vertical";
  onValueChange?: (value: string) => void;
};

function Tabs({
  className,
  value,
  defaultValue,
  orientation = "horizontal",
  onValueChange,
  ...props
}: TabsProps) {
  const [internal, setInternal] = React.useState(defaultValue);
  const current = value !== undefined ? value : internal;

  const handleSelect = React.useCallback(
    (next: string) => {
      if (value === undefined) setInternal(next);
      onValueChange?.(next);
    },
    [value, onValueChange]
  );

  return (
    <TabsContext.Provider value={{ value: current, onValueChange: handleSelect }}>
      <div
        data-slot="tabs"
        data-orientation={orientation}
        className={cn(
          "d-flex gap-3",
          orientation === "vertical" ? "flex-row" : "flex-column",
          className
        )}
        {...props}
      />
    </TabsContext.Provider>
  );
}

const tabsListVariants = cva("nav", {
  variants: {
    variant: {
      default: "nav-pills bg-body-tertiary p-1 rounded gap-1",
      line: "nav-tabs border-bottom",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

function TabsList({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof tabsListVariants>) {
  return (
    <Nav
      role="tablist"
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...(props as React.ComponentProps<typeof Nav>)}
    />
  );
}

function TabsTrigger({
  className,
  value,
  onClick,
  ...props
}: React.ComponentProps<"button"> & { value: string }) {
  const ctx = React.useContext(TabsContext);
  const isActive = ctx.value === value;

  return (
    <button
      type="button"
      role="tab"
      aria-selected={isActive}
      data-slot="tabs-trigger"
      data-state={isActive ? "active" : "inactive"}
      onClick={(e) => {
        ctx.onValueChange?.(value);
        onClick?.(e);
      }}
      className={cn(
        "nav-link d-inline-flex align-items-center gap-2 py-1 px-3 small fw-semibold",
        isActive && "active",
        className
      )}
      {...props}
    />
  );
}

function TabsContent({
  className,
  value,
  ...props
}: React.ComponentProps<"div"> & { value: string }) {
  const ctx = React.useContext(TabsContext);
  if (ctx.value !== value) return null;

  return (
    <div
      role="tabpanel"
      data-slot="tabs-content"
      className={cn("flex-grow-1", className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants };
