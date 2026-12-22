"use client";

import * as React from "react";
import OverlayTrigger from "react-bootstrap/OverlayTrigger";
import BsTooltip from "react-bootstrap/Tooltip";

type TooltipContextValue = {
  content: React.ReactNode;
  setContent: (node: React.ReactNode) => void;
  placement: "top" | "bottom" | "left" | "right";
  setPlacement: (p: "top" | "bottom" | "left" | "right") => void;
};

const TooltipContext = React.createContext<TooltipContextValue>({
  content: null,
  setContent: () => {},
  placement: "top",
  setPlacement: () => {},
});

function TooltipProvider({ children }: { children: React.ReactNode; delay?: number }) {
  return <>{children}</>;
}

function Tooltip({ children }: { children: React.ReactNode }) {
  const [content, setContent] = React.useState<React.ReactNode>(null);
  const [placement, setPlacement] = React.useState<"top" | "bottom" | "left" | "right">("top");

  return (
    <TooltipContext.Provider value={{ content, setContent, placement, setPlacement }}>
      {children}
    </TooltipContext.Provider>
  );
}

function TooltipTrigger({
  children,
  render,
  ...props
}: React.ComponentProps<"span"> & { render?: React.ReactElement }) {
  const { content, placement } = React.useContext(TooltipContext);
  const id = React.useId();

  const triggerEl =
    render && React.isValidElement(render) ? (
      React.cloneElement(
        render,
        props as Record<string, unknown>,
        children ?? ((render.props as Record<string, unknown>).children as React.ReactNode)
      )
    ) : React.isValidElement(children) ? (
      children
    ) : (
      <span data-slot="tooltip-trigger" {...props}>
        {children}
      </span>
    );

  if (!content) return triggerEl;

  return (
    <OverlayTrigger
      placement={placement}
      overlay={<BsTooltip id={id}>{content}</BsTooltip>}
    >
      {triggerEl}
    </OverlayTrigger>
  );
}

function TooltipContent({
  children,
  side = "top",
}: React.ComponentProps<"div"> & {
  side?: "top" | "bottom" | "left" | "right";
  sideOffset?: number;
  align?: "start" | "center" | "end";
  alignOffset?: number;
}) {
  const { setContent, setPlacement } = React.useContext(TooltipContext);

  React.useEffect(() => {
    setContent(children);
    setPlacement(side);
  }, [children, side, setContent, setPlacement]);

  return null;
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };
