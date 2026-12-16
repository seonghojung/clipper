import * as React from "react";

import { cn } from "@/lib/utils";

import { controlClassName } from "./control";

/**
 * A plain `<select>` styled like `Input`, including its keyboard focus ring. Use it instead of
 * Radix `Select` when the native picker is fine (it ships no JavaScript).
 */
const NativeSelect = React.forwardRef<HTMLSelectElement, React.ComponentProps<"select">>(
  ({ className, ...props }, ref) => {
    return (
      <select
        className={cn(controlClassName, className)}
        ref={ref}
        {...props}
      />
    );
  },
);
NativeSelect.displayName = "NativeSelect";

export { NativeSelect };
