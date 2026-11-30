"use client";

import { Input as UiInput } from "@ui-sdk/react/input";
import type * as React from "react";

import { cn } from "@/shared/utils/tailwind";

function Input({
  className,
  type,
  ...props
}: React.ComponentProps<typeof UiInput>) {
  return (
    <UiInput
      className={cn(
        "border-input selection:bg-primary selection:text-primary-foreground file:text-foreground placeholder:text-muted-foreground dark:bg-input/20 dark:disabled:border-input/70 dark:disabled:bg-input/10 dark:disabled:text-muted-foreground/85 dark:disabled:placeholder:text-muted-foreground/60 flex h-9 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:disabled:opacity-100",
        "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]",
        "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
        className
      )}
      data-slot="input"
      type={type}
      {...props}
    />
  );
}

export { Input };
