import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/shared/utils/tailwind";

type BlogCalloutType =
  "error" | "idea" | "info" | "success" | "tip" | "warn" | "warning";

interface BlogCalloutProps extends Omit<ComponentProps<"div">, "title"> {
  title?: ReactNode;
  type?: BlogCalloutType;
}

const MARKERS: Record<BlogCalloutType, string> = {
  error: "×",
  idea: "✦",
  info: "i",
  success: "✓",
  tip: "i",
  warn: "!",
  warning: "!",
};

export function BlogCallout({
  children,
  className,
  title,
  type = "info",
  ...props
}: BlogCalloutProps) {
  return (
    <div
      className={cn(
        "blog-callout not-prose border-foreground/10 bg-foreground/[0.025] text-foreground/76 grid grid-cols-[1.125rem_minmax(0,1fr)] items-start gap-2.5 rounded-lg border px-4 py-3.5",
        className
      )}
      data-callout-type={type}
      role="note"
      {...props}
    >
      <span
        aria-hidden="true"
        className="blog-callout-marker border-foreground/16 text-muted-foreground mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] leading-none font-medium"
      >
        {MARKERS[type]}
      </span>
      <div className="blog-callout-content min-w-0">
        {title ? (
          <p className="blog-callout-title text-foreground/82 m-0 text-[13px] leading-[1.55] font-medium tracking-[-0.012em]">
            {title}
          </p>
        ) : null}
        {children ? (
          <div
            className={cn(
              "blog-callout-description text-foreground/68 text-[13.4px] leading-[1.55] [&>:first-child]:mt-0 [&>:last-child]:mb-0",
              title ? "mt-1.5" : undefined
            )}
          >
            {children}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function BlogRelatedLink({
  children,
  className,
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "blog-related-link text-muted-foreground flex items-baseline gap-2",
        className
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="blog-related-link-marker text-muted-foreground shrink-0 font-mono text-[11px]"
      >
        ↗
      </span>
      <div className="blog-related-link-content min-w-0">{children}</div>
    </div>
  );
}
