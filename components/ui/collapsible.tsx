"use client";

import * as React from "react";
import Collapse from "react-bootstrap/Collapse";

type CollapsibleContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

const CollapsibleContext = React.createContext<CollapsibleContextValue>({
  open: false,
  setOpen: () => {},
});

type CollapsibleProps = React.ComponentProps<"div"> & {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
};

function Collapsible({
  open,
  defaultOpen = false,
  onOpenChange,
  children,
  ...props
}: CollapsibleProps) {
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen);
  const isOpen = open !== undefined ? open : internalOpen;

  const setOpen = React.useCallback(
    (next: boolean) => {
      if (open === undefined) setInternalOpen(next);
      onOpenChange?.(next);
    },
    [open, onOpenChange]
  );

  return (
    <CollapsibleContext.Provider value={{ open: isOpen, setOpen }}>
      <div data-slot="collapsible" data-state={isOpen ? "open" : "closed"} {...props}>
        {children}
      </div>
    </CollapsibleContext.Provider>
  );
}

function CollapsibleTrigger({
  onClick,
  render,
  children,
  ...props
}: React.ComponentProps<"button"> & { render?: React.ReactElement }) {
  const { open, setOpen } = React.useContext(CollapsibleContext);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    setOpen(!open);
    onClick?.(e);
  };

  if (render && React.isValidElement(render)) {
    const renderProps = render.props as Record<string, unknown>;
    return React.cloneElement(
      render,
      {
        ...props,
        onClick: handleClick,
        "aria-expanded": open,
        "data-slot": "collapsible-trigger",
      } as Record<string, unknown>,
      children ?? (renderProps.children as React.ReactNode)
    );
  }

  return (
    <button
      type="button"
      aria-expanded={open}
      data-slot="collapsible-trigger"
      onClick={handleClick}
      {...props}
    >
      {children}
    </button>
  );
}

function CollapsibleContent({
  children,
  className,
}: React.ComponentProps<"div">) {
  const { open } = React.useContext(CollapsibleContext);
  return (
    <Collapse in={open}>
      <div data-slot="collapsible-content" className={className}>
        {children}
      </div>
    </Collapse>
  );
}

export { Collapsible, CollapsibleTrigger, CollapsibleContent };
