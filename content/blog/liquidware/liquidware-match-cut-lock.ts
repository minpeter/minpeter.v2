import type { Medium } from "./liquidware-match-cut-captures";
import { clamp } from "./liquidware-match-cut-timing";

/* The optical lock: the same spot of the word, at the same optical size, on the
   centre of the stage, whatever typeface the page around it is set in. */

/** Paused type never gets smaller than the first scale, nor sillier than the second. */
const REST_SCALE: Readonly<Record<Medium, readonly [number, number]>> = {
  blog: [0.9, 1.2],
  json: [0.9, 1.1],
  medium: [0.62, 0.85],
  phone: [0.8, 1.25],
  print: [0.8, 0.98],
  publish: [0.68, 1.15],
  search: [0.9, 1.45],
  web: [0.8, 1.3],
};
const REST_MARGIN_PX = 18;
const WIDEST_SCALE = 0.72;

/** Readers of English land two fifths into a word, not on its middle. */
const FIXATION = 0.4;

/**
 * Size is judged by the x-height first and by the width second. Matching the
 * width alone makes a narrow serif jump up and a monospace duck between cuts.
 */
const EX_WEIGHT = 0.7;
/** x-height of the interface sans over the width of ten of its letters. */
const EX_PER_WIDTH = 0.111;

/** The marker reaches this far past the capitals and the baseline, in x-heights. */
const FELT_ABOVE = 0.25;
const FELT_BELOW = 0.5;
/** Share of the drawing's height that a stroke fills; the rest is its wobble. */
const FELT_FILL = 0.82;

/** Glyphs are measured at this size: small ones come back in whole pixels. */
const PEN_PX = 1000;

interface Face {
  /** Where the baseline runs through the line, as a share of its height. */
  readonly baseline: number;
  /** Height of the capitals, in em. */
  readonly cap: number;
  /** Where the ink of the word ends and starts, as shares of its width. */
  readonly end: number;
  /** Height of the lowercase, in em. */
  readonly ex: number;
  readonly start: number;
}

/** An ordinary sans, for browsers that will not hand out a canvas. */
const ORDINARY: Face = {
  baseline: 0.78,
  cap: 0.71,
  end: 1,
  ex: 0.53,
  start: 0,
};

let pen: CanvasRenderingContext2D | null | undefined;

function measureFace(keyword: HTMLElement): Face {
  pen ??= document.createElement("canvas").getContext("2d");
  if (!pen) {
    return ORDINARY;
  }
  const { fontFamily, fontSize, fontStyle, fontWeight } =
    getComputedStyle(keyword);
  const text = keyword.dataset.keyword ?? "";
  // The height of a line is rounded, so it is asked for at the size on the page.
  pen.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
  const line = pen.measureText(text);
  const height = line.fontBoundingBoxAscent + line.fontBoundingBoxDescent;
  pen.font = `${fontStyle} ${fontWeight} ${PEN_PX}px ${fontFamily}`;
  const word = pen.measureText(text);
  return {
    baseline: line.fontBoundingBoxAscent / height || ORDINARY.baseline,
    cap: pen.measureText("H").actualBoundingBoxAscent / PEN_PX,
    end: word.actualBoundingBoxRight / word.width,
    ex: pen.measureText("x").actualBoundingBoxAscent / PEN_PX,
    start: -word.actualBoundingBoxLeft / word.width,
  };
}

interface Box {
  readonly height: number;
  readonly left: number;
  readonly top: number;
  readonly width: number;
}

/**
 * Rects are in screen space. The centre of a rotated box is the centre of its
 * bounding rect, so undoing the current matrix on the distance between two
 * centres gives fractional layout coordinates, even in the middle of a move.
 */
function locatorOf(sheet: HTMLElement, stage: HTMLElement) {
  const css = getComputedStyle(sheet);
  const pressed = stage.getBoundingClientRect().width / stage.offsetWidth;
  const { a, b } = new DOMMatrix()
    .rotate(Number.parseFloat(css.rotate) || 0)
    .scale((Number.parseFloat(css.scale) || 1) * pressed)
    .multiply(new DOMMatrix(css.transform));
  const toLocal = new DOMMatrix([a, b, -b, a, 0, 0]).inverse();
  const turn = a * a - b * b;
  const origin = sheet.getBoundingClientRect();
  return (element: HTMLElement): Box => {
    const rect = element.getBoundingClientRect();
    const height =
      (rect.height * Math.abs(a) - rect.width * Math.abs(b)) / turn;
    const width = (rect.width * Math.abs(a) - rect.height * Math.abs(b)) / turn;
    const offset = toLocal.transformPoint({
      x: rect.x + rect.width / 2 - (origin.x + origin.width / 2),
      y: rect.y + rect.height / 2 - (origin.y + origin.height / 2),
    });
    return {
      height,
      left: (Number.parseFloat(css.width) - width) / 2 + offset.x,
      top: (Number.parseFloat(css.height) - height) / 2 + offset.y,
      width,
    };
  };
}

/**
 * Every sheet hangs from the exact centre of the stage (`left/top: 50%`,
 * `transform-origin: 0 0`) and its last transform step is `translate(-x, -y)`,
 * where (x, y) is the spot of the word that the eye rests on, in the sheet's
 * own coordinates. That spot therefore *is* the pivot: whatever rotation or
 * scale is applied in front of it cannot move it.
 */
