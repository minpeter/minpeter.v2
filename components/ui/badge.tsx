import type { PartProps } from "@ui-sdk/react/primitive";
import { renderElement } from "@ui-sdk/react/primitive";
import type { VariantProps } from "class-variance-authority";
import { cva } from "class-variance-authority";

import { cn } from "@/shared/utils/tailwind";

const badgeVariants = cva(
  "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-[color,box-shadow] [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    defaultVariants: {
      variant: "default",
    },
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground [a&]:hover:bg-primary/90 border-transparent",
        destructive:
          "bg-destructive [a&]:hover:bg-destructive/90 border-transparent text-white",
        outline:
          "text-foreground [a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
        secondary:
          "bg-secondary text-secondary-foreground [a&]:hover:bg-secondary/90 border-transparent",
      },
    },
  }
);

function Badge({
  className,
  render,
  variant,
  ...props
}: PartProps<"span"> & VariantProps<typeof badgeVariants>) {
  return renderElement(
    "span",
    {
      ...props,
      className: cn(badgeVariants({ variant }), className),
      "data-slot": "badge",
    },
    render
  );
}

export { Badge };
