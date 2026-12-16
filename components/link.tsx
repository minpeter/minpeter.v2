import { ArrowTopLeftIcon } from "@radix-ui/react-icons";
import type { ComponentProps } from "react";

import { Link } from "@/shared/i18n/navigation";

export function Backlink({
  text,
  href,
  ariaLabel,
  prefetch,
}: {
  text: string;
  /** Locale-agnostic pathname; the locale prefix is applied by next-intl. */
  href: string;
  ariaLabel?: string;
  /** Forwarded to next-intl Link (Next.js Partial Prefetching). */
  prefetch?: ComponentProps<typeof Link>["prefetch"];
}) {
  const resolvedAriaLabel =
    text.trim().length === 0 ? (ariaLabel ?? "Back") : undefined;

  return (
    <Link
      aria-label={resolvedAriaLabel}
      className="tap-target text-muted-foreground hover:bg-secondary focus-visible:ring-ring inline-block w-fit rounded-md px-0.5 text-sm underline focus-visible:ring-2 focus-visible:outline-none"
      href={href}
      prefetch={prefetch}
    >
      <ArrowTopLeftIcon
        aria-hidden="true"
        className="mr-0.5 mb-1 inline h-3 w-3"
      />
      {text}
    </Link>
  );
}
