"use client";

import { Button } from "@ui-sdk/react/button";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import { Check, Clipboard } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ComponentProps, ReactNode, RefObject } from "react";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { copyToClipboard } from "@/components/code-block-copy";
import { cn } from "@/shared/utils/tailwind";

const TabsContext = createContext<{
  nested: boolean;
} | null>(null);

const TAB_GROUP_EVENT = "mdx-code-tabs-change";

function readStoredTab(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStoredTab(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or privacy-mode failures.
  }
}

export function Pre({ className, children, ...props }: ComponentProps<"pre">) {
  return (
    <pre
      className={cn(
        "w-max min-w-full *:flex *:flex-col [&:not(:has(.line))]:pr-[var(--padding-right,1rem)] [&:not(:has(.line))]:pl-[var(--padding-left,1rem)]",
        className
      )}
      {...props}
    >
      {children}
    </pre>
  );
}

function CopyButton({
  className,
  containerRef,
}: {
  className?: string;
  containerRef: RefObject<HTMLElement | null>;
}) {
  const t = useTranslations("mdx");
  const [checked, setChecked] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );

  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  const handleCopy = useCallback(async () => {
    const pre = containerRef.current?.getElementsByTagName("pre").item(0);
    if (!pre) {
      return;
    }
    const clone = pre.cloneNode(true) as HTMLElement;
    for (const node of clone.querySelectorAll(".nd-copy-ignore")) {
      node.replaceWith("\n");
    }
    try {
      await copyToClipboard(clone.textContent ?? "");
      setChecked(true);
      clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => setChecked(false), 1500);
    } catch {
      // Ignore clipboard denial in restricted browsing contexts.
    }
  }, [containerRef]);

  return (
    <Button
      aria-live="polite"
      className={cn(
        "hover:text-fd-accent-foreground focus-visible:ring-fd-ring data-[checked]:text-fd-accent-foreground inline-flex items-center justify-center rounded-md p-1 text-sm font-medium transition-colors duration-100 focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4",
        className
      )}
      data-checked={checked || undefined}
      onClick={handleCopy}
      pendingAnnouncement=""
    >
      {checked ? (
        <Check aria-hidden="true" />
      ) : (
        <Clipboard aria-hidden="true" />
      )}
      <span className="sr-only">
        {checked ? t("copiedCode") : t("copyCode")}
      </span>
    </Button>
  );
}

interface CodeBlockProps extends ComponentProps<"figure"> {
  allowCopy?: boolean | "true" | "false";
  "data-line-numbers"?: string | boolean;
  "data-line-numbers-start"?: string | number;
  icon?: ReactNode;
  keepBackground?: boolean;
  title?: string;
  viewportProps?: ComponentProps<"section">;
}

export function CodeBlock({
  allowCopy: rawAllowCopy = true,
  children,
  className,
  icon,
  keepBackground = false,
  title,
  viewportProps = {},
  ...props
}: CodeBlockProps) {
  const t = useTranslations("mdx");
  const inTab = use(TabsContext) !== null;
  const areaRef = useRef<HTMLElement | null>(null);
  const allowCopy = rawAllowCopy !== false && rawAllowCopy !== "false";

  const lineNumbersStart = props["data-line-numbers"]
    ? `line ${Number(props["data-line-numbers-start"] ?? 1) - 1}`
    : undefined;

  let headerContent: ReactNode = null;
  if (title) {
    headerContent = (
      <div className="text-fd-muted-foreground flex h-9.5 items-center gap-2 border-b px-4">
        {typeof icon === "string" ? (
          <div
            className="[&_svg]:size-3.5"
            // biome-ignore lint/security/noDangerouslySetInnerHtml: Trusted build-time SVG icon markup from MDX codeblock metadata.
            dangerouslySetInnerHTML={{ __html: icon }}
          />
        ) : (
          icon
        )}
        <figcaption className="flex-1 truncate">{title}</figcaption>
        {allowCopy ? (
          <div className="-me-2 empty:hidden">
            <CopyButton containerRef={areaRef} />
          </div>
        ) : null}
      </div>
    );
  } else if (allowCopy) {
    headerContent = (
      <div className="text-fd-muted-foreground absolute top-3 right-2 z-2 rounded-lg backdrop-blur-lg empty:hidden">
        <CopyButton containerRef={areaRef} />
      </div>
    );
  }

  return (
    <figure
      className={cn(
        inTab
          ? "bg-fd-secondary -mx-px -mb-px last:rounded-b-xl"
          : "bg-fd-card my-4 rounded-xl",
        keepBackground && "bg-(--shiki-light-bg) dark:bg-(--shiki-dark-bg)",
        "shiki not-prose relative overflow-hidden border text-sm",
        className
      )}
      dir="ltr"
      tabIndex={-1}
      {...props}
    >
      {headerContent}
      <section
        {...viewportProps}
        aria-label={title ?? t("codeBlock")}
        className={cn(
          "fd-scroll-container focus-visible:ring-fd-ring max-h-[600px] overflow-auto py-3.5 text-[0.8125rem] focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
          viewportProps.className
        )}
        ref={areaRef}
        style={
          {
            "--padding-right": title ? undefined : "calc(var(--spacing) * 8)",
            counterSet: lineNumbersStart,
            ...viewportProps.style,
          } as ComponentProps<"section">["style"]
        }
        // biome-ignore lint/a11y/noNoninteractiveTabindex: Scrollable code region requires keyboard focus under WCAG 2.1.1.
        tabIndex={0}
      >
        {children}
      </section>
    </figure>
  );
}

