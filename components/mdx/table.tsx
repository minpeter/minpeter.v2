import type { ComponentProps, ReactNode } from "react";
import { Children } from "react";

import { estimateVisualWidth, extractNodeText } from "./text-metrics";

// Keep short label/date cells on one line without letting long multi-word columns expand wide tables.
const COMPACT_CELL_MAX_WIDTH = 12;
// Preserve a readable measure for prose cells inside horizontally scrolling tables on narrow viewports.
const PROSE_CELL_MIN_WIDTH = 40;

const DATE_TIME_TOKEN_RE =
  /\b\d{4}[-/]\d{2}[-/]\d{2}(?:\s*[~/]\s*\d{1,2}\b)?|\b\d{1,2}:\d{2}(?:\s*[~-]\s*\d{1,2}:\d{2})?\b/gu;

function wrapDateTimeTokensInText(text: string): ReactNode {
  DATE_TIME_TOKEN_RE.lastIndex = 0;
  let match = DATE_TIME_TOKEN_RE.exec(text);
  if (!match) {
    return text;
  }

  const parts: ReactNode[] = [];
  let cursor = 0;

  while (match) {
    const [token] = match;
    const { index } = match;
    if (index > cursor) {
      parts.push(text.slice(cursor, index));
    }
    parts.push(
      <span className="blog-table-token" key={`${index}-${token}`}>
        {token}
      </span>
    );
    cursor = index + token.length;
    match = DATE_TIME_TOKEN_RE.exec(text);
  }

  if (cursor < text.length) {
    parts.push(text.slice(cursor));
  }

  return parts;
}

function formatTableCellChildren(children: ReactNode): ReactNode {
  return Children.map(children, (child) => {
    if (typeof child === "string") {
      return wrapDateTimeTokensInText(child);
    }
    return child;
  });
}

export interface BlogTableProps extends ComponentProps<"table"> {
  label?: string;
}

export function BlogTable({ label = "Table", ...props }: BlogTableProps) {
  return (
    <section
      aria-label={label}
      className="prose-no-margin relative my-6 overflow-auto"
      data-blog-table=""
      // biome-ignore lint/a11y/noNoninteractiveTabindex: Scrollable table region requires keyboard focus under WCAG 2.1.1.
      tabIndex={0}
    >
      <table {...props} />
    </section>
  );
}

export function BlogTableHeaderCell({
  children,
  ...props
}: ComponentProps<"th">) {
  const text = extractNodeText(children).trim();
  const width = estimateVisualWidth(text);
  const isCompact = width > 0 && width <= COMPACT_CELL_MAX_WIDTH;

  return (
    <th data-table-nowrap={isCompact ? "" : undefined} {...props}>
      {isCompact ? children : formatTableCellChildren(children)}
    </th>
  );
}

export function BlogTableCell({ children, ...props }: ComponentProps<"td">) {
  const text = extractNodeText(children).trim();
  const width = estimateVisualWidth(text);
  const isCompact = width > 0 && width <= COMPACT_CELL_MAX_WIDTH;
  const isProse = width >= PROSE_CELL_MIN_WIDTH;

  return (
    <td
      data-table-nowrap={isCompact ? "" : undefined}
      data-table-prose={isProse ? "" : undefined}
      {...props}
    >
      {isCompact ? children : formatTableCellChildren(children)}
    </td>
  );
}
