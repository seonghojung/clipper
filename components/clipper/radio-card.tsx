import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * One option of a native radio group, drawn as a card: the radio is visually hidden and the label is
 * what you see and click. Arrow keys and the single Tab stop come from the browser, so no Radix ships.
 */
export function RadioCard({
  name,
  value,
  checked,
  disabled,
  onSelect,
  className,
  children,
}: {
  name: string;
  value: string;
  checked: boolean;
  disabled?: boolean;
  onSelect: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cn("relative rounded-md has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand has-[:focus-visible]:ring-offset-2", disabled ? "cursor-default" : "cursor-pointer", className)}>
      <input type="radio" name={name} value={value} checked={checked} disabled={disabled} onChange={onSelect} className="sr-only" />
      {children}
    </label>
  );
}
