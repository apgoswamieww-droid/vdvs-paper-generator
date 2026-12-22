"use client";

import * as React from "react";
import BsAccordion from "react-bootstrap/Accordion";
import { useAccordionButton } from "react-bootstrap/AccordionButton";
import AccordionContext from "react-bootstrap/AccordionContext";
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import { cn } from "cn";

const AccordionItemContext = React.createContext<string>("0");

type AccordionProps = React.ComponentProps<"div"> & {
  defaultValue?: string | string[];
  value?: string | string[];
  onValueChange?: (value: string[]) => void;
  multiple?: boolean;
};

function Accordion({
  className,
  defaultValue,
  value,
  multiple,
  ...props
}: AccordionProps) {
  const activeKey = Array.isArray(value) ? value[0] : value;
  const defaultActiveKey = Array.isArray(defaultValue) ? defaultValue[0] : defaultValue;

  return (
    <BsAccordion
      flush
      alwaysOpen={multiple}
      activeKey={activeKey}
      defaultActiveKey={defaultActiveKey}
      data-slot="accordion"
      className={cn("w-100", className)}
      {...(props as React.ComponentProps<typeof BsAccordion>)}
    />
  );
}

function AccordionItem({
  className,
  value,
  ...props
}: React.ComponentProps<"div"> & { value?: string }) {
  const fallbackId = React.useId();
  const eventKey = value ?? fallbackId;

  return (
    <AccordionItemContext.Provider value={eventKey}>
      <BsAccordion.Item
        eventKey={eventKey}
        data-slot="accordion-item"
        className={cn("border-bottom", className)}
        {...props}
      />
    </AccordionItemContext.Provider>
  );
}

function AccordionTrigger({
  className,
  children,
  onClick,
  ...props
}: React.ComponentProps<"button">) {
  const eventKey = React.useContext(AccordionItemContext);
  const { activeEventKey } = React.useContext(AccordionContext);
  const isExpanded = Array.isArray(activeEventKey)
    ? activeEventKey.includes(eventKey)
    : activeEventKey === eventKey;

  const decoratedOnClick = useAccordionButton(eventKey, (e) => {
    onClick?.(e as unknown as React.MouseEvent<HTMLButtonElement>);
  });

  return (
    <h2 className="accordion-header m-0">
      <button
        type="button"
        aria-expanded={isExpanded}
        data-slot="accordion-trigger"
        onClick={decoratedOnClick}
        className={cn(
          "accordion-button bg-transparent shadow-none py-2 px-0 fw-medium small d-flex align-items-center justify-content-between w-100",
          !isExpanded && "collapsed",
          className
        )}
        {...props}
      >
        <span>{children}</span>
        {isExpanded ? (
          <ChevronUpIcon size={16} className="ms-auto flex-shrink-0 text-body-secondary" />
        ) : (
          <ChevronDownIcon size={16} className="ms-auto flex-shrink-0 text-body-secondary" />
        )}
      </button>
    </h2>
  );
}

function AccordionContent({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <BsAccordion.Body
      data-slot="accordion-content"
      className={cn("pt-0 pb-3 px-0 small", className)}
      {...props}
    >
      {children}
    </BsAccordion.Body>
  );
}

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent };
