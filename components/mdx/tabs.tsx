"use client";

import {
  Tabs as UiTabs,
  TabsList as UiTabsList,
  TabsPanel as UiTabsPanel,
  TabsTab as UiTabsTab,
} from "@ui-sdk/react/tabs";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Children, createContext, isValidElement, use, useMemo } from "react";

import { cn } from "@/shared/utils/tailwind";

function escapeValue(value: string): string {
  return value.toLowerCase().replace(/\s+/gu, "-");
}

const MdxTabsItemsContext = createContext<readonly string[] | undefined>(
  undefined
);
const MdxTabIndexContext = createContext<number | null>(null);

interface MdxTabsProps {
  children?: ReactNode;
  className?: string;
  defaultIndex?: number;
  defaultValue?: string;
  items?: string[];
  label?: string;
}

export function Tabs({
  children,
  className,
  defaultIndex = 0,
  defaultValue,
  items,
  label,
}: MdxTabsProps) {
  const t = useTranslations("mdx");
  const resolvedDefault =
    defaultValue ??
    (items?.[defaultIndex] ? escapeValue(items[defaultIndex]) : undefined);

  const indexedChildren = useMemo(() => {
    let elementIndex = 0;
    return Children.toArray(children).map((child) => {
      if (!isValidElement(child)) {
        return child;
      }
      const currentIndex = elementIndex;
      elementIndex += 1;
      const key = child.key ?? `tab-${currentIndex}`;
      return (
        <MdxTabIndexContext key={key} value={currentIndex}>
          {child}
        </MdxTabIndexContext>
      );
    });
  }, [children]);

  return (
    <UiTabs
      className={cn(
        "bg-fd-secondary my-4 flex flex-col overflow-hidden rounded-xl border",
        className
      )}
      defaultValue={resolvedDefault}
    >
      {items ? (
        <UiTabsList
          aria-label={label ?? t("tabs")}
          className="text-fd-secondary-foreground not-prose flex gap-3.5 overflow-x-auto px-4"
        >
          {label ? (
            <span className="my-auto me-auto text-sm font-medium">{label}</span>
          ) : null}
          {items.map((item) => (
            <UiTabsTab
              className="text-fd-muted-foreground hover:text-fd-accent-foreground data-[selected]:border-fd-primary data-[selected]:text-fd-primary inline-flex items-center gap-2 border-b border-transparent py-2 text-sm font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4"
              key={item}
              value={escapeValue(item)}
            >
              {item}
            </UiTabsTab>
          ))}
        </UiTabsList>
      ) : null}
      <MdxTabsItemsContext value={items}>{indexedChildren}</MdxTabsItemsContext>
    </UiTabs>
  );
}

interface MdxTabProps {
  children?: ReactNode;
  className?: string;
  value?: string;
}

export function Tab({ children, className, value }: MdxTabProps) {
  const items = use(MdxTabsItemsContext);
  const index = use(MdxTabIndexContext);
  const resolved = value ?? (index === null ? undefined : items?.at(index));
  if (!resolved) {
    throw new Error("Tab requires a value prop or parent Tabs items");
  }

  return (
    <UiTabsPanel
      className={cn(
        "bg-fd-background prose-no-margin rounded-xl p-4 text-[0.9375rem] focus-visible:-outline-offset-2 [&>figure:only-child]:-m-4 [&>figure:only-child]:border-none",
        className
      )}
      value={escapeValue(resolved)}
    >
      {children}
    </UiTabsPanel>
  );
}
