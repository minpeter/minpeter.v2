import type { ReactNode } from "react";
import { isValidElement } from "react";

const WIDE_CHAR_START = 0x2e_80;
const WIDE_CHAR_WEIGHT = 1.8;

/** Extracts plain visible text from a React node tree for width heuristics. */
export function extractNodeText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractNodeText).join("");
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractNodeText(node.props.children);
  }
  return "";
}

/** Approximates inline width in Latin-character units (CJK/wide glyphs count heavier). */
export function estimateVisualWidth(text: string): number {
  let width = 0;
  for (const char of text) {
    const codePoint = char.codePointAt(0) ?? 0;
    width += codePoint >= WIDE_CHAR_START ? WIDE_CHAR_WEIGHT : 1;
  }
  return width;
}
