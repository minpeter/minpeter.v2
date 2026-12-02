"use client";

import { Button } from "@ui-sdk/react/button";
import { CopyCheckIcon, LinkIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { useCallback, useEffect, useRef, useState } from "react";

import { copyToClipboard } from "@/components/code-block-copy";
import { cn } from "@/shared/utils/tailwind";

type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

type HeadingProps<T extends HeadingTag> = Omit<ComponentProps<T>, "as"> & {
  as?: T;
};

export function Heading<T extends HeadingTag = "h1">({
  as,
  children,
  className,
  id,
  ...props
}: HeadingProps<T>) {
  const As = (as ?? "h1") as HeadingTag;
  const t = useTranslations("mdx");
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );

  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  const handleCopy = useCallback(async () => {
    if (!id) {
      return;
    }
    try {
      const url = new URL(window.location.href);
      url.hash = id;
      await copyToClipboard(url.href);
      setCopied(true);
      clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard denial in restricted browsing contexts.
    }
  }, [id]);

  if (!id) {
    return (
      <As className={className} {...props}>
        {children}
      </As>
    );
  }

  return (
    <As
      className={cn(
        "group/heading flex scroll-m-28 flex-row items-center gap-1",
        className
      )}
      id={id}
      {...props}
    >
      <a data-card="" href={`#${id}`}>
        {children}
      </a>
      <Button
        aria-live="polite"
        className="not-prose text-fd-muted-foreground hover:bg-fd-accent hover:text-fd-accent-foreground focus-visible:ring-fd-ring inline-flex shrink-0 items-center justify-center rounded-md p-1 text-sm font-medium opacity-0 transition-[color,background-color,opacity] duration-100 group-hover/heading:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4"
        onClick={handleCopy}
        pendingAnnouncement=""
      >
        {copied ? (
          <CopyCheckIcon aria-hidden="true" />
        ) : (
          <LinkIcon aria-hidden="true" />
        )}
        <span className="sr-only">
          {copied ? t("copiedAnchorLink") : t("copyAnchorLink")}
        </span>
      </Button>
    </As>
  );
}
