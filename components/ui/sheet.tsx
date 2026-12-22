"use client";

import * as React from "react";
import Offcanvas from "react-bootstrap/Offcanvas";
import { XIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

type SheetContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

const SheetContext = React.createContext<SheetContextValue>({
  open: false,
  setOpen: () => {},
});

type SheetProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: React.ReactNode;
};

function Sheet({ open, defaultOpen = false, onOpenChange, children }: SheetProps) {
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
    <SheetContext.Provider value={{ open: isOpen, setOpen }}>
      {children}
    </SheetContext.Provider>
  );
}

function SheetTrigger({
  children,
  render,
  onClick,
  ...props
}: React.ComponentProps<"button"> & { render?: React.ReactElement }) {
  const { setOpen } = React.useContext(SheetContext);
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    setOpen(true);
    onClick?.(e);
  };

  if (render && React.isValidElement(render)) {
    const renderProps = render.props as Record<string, unknown>;
    return React.cloneElement(
      render,
      {
        ...props,
        onClick: handleClick,
        "data-slot": "sheet-trigger",
      } as Record<string, unknown>,
      children ?? (renderProps.children as React.ReactNode)
    );
  }

  return (
    <button type="button" data-slot="sheet-trigger" onClick={handleClick} {...props}>
      {children}
    </button>
  );
}

function SheetClose({
  children,
  render,
  onClick,
  ...props
}: React.ComponentProps<"button"> & { render?: React.ReactElement }) {
  const { setOpen } = React.useContext(SheetContext);
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    setOpen(false);
    onClick?.(e);
  };

  if (render && React.isValidElement(render)) {
    const renderProps = render.props as Record<string, unknown>;
    return React.cloneElement(
      render,
      {
        ...props,
        onClick: handleClick,
        "data-slot": "sheet-close",
      } as Record<string, unknown>,
      children ?? (renderProps.children as React.ReactNode)
    );
  }

  return (
    <button type="button" data-slot="sheet-close" onClick={handleClick} {...props}>
      {children}
    </button>
  );
}

function SheetPortal({ children }: { children?: React.ReactNode }) {
  return <>{children}</>;
}

function SheetOverlay({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="sheet-overlay" className={className} {...props} />;
}

const PLACEMENT_MAP = {
  left: "start",
  right: "end",
  top: "top",
  bottom: "bottom",
} as const;

function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  ...props
}: React.ComponentProps<"div"> & {
  side?: "top" | "right" | "bottom" | "left";
  showCloseButton?: boolean;
}) {
  const { open, setOpen } = React.useContext(SheetContext);

  if (!open) {
    return null;
  }

  if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
    return (
      <div
        role="dialog"
        aria-modal="true"
        data-slot="sheet-content"
        className={cn("offcanvas show bg-body", className)}
        {...props}
      >
        {children}
      </div>
    );
  }

  return (
    <Offcanvas
      show={open}
      onHide={() => setOpen(false)}
      placement={PLACEMENT_MAP[side]}
      data-slot="sheet-content"
      className={cn(className)}
      {...(props as React.ComponentProps<typeof Offcanvas>)}
    >
      {showCloseButton && (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Close"
          onClick={() => setOpen(false)}
          className="position-absolute top-0 end-0 m-2 z-3"
        >
          <XIcon size={16} />
        </Button>
      )}
      {children}
    </Offcanvas>
  );
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("d-flex flex-column gap-1 p-3 border-bottom", className)}
      {...props}
    />
  );
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn("mt-auto d-flex flex-column gap-2 p-3 border-top", className)}
      {...props}
    />
  );
}

function SheetTitle({ className, ...props }: React.ComponentProps<"h5">) {
  return (
    <Offcanvas.Title
      as="h5"
      data-slot="sheet-title"
      className={cn("h6 fw-bold mb-0", className)}
      {...props}
    />
  );
}

function SheetDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="sheet-description"
      className={cn("small text-body-secondary mb-0", className)}
      {...props}
    />
  );
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
};
