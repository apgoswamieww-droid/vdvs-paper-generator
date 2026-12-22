"use client";

import * as React from "react";
import Dropdown from "react-bootstrap/Dropdown";
import { ChevronDownIcon, CheckIcon } from "lucide-react";
import { cn } from "cn";

type SelectItemEntry = { value: string; label: string };
type ItemsInput = SelectItemEntry[] | Record<string, string>;

type SelectContextValue = {
  value?: string | null;
  onSelect: (val: string) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  labels: Record<string, string>;
  disabled?: boolean;
};

const SelectContext = React.createContext<SelectContextValue>({
  onSelect: () => {},
  open: false,
  setOpen: () => {},
  labels: {},
});

function extractText(node: React.ReactNode): string {
  let text = "";
  React.Children.forEach(node, (child) => {
    if (typeof child === "string" || typeof child === "number") {
      text += String(child);
    } else if (React.isValidElement(child)) {
      text += extractText((child.props as { children?: React.ReactNode }).children);
    }
  });
  return text;
}

function deriveSelectItemLabels(children: React.ReactNode): Record<string, string> {
  const labels: Record<string, string> = {};
  function walk(node: React.ReactNode): void {
    React.Children.forEach(node, (child) => {
      if (!React.isValidElement(child)) return;
      const props = child.props as { value?: unknown; children?: React.ReactNode };
      if (child.type === SelectItem && typeof props.value === "string" && props.value !== "") {
        const label = extractText(props.children).trim();
        if (label) labels[props.value] = label;
      } else {
        walk(props.children);
      }
    });
  }
  walk(children);
  return labels;
}

function normalizeItems(items?: ItemsInput): Record<string, string> {
  if (!items) return {};
  if (Array.isArray(items)) {
    const map: Record<string, string> = {};
    for (const item of items) {
      map[item.value] = item.label;
    }
    return map;
  }
  return items;
}

type SelectProps<Value = string> = {
  items?: ItemsInput;
  value?: Value | null;
  defaultValue?: Value | null;
  onValueChange?: (value: Value) => void;
  disabled?: boolean;
  name?: string;
  children?: React.ReactNode;
};

function Select<Value extends string = string>({
  items,
  value,
  defaultValue = null,
  onValueChange,
  disabled,
  name,
  children,
}: SelectProps<Value>) {
  const [internal, setInternal] = React.useState<string | null>(defaultValue ?? null);
  const [open, setOpen] = React.useState(false);
  const current = value !== undefined ? value : internal;

  const labels = React.useMemo(
    () => ({ ...deriveSelectItemLabels(children), ...normalizeItems(items) }),
    [children, items]
  );

  const onSelect = React.useCallback(
    (next: string) => {
      if (value === undefined) setInternal(next);
      onValueChange?.(next as Value);
      setOpen(false);
    },
    [value, onValueChange]
  );

  return (
    <SelectContext.Provider
      value={{ value: current, onSelect, open, setOpen, labels, disabled }}
    >
      <Dropdown
        show={open}
        onToggle={(nextOpen) => setOpen(Boolean(nextOpen))}
        className="w-100"
      >
        {name && <input type="hidden" name={name} value={current ?? ""} />}
        {children}
      </Dropdown>
    </SelectContext.Provider>
  );
}

function SelectGroup({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="select-group" className={cn("py-1", className)} {...props} />;
}

function SelectValue({
  className,
  placeholder,
  children,
}: {
  className?: string;
  placeholder?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const { value, labels } = React.useContext(SelectContext);
  const display =
    children ?? (value != null && value !== "" ? (labels[value] ?? value) : placeholder);

  return (
    <span
      data-slot="select-value"
      className={cn(
        "text-truncate flex-grow-1 text-start",
        (value == null || value === "") && "text-body-secondary",
        className
      )}
    >
      {display}
    </span>
  );
}

function SelectTrigger({
  className,
  size = "default",
  children,
  disabled,
  ...props
}: React.ComponentProps<"button"> & { size?: "sm" | "default" }) {
  const ctx = React.useContext(SelectContext);
  const isDisabled = disabled ?? ctx.disabled;

  return (
    <Dropdown.Toggle
      as="button"
      type="button"
      disabled={isDisabled}
      data-slot="select-trigger"
      data-size={size}
      className={cn(
        "form-select d-flex align-items-center justify-content-between gap-2 text-start w-100",
        size === "sm" && "form-select-sm",
        className
      )}
      {...(props as Record<string, unknown>)}
    >
      {children}
      <ChevronDownIcon size={15} className="text-body-secondary flex-shrink-0 ms-1 d-none" />
    </Dropdown.Toggle>
  );
}

function SelectContent({
  className,
  children,
}: React.ComponentProps<"div"> & {
  side?: "top" | "bottom" | "left" | "right";
  sideOffset?: number;
  align?: "start" | "center" | "end";
  alignOffset?: number;
  alignItemWithTrigger?: boolean;
}) {
  return (
    <Dropdown.Menu
      data-slot="select-content"
      className={cn("w-100 shadow-sm overflow-auto", className)}
      style={{ maxHeight: 280 }}
    >
      {children}
    </Dropdown.Menu>
  );
}

function SelectLabel({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <Dropdown.Header
      data-slot="select-label"
      className={cn("small fw-semibold text-body-secondary px-2 py-1", className)}
      {...props}
    />
  );
}

function SelectItem({
  className,
  children,
  value,
  disabled,
}: {
  className?: string;
  children?: React.ReactNode;
  value: string;
  disabled?: boolean;
}) {
  const ctx = React.useContext(SelectContext);
  const isSelected = ctx.value === value;

  return (
    <Dropdown.Item
      as="button"
      type="button"
      role="option"
      aria-selected={isSelected}
      active={isSelected}
      disabled={disabled}
      data-slot="select-item"
      onClick={() => ctx.onSelect(value)}
      className={cn(
        "d-flex align-items-center justify-content-between gap-2 small",
        className
      )}
    >
      <span className="text-truncate">{children}</span>
      {isSelected && <CheckIcon size={14} className="flex-shrink-0" />}
    </Dropdown.Item>
  );
}

function SelectSeparator({ className }: React.ComponentProps<"hr">) {
  return <Dropdown.Divider className={cn("my-1", className)} />;
}

function SelectScrollUpButton() {
  return null;
}

function SelectScrollDownButton() {
  return null;
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
};
