"use client";

import * as React from "react";
import Modal from "react-bootstrap/Modal";
import { XIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type DialogContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

const DialogContext = React.createContext<DialogContextValue>({
  open: false,
  setOpen: () => {},
});

type DialogProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: React.ReactNode;
};

function Dialog({ open, defaultOpen = false, onOpenChange, children }: DialogProps) {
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
    <DialogContext.Provider value={{ open: isOpen, setOpen }}>
      {children}
    </DialogContext.Provider>
  );
}

function DialogTrigger({
  children,
  render,
  onClick,
  ...props
}: React.ComponentProps<"button"> & { render?: React.ReactElement }) {
  const { setOpen } = React.useContext(DialogContext);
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
        "data-slot": "dialog-trigger",
      } as Record<string, unknown>,
      children ?? (renderProps.children as React.ReactNode)
    );
  }

  return (
    <button type="button" data-slot="dialog-trigger" onClick={handleClick} {...props}>
      {children}
    </button>
  );
}

function DialogPortal({ children }: { children?: React.ReactNode }) {
  return <>{children}</>;
}

function DialogClose({
  children,
  render,
  onClick,
  ...props
}: React.ComponentProps<"button"> & { render?: React.ReactElement }) {
  const { setOpen } = React.useContext(DialogContext);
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
        "data-slot": "dialog-close",
      } as Record<string, unknown>,
      children ?? (renderProps.children as React.ReactNode)
    );
  }

  return (
    <button type="button" data-slot="dialog-close" onClick={handleClick} {...props}>
      {children}
    </button>
  );
}

function DialogOverlay({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="dialog-overlay" className={className} {...props} />;
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  size,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean;
  size?: "sm" | "lg" | "xl";
}) {
  const { open, setOpen } = React.useContext(DialogContext);
  const inferredSize =
    size ??
    (className?.includes("modal-xl") || className?.includes("max-w-4xl") || className?.includes("max-w-5xl")
      ? "xl"
      : className?.includes("modal-lg") || className?.includes("max-w-2xl") || className?.includes("max-w-3xl")
        ? "lg"
        : undefined);

  return (
    <Modal
      show={open}
      onHide={() => setOpen(false)}
      centered
      size={inferredSize}
      scrollable
      data-slot="dialog-content"
      contentClassName={cn("p-4 position-relative", className?.replace(/\bmodal-(sm|lg|xl)\b/g, ""))}
      {...(props as React.ComponentProps<typeof Modal>)}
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
    </Modal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("d-flex flex-column gap-1 mb-3", className)}
      {...props}
    />
  );
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & { showCloseButton?: boolean }) {
  const { setOpen } = React.useContext(DialogContext);

  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "d-flex flex-column-reverse flex-sm-row justify-content-end gap-2 pt-3 mt-3 border-top",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <Button variant="outline" onClick={() => setOpen(false)}>
          Close
        </Button>
      )}
    </div>
  );
}

function DialogTitle({ className, ...props }: React.ComponentProps<"h5">) {
  return (
    <Modal.Title
      as="h5"
      data-slot="dialog-title"
      className={cn("h6 fw-bold mb-0", className)}
      {...props}
    />
  );
}

function DialogDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="dialog-description"
      className={cn("small text-body-secondary mb-0", className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