interface CodeBlockTabsProps {
  children?: ReactNode;
  className?: string;
  defaultValue?: string;
  groupId?: string;
  persist?: boolean;
}

export function CodeBlockTabs({
  children,
  className,
  defaultValue,
  groupId,
  persist = false,
}: CodeBlockTabsProps) {
  const nested = use(TabsContext) !== null;
  const storageKey = groupId ? `mdx-tabs:${groupId}` : null;
  const [value, setValue] = useState<string | undefined>(defaultValue);

  useEffect(() => {
    if (!(persist && storageKey)) {
      return;
    }
    const stored = readStoredTab(storageKey);
    if (stored) {
      setValue(stored);
    }
    const onSync = (event: Event) => {
      const { detail } = event as CustomEvent<{ key: string; value: string }>;
      if (detail?.key === storageKey) {
        setValue(detail.value);
      }
    };
    window.addEventListener(TAB_GROUP_EVENT, onSync);
    return () => window.removeEventListener(TAB_GROUP_EVENT, onSync);
  }, [persist, storageKey]);

  const handleValueChange = useCallback(
    (next: string | null) => {
      if (!next) {
        return;
      }
      setValue(next);
      if (persist && storageKey) {
        writeStoredTab(storageKey, next);
        window.dispatchEvent(
          new CustomEvent(TAB_GROUP_EVENT, {
            detail: { key: storageKey, value: next },
          })
        );
      }
    },
    [persist, storageKey]
  );

  const contextValue = useMemo(() => ({ nested }), [nested]);

  return (
    <Tabs
      className={cn(
        "bg-fd-card rounded-xl border",
        !nested && "my-4",
        className
      )}
      onValueChange={handleValueChange}
      value={value}
    >
      <TabsContext value={contextValue}>{children}</TabsContext>
    </Tabs>
  );
}

export function CodeBlockTabsList({
  children,
  className,
  ...props
}: ComponentProps<typeof TabsList>) {
  const t = useTranslations("mdx");
  return (
    <TabsList
      aria-label={t("codeTabs")}
      className={cn(
        "text-fd-muted-foreground flex flex-row overflow-x-auto px-2",
        className
      )}
      {...props}
    >
      {children}
    </TabsList>
  );
}

export function CodeBlockTabsTrigger({
  children,
  className,
  value,
  ...props
}: Omit<ComponentProps<typeof TabsTab>, "children"> & {
  children?: ReactNode;
}) {
  return (
    <TabsTab
      className={cn(
        "group hover:text-fd-accent-foreground data-[selected]:text-fd-primary relative inline-flex items-center gap-2 px-2 py-1.5 text-sm font-medium text-nowrap transition-colors [&_svg]:size-3.5",
        className
      )}
      value={value}
      {...props}
    >
      <div className="group-data-[selected]:bg-fd-primary absolute inset-x-2 bottom-0 h-px" />
      {children}
    </TabsTab>
  );
}

export function CodeBlockTab({
  children,
  value,
  ...props
}: ComponentProps<typeof TabsPanel>) {
  return (
    <TabsPanel value={value} {...props}>
      {children}
    </TabsPanel>
  );
}
