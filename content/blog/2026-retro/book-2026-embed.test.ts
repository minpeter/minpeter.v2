import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { BOOK_2026_SPREADS } from "@/shared/book-2026";

const VIEWER_HTML_PATH = resolve(
  process.cwd(),
  "public/assets/book-2026/viewer.html"
);
const EMBED_CSS_PATH = resolve(
  process.cwd(),
  "content/blog/2026-retro/book-2026-embed.css"
);
const PUBLIC_DIR = resolve(process.cwd(), "public");

const DBLCLICK_RE = /dblclick/iu;
const HIT_LAYER_TOUCH_ACTION_RE =
  /\.hit-layer\s*\{[^}]*touch-action:\s*none;/su;
const EMBED_TOUCH_ACTION_RE =
  /\.book2026-embed\s*\{[^}]*touch-action:\s*manipulation;/su;
const EMBED_FRAME_TOUCH_ACTION_RE =
  /\.book2026-embed-frame\s*\{[^}]*touch-action:\s*manipulation;/su;
const PROTRUDE_ITEM_HIDDEN_RE =
  /\.protrude-item\s*\{[^}]*visibility:\s*hidden;/su;
const INIT_PROTRUDING_TABS_RE =
  /function initProtrudingTabs\(\)\s*\{[\s\S]*?\n {2}\}/u;
const WARMUP_HIDDEN_RE =
  /eng\.canvas\.style\.visibility\s*=\s*'hidden';[\s\S]*?eng\.warmup\(\);[\s\S]*?eng\.renderTurn\([\s\S]*?finally\s*\{[\s\S]*?eng\.clear\(\);[\s\S]*?eng\.canvas\.style\.visibility\s*=\s*'';/u;
const MONOGRAPH_SPREADS_RE =
  /const MONOGRAPH_SPREADS = (?<json>\[[\s\S]*?\n {2}\]);/u;
const SPREAD_LINKS_RE = /const SPREAD_LINKS = (?<json>\{[^\n]+\});/u;
const SPREAD_INSPECT_RE = /const SPREAD_INSPECT = (?<json>\[[^\n]+\]);/u;
const SPREAD_THUMBS_RE = /const SPREAD_THUMBS = (?<json>\[[^\n]+\]);/u;
const PROTRUDING_ITEMS_RE =
  /const PROTRUDING_ITEMS = (?<json>\[[\s\S]*?\n {2}\]);/u;
const SHEET_ID_RE = /\{\s*id:\s*'sheet-\d+'/gu;
const QUERY_STRIP_RE = /\?.*$/u;
const TRAILING_COMMA_RE = /,(?<close>\s*[\]}])/gu;

function stripQuery(assetPath: string): string {
  return assetPath.replace(QUERY_STRIP_RE, "");
}

function parseJsonArrayLiteral<T>(source: string, pattern: RegExp): T[] {
  const raw = source.match(pattern)?.groups?.json ?? "[]";
  return JSON.parse(raw.replace(TRAILING_COMMA_RE, "$<close>")) as T[];
}

describe("Book2026Embed viewer interactions", () => {
  const viewerHtml = readFileSync(VIEWER_HTML_PATH, "utf8");
  const embedCss = readFileSync(EMBED_CSS_PATH, "utf8");

  it("does not bind double-click zoom on the book viewer", () => {
    expect(viewerHtml).not.toMatch(DBLCLICK_RE);
  });

  it("suppresses mobile double-tap zoom on the hit layer and embed wrapper", () => {
    expect(viewerHtml).toMatch(HIT_LAYER_TOUCH_ACTION_RE);
    expect(embedCss).toMatch(EMBED_TOUCH_ACTION_RE);
    expect(embedCss).toMatch(EMBED_FRAME_TOUCH_ACTION_RE);
  });

  it("keeps protruding tabs hidden until positioned and updates them in place during boot", () => {
    expect(viewerHtml).toMatch(PROTRUDE_ITEM_HIDDEN_RE);
    const initBlock = viewerHtml.match(INIT_PROTRUDING_TABS_RE)?.[0] ?? "";
    expect(initBlock).not.toContain("hostBack.innerHTML = ''");
    expect(initBlock).toContain("el.style.visibility = 'hidden'");
    expect(initBlock).toContain("lastTabsKey = ''");
    expect(viewerHtml).toContain(
      "if (!force && tabsKey === lastTabsKey) return;"
    );
  });

  it("hides and clears the WebGL canvas around boot shader warmup", () => {
    expect(viewerHtml).toMatch(WARMUP_HIDDEN_RE);
  });

  it("keeps viewer spreads, sheets, links, overhangs, and disk assets aligned with BOOK_2026_SPREADS", () => {
    const spreads = parseJsonArrayLiteral<{ id: string; num: string }>(
      viewerHtml,
      MONOGRAPH_SPREADS_RE
    );
    const inspect = parseJsonArrayLiteral<string>(
      viewerHtml,
      SPREAD_INSPECT_RE
    );
    const thumbs = parseJsonArrayLiteral<string>(viewerHtml, SPREAD_THUMBS_RE);
    const links = JSON.parse(
      viewerHtml.match(SPREAD_LINKS_RE)?.groups?.json ?? "{}"
    ) as Record<string, unknown>;
    const overhangs = parseJsonArrayLiteral<{ sheetIndex: number }>(
      viewerHtml,
      PROTRUDING_ITEMS_RE
    );
    const sheetCount = viewerHtml.match(SHEET_ID_RE)?.length ?? 0;

    expect(spreads.length).toBe(BOOK_2026_SPREADS.length);
    expect(inspect.length).toBe(BOOK_2026_SPREADS.length);
    expect(thumbs.length).toBe(BOOK_2026_SPREADS.length);
    expect(Object.keys(links).length).toBe(BOOK_2026_SPREADS.length);
    expect(sheetCount).toBe(BOOK_2026_SPREADS.length - 1);

    for (const [idx, item] of BOOK_2026_SPREADS.entries()) {
      expect(item.index).toBe(idx);
      expect(spreads[idx]?.id).toBe(item.id);
      expect(spreads[idx]?.num).toBe(item.num);
      expect(
        existsSync(resolve(PUBLIC_DIR, stripQuery(item.image).slice(1)))
      ).toBe(true);
      expect(
        existsSync(resolve(PUBLIC_DIR, stripQuery(item.thumb).slice(1)))
      ).toBe(true);
    }

    for (const overhang of overhangs) {
      expect(overhang.sheetIndex).toBeGreaterThanOrEqual(0);
      expect(overhang.sheetIndex).toBeLessThan(sheetCount);
    }
  });
});
