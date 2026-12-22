"use client";

import * as React from "react";
import Dropdown from "react-bootstrap/Dropdown";
import { CheckIcon, ChevronRightIcon } from "lucide-react";
import { cn } from "cn";

type DropdownContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

const DropdownMenuContext = React.createContext<DropdownContextValue>({
  open: false,
  setOpen: () => {},
});

function DropdownMenu({
  open,
  defaultOpen = false,
  onOpenChange,
  children,
}: {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: React.ReactNode;
}) {
  const [internal, setInternal] = React.useState(defaultOpen);
  const isOpen = open !== undefined ? open : internal;

  const setOpen = React.useCallback(
    (next: boolean) => {
      if (open === undefined) setInternal(next);
      onOpenChange?.(next);
    },
    [open, onOpenChange]
  );

  return (
    <DropdownMenuContext.Provider value={{ open: isOpen, setOpen }}>
      <Dropdown
        show={isOpen}
        onToggle={(next) => setOpen(Boolean(next))}
        data-slot="dropdown-menu"
      >
        {children}
      </Dropdown>
    </DropdownMenuContext.Provider>
  );
}

function DropdownMenuPortal({ children }: { children?: React.ReactNode }) {
  return <>{children}</>;
}

function DropdownMenuTrigger({
  children,
  render,
  className,
  ...props
}: React.ComponentProps<"button"> & { render?: React.ReactElement }) {
  if (render && React.isValidElement(render)) {
    const renderProps = render.props as Record<string, unknown>;
    return (
      <Dropdown.Toggle
        as={render.type as React.ElementType}
        data-slot="dropdown-menu-trigger"
        {...renderProps}
        {...props}
        className={cn("no-caret", renderProps.className as string | undefined, className)}
      >
        {children ?? (renderProps.children as React.ReactNode)}
      </Dropdown.Toggle>
    );
  }

  return (
    <Dropdown.Toggle
      as="button"
      type="button"
      data-slot="dropdown-menu-trigger"
      className={cn("btn btn-sm no-caret", className)}
      {...(props as Record<string, unknown>)}
    >
      {children}
    </Dropdown.Toggle>
  );
}

function DropdownMenuContent({
  align = "start",
  className,
  children,
}: React.ComponentProps<"div"> & {
  align?: "start" | "center" | "end";
  alignOffset?: number;
  side?: "top" | "bottom" | "left" | "right";
  sideOffset?: number;
}) {
  return (
    <Dropdown.Menu
      align={align === "end" ? "end" : "start"}
      data-slot="dropdown-menu-content"
      className={cn("shadow-sm", className)}
    >
      {children}
    </Dropdown.Menu>
  );
}

function DropdownMenuGroup({ className, ...props }: React.ComponentProps<"div">) {
  return <div role="group" data-slot="dropdown-menu-group" className={className} {...props} />;
}

function DropdownMenuLabel({
  className,
  inset,
  ...props
}: React.ComponentProps<"div"> & { inset?: boolean }) {
  return (
    <Dropdown.Header
      data-slot="dropdown-menu-label"
      className={cn("small fw-semibold text-body-secondary", inset && "ps-4", className)}
      {...props}
    />
  );
}

function DropdownMenuItem({
  className,
  inset,
  variant = "default",
  render,
  onClick,
  children,
  ...props
}: React.ComponentProps<"button"> & {
  inset?: boolean;
  variant?: "default" | "destructive";
  render?: React.ReactElement;
}) {
  const itemClass = cn(
    "d-flex align-items-center gap-2 small",
    inset && "ps-4",
    variant === "destructive" && "text-danger",
    className
  );

  if (render && React.isValidElement(render)) {
    const renderProps = render.props as Record<string, unknown>;
    return (
      <Dropdown.Item
        as={render.type as React.ElementType}
        data-slot="dropdown-menu-item"
        data-variant={variant}
        onClick={onClick as unknown as React.MouseEventHandler<HTMLElement>}
        className={cn(itemClass, renderProps.className as string | undefined)}
        {...renderProps}
        {...(props as Record<string, unknown>)}
      >
        {children ?? (renderProps.children as React.ReactNode)}
      </Dropdown.Item>
    );
  }

  return (
    <Dropdown.Item
      as="button"
      type="button"
      data-slot="dropdown-menu-item"
      data-variant={variant}
      onClick={onClick as unknown as React.MouseEventHandler<HTMLElement>}
      className={itemClass}
      {...(props as Record<string, unknown>)}
    >
      {children}
    </Dropdown.Item>
  );
}

function DropdownMenuSub({ children }: { children?: React.ReactNode }) {
  return <div data-slot="dropdown-menu-sub">{children}</div>;
}

function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: React.ComponentProps<"button"> & { inset?: boolean }) {
  return (
    <button
      type="button"
      data-slot="dropdown-menu-sub-trigger"
      className={cn(
        "dropdown-item d-flex align-items-center justify-content-between gap-2 small",
        inset && "ps-4",
        className
      )}
      {...props}
    >
      <span className="d-inline-flex align-items-center gap-2">{children}</span>
      <ChevronRightIcon size={14} />
    </button>
  );
}

function DropdownMenuSubContent({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuContent>) {
  return <DropdownMenuContent className={className} {...props} />;
}

function DropdownMenuCheckboxItem({
  className,
  children,
  checked,
  onCheckedChange,
  onClick,
  inset,
  ...props
}: React.ComponentProps<"button"> & {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  inset?: boolean;
}) {
  return (
    <Dropdown.Item
      as="button"
      type="button"
      role="menuitemcheckbox"
      aria-checked={checked}
      data-slot="dropdown-menu-checkbox-item"
      onClick={(e: React.MouseEvent<HTMLElement>) => {
        onCheckedChange?.(!checked);
        onClick?.(e as unknown as React.MouseEvent<HTMLButtonElement>);
      }}
      className={cn(
        "d-flex align-items-center justify-content-between gap-2 small",
        inset && "ps-4",
        className
      )}
      {...(props as Record<string, unknown>)}
    >
      <span>{children}</span>
      {checked && <CheckIcon size={14} className="ms-auto" />}
    </Dropdown.Item>
  );
}

function DropdownMenuRadioGroup({
  className,
  ...props
}: React.ComponentProps<"div"> & {
  value?: string;
  onValueChange?: (value: string) => void;
}) {
  return <div role="radiogroup" data-slot="dropdown-menu-radio-group" className={className} {...props} />;
}

function DropdownMenuRadioItem({
  className,
  children,
  inset,
  ...props
}: React.ComponentProps<"button"> & { inset?: boolean; value?: string }) {
  return (
    <Dropdown.Item
      as="button"
      type="button"
      role="menuitemradio"
      data-slot="dropdown-menu-radio-item"
      className={cn(
        "d-flex align-items-center gap-2 small",
        inset && "ps-4",
        className
      )}
      {...(props as Record<string, unknown>)}
    >
      {children}
    </Dropdown.Item>
  );
}

function DropdownMenuSeparator({ className }: React.ComponentProps<"hr">) {
  return <Dropdown.Divider data-slot="dropdown-menu-separator" className={cn("my-1", className)} />;
}

function DropdownMenuShortcut({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="dropdown-menu-shortcut"
      className={cn("ms-auto small text-body-secondary", className)}
      {...props}
    />
  );
}

export {
  DropdownMenu,
  DropdownMenuPortal,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
};
