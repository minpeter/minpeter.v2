import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const VIEWER_HTML_PATH = resolve(
  process.cwd(),
  "public/assets/book-2026/viewer.html"
);
const EMBED_CSS_PATH = resolve(
  process.cwd(),
  "content/blog/2026-retro/book-2026-embed.css"
);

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

describe("Book2026Embed viewer interactions", () => {
  const viewerHtml = readFileSync(VIEWER_HTML_PATH, "utf8");
  const embedCss = readFileSync(EMBED_CSS_PATH, "utf8");

  it("does not bind double-click zoom on the book viewer", () => {
    expect(viewerHtml).not.toMatch(DBLCLICK_RE);
  });

  it("preserves single-click, drag, and keyboard page navigation", () => {
    expect(viewerHtml).toContain("elHit.addEventListener('pointerdown'");
    expect(viewerHtml).toContain("elHit.addEventListener('pointerup'");
    expect(viewerHtml).toContain("window.addEventListener('keydown'");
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
});