function measureSheet(sheet: HTMLElement, stage: HTMLElement): string {
  const keyword = sheet.querySelector<HTMLElement>("[data-keyword]");
  const subject = sheet.querySelector<HTMLElement>("[data-subject]");
  const scene = sheet.querySelector<HTMLElement>("[data-scene]") ?? subject;
  if (!(keyword && subject && scene)) {
    return "";
  }
  const locate = locatorOf(sheet, stage);
  const word = locate(keyword);
  const { left, width, ...post } = locate(subject);
  const { top } = locate(scene);
  const height = post.top + post.height - top;

  const face = measureFace(keyword);
  const size = Number.parseFloat(getComputedStyle(keyword).fontSize);
  const cap = face.cap * size;
  const ex = face.ex * size;
  const baseline = word.top + word.height * face.baseline;
  const fixation = face.start + FIXATION * (face.end - face.start);
  const x = word.left + word.width * fixation;
  const y = baseline - ex / 2;
  const letters = keyword.dataset.keyword?.length || 10;
  const tenLetters = (word.width * 10) / letters;

  const felt = cap + (FELT_ABOVE + FELT_BELOW) * ex;
  const band = felt / FELT_FILL;

  // Paused: frame the post instead of the word. A post too tall to be legible
  // in one piece is cropped around the word, never to the side of it.
  const view = getComputedStyle(stage);
  const roomX = Number.parseFloat(view.width) - 2 * REST_MARGIN_PX;
  const roomY = Number.parseFloat(view.height) - 2 * REST_MARGIN_PX;
  const [smallest, largest] = REST_SCALE[sheet.dataset.sheetMedium as Medium];
  const fit = roomX / width;
  const rest = clamp(
    Math.min(fit, roomY / height),
    Math.min(smallest, fit),
    largest
  );
  const slack = Math.max(0, (height - roomY / rest) / 2);
  const middle = top + height / 2;

  // The opening: as much of the post as fits around the word.
  const reachX = Math.max(x - left, left + width - x);
  const reachY = Math.max(y - top, top + height - y);
  const wide = Math.min(roomX / reachX, roomY / reachY) / 2;

  const values = {
    band,
    "band-top": baseline - word.top - cap - FELT_ABOVE * ex - (band - felt) / 2,
    fx: left + width / 2,
    fy: clamp(y, middle - slack, middle + slack),
    line: word.height,
    locked: 1,
    rest,
    w: tenLetters ** (1 - EX_WEIGHT) * (ex / EX_PER_WIDTH) ** EX_WEIGHT,
    wide: clamp(wide, WIDEST_SCALE, 1),
    x,
    y,
  };
  return `#${stage.id} [data-sheet="${sheet.dataset.sheet}"]{${Object.entries(
    values
  )
    .map(([name, value]) => `--${name}:${Math.round(value * 1e4) / 1e4}`)
    .join(";")}}`;
}

/**
 * Locks every page on stage, and again whenever a font or the width changes.
 *
 * Locks are published as one stylesheet instead of inline styles. The site has
 * `body:has(… [style*="display: none"] *)` rules, and Firefox re-evaluates them
 * for the whole subtree of every element whose `style` attribute changes.
 */
export function attachLock(
  stage: HTMLElement,
  rules: HTMLStyleElement
): () => void {
  const sheets = [...stage.querySelectorAll<HTMLElement>("[data-sheet]")];
  let isAttached = true;
  const lock = () => {
    // A page kept alive in the background has no size to measure.
    if (!(isAttached && stage.offsetWidth)) {
      return;
    }
    // Read everything first, write once: a single layout pass for all pages.
    const css = sheets.map((sheet) => measureSheet(sheet, stage)).join("");
    if (css !== rules.textContent) {
      rules.textContent = css;
    }
  };
  lock();

  const resize = new ResizeObserver(lock);
  resize.observe(stage);
  for (const sheet of sheets) {
    resize.observe(sheet);
  }
  // `ready` settles once; `loadingdone` also covers fonts requested later.
  document.fonts.ready.then(lock);
  document.fonts.addEventListener("loadingdone", lock);
  return () => {
    isAttached = false;
    resize.disconnect();
    document.fonts.removeEventListener("loadingdone", lock);
  };
}

/**
 * The lock of the opening page, measured once: pages are laid out in fixed
 * pixels, so it is the same on every screen, and the server can already paint
 * the first frame in place. Hydration then re-measures it without a jump.
 */
const OPENING_ID = "fortysevenfx-2024";
const OPENING_LOCK =
  "--band:21.7988;--band-top:.4131;--fx:634;--fy:298;--line:21;--locked:1;--w:77.506;--x:478.4472;--y:346.7499";
/** Its post: size, middle, and twice the way from the word up to the top. */
const POST = { height: 278, middle: 298, reach: 385.5, width: 408 };

/**
 * Only the framing depends on the width of the stage. `tan(atan2(a, b))` is
 * a / b without the unit, which lets CSS arrive at the very numbers that
 * `measureSheet` will; without it, those of the most common stages have to do.
 */
export function openingRules(stageId: string): string {
  const sheet = `#${stageId} [data-sheet="${OPENING_ID}"]`;
  const wide = "@container (min-width:30rem)";
  const [smallest] = REST_SCALE.web;
  const room = (length: string, size: number) =>
    `tan(atan2(${length} - ${2 * REST_MARGIN_PX}px,${size}px))`;
  const tall = (size: number) => room("56.25cqw", size);
  return [
    `${sheet}{${OPENING_LOCK};--rest:.8;--wide:${WIDEST_SCALE}}`,
    `${wide}{${sheet}{--rest:1.2302;--wide:.8869}}`,
    "@supports (scale:tan(atan2(1cqw,1px))){",
    `${sheet}{--rest:${room("100cqw", POST.width)}}`,
    `${wide}{${sheet}{`,
    `--fy:max(${POST.middle},${POST.middle + POST.height / 2} - ${tall(2 * smallest)});`,
    `--rest:max(${smallest},${tall(POST.height)});`,
    `--wide:max(${WIDEST_SCALE},${tall(POST.reach)})`,
    "}}}",
  ].join("");
}
