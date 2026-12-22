"use client";

import * as React from "react";
import { cn } from "cn";

type RadioGroupContextValue = {
  value?: string;
  name: string;
  onValueChange?: (value: string) => void;
};

const RadioGroupContext = React.createContext<RadioGroupContextValue>({
  name: "radio-group",
});

type RadioGroupProps = React.ComponentProps<"div"> & {
  value?: string;
  defaultValue?: string;
  name?: string;
  onValueChange?: (value: string) => void;
};

function RadioGroup({
  className,
  value,
  defaultValue,
  name,
  onValueChange,
  ...props
}: RadioGroupProps) {
  const generatedName = React.useId();
  const [internalValue, setInternalValue] = React.useState(defaultValue);
  const currentValue = value !== undefined ? value : internalValue;

  const handleChange = React.useCallback(
    (next: string) => {
      if (value === undefined) setInternalValue(next);
      onValueChange?.(next);
    },
    [value, onValueChange]
  );

  return (
    <RadioGroupContext.Provider
      value={{
        value: currentValue,
        name: name ?? generatedName,
        onValueChange: handleChange,
      }}
    >
      <div
        role="radiogroup"
        data-slot="radio-group"
        className={cn("d-grid gap-2 w-100", className)}
        {...props}
      />
    </RadioGroupContext.Provider>
  );
}

type RadioGroupItemProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & {
  value: string;
};

function RadioGroupItem({ className, value, ...props }: RadioGroupItemProps) {
  const ctx = React.useContext(RadioGroupContext);
  const isChecked = ctx.value !== undefined ? ctx.value === value : undefined;

  return (
    <input
      type="radio"
      name={ctx.name}
      value={value}
      checked={isChecked}
      onChange={() => ctx.onValueChange?.(value)}
      data-slot="radio-group-item"
      className={cn("form-check-input mt-0 cursor-pointer", className)}
      {...props}
    />
  );
}

export { RadioGroup, RadioGroupItem };
