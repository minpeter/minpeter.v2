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

function getCalloutSurfaceClasses(type: BlogCalloutType): string {
  if (type === "info" || type === "tip") {
    return "border-[hsl(204_30%_43%/0.16)] bg-[hsl(204_38%_52%/0.055)] dark:border-[hsl(204_38%_68%/0.18)] dark:bg-[hsl(204_38%_68%/0.07)]";
  }
  if (type === "warn" || type === "warning") {
    return "border-[hsl(39_44%_44%/0.18)] bg-[hsl(42_52%_52%/0.06)] dark:border-[hsl(42_48%_62%/0.18)] dark:bg-[hsl(42_48%_62%/0.07)]";
  }
  return "border-foreground/10 bg-foreground/[0.025]";
}

function getCalloutMarkerClasses(type: BlogCalloutType): string {
  if (type === "info" || type === "tip") {
    return "border-[hsl(204_30%_43%/0.28)] text-[hsl(204_34%_34%)] dark:border-[hsl(204_38%_68%/0.28)] dark:text-[hsl(204_44%_72%)]";
  }
  if (type === "warn" || type === "warning") {
    return "border-[hsl(39_44%_44%/0.28)] text-[hsl(39_36%_34%)] dark:border-[hsl(42_48%_62%/0.28)] dark:text-[hsl(42_48%_68%)]";
  }
  return "border-foreground/16 text-muted-foreground";
}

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
        "blog-callout not-prose text-foreground/76 grid grid-cols-[1.125rem_minmax(0,1fr)] items-start gap-2.5 rounded-lg border px-4 py-3.5",
        getCalloutSurfaceClasses(type),
        className
      )}
      data-callout-type={type}
      role="note"
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn(
          "blog-callout-marker mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] leading-none font-medium before:content-[attr(data-marker)]",
          getCalloutMarkerClasses(type)
        )}
        data-marker={MARKERS[type]}
      />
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
