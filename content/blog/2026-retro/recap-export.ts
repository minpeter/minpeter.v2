import {
  CLOSING_LINES,
  DAILY_CONTRIBUTIONS,
  DAYS_IN_YEAR,
  LAST_YEAR_DAILY_AVERAGE,
  YEAR_LEDGER,
} from "./recap-data";

const WIDTH = 1080;
const HEIGHT = 1920;
const MARGIN = 84;
const PAPER = "#f4f6f6";
const INK = "#0e1111";
const MUTED = "#66696c";
const RULE = "#d3d7d7";
const BLUE = "#006af5";

const HEADLINE = ["3배를 빌었는데", "7.84배가 됐다"] as const;
const SIGNATURE = "minpeter.com";
const SPAN = "2026년 1월 1일부터 12월 25일까지";

function font(weight: number, size: number): string {
  return `${weight} ${size}px Pretendard, sans-serif`;
}

/** Pretendard ships in unicode-range slices; fetch the ones this sheet needs. */
async function loadFonts(): Promise<void> {
  const text = [
    ...HEADLINE,
    ...CLOSING_LINES,
    SIGNATURE,
    SPAN,
    ...YEAR_LEDGER.flatMap((row) => [row.label, row.value]),
  ].join("");
  await Promise.all(
    [400, 600, 700].map((weight) => document.fonts.load(font(weight, 40), text))
  );
}

function drawYear(ctx: CanvasRenderingContext2D, top: number, height: number) {
  const pitch = (WIDTH - MARGIN * 2) / DAYS_IN_YEAR;
  const scale = height / Math.max(...DAILY_CONTRIBUTIONS);
  const base = top + height;

  ctx.fillStyle = INK;
  for (const [day, count] of DAILY_CONTRIBUTIONS.entries()) {
    const barHeight = count * scale;
    ctx.fillRect(MARGIN + day * pitch, base - barHeight, 1.6, barHeight);
  }

  ctx.fillStyle = BLUE;
  ctx.fillRect(
    MARGIN,
    base - LAST_YEAR_DAILY_AVERAGE * scale - 1,
    WIDTH - MARGIN * 2,
    2
  );
}

function drawLedger(ctx: CanvasRenderingContext2D, top: number, row: number) {
  for (const [index, { label, value }] of YEAR_LEDGER.entries()) {
    const y = top + index * row;
    ctx.fillStyle = RULE;
    ctx.fillRect(MARGIN, y, WIDTH - MARGIN * 2, 2);

    ctx.letterSpacing = "-0.4px";
    ctx.textAlign = "left";
    ctx.fillStyle = MUTED;
    ctx.font = font(400, 30);
    ctx.fillText(label, MARGIN, y + row * 0.66);

    ctx.textAlign = "right";
    ctx.fillStyle = INK;
    ctx.font = font(600, 32);
    ctx.fillText(value, WIDTH - MARGIN, y + row * 0.66);
  }
  ctx.textAlign = "left";
}

function drawSheet(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = INK;
  ctx.font = font(700, 104);
  ctx.letterSpacing = "-5px";
  ctx.fillText(HEADLINE[0], MARGIN - 4, 190);
  ctx.fillText(HEADLINE[1], MARGIN - 4, 310);

  drawYear(ctx, 380, 420);
  drawLedger(ctx, 868, 62);

  ctx.fillStyle = INK;
  ctx.font = font(700, 44);
  ctx.letterSpacing = "-1.8px";
  ctx.fillText(`“${CLOSING_LINES[0]}`, MARGIN, 1718);
  ctx.fillText(`${CLOSING_LINES[1]}”`, MARGIN, 1776);

  ctx.fillStyle = MUTED;
  ctx.font = font(400, 26);
  ctx.letterSpacing = "-0.3px";
  ctx.fillText(SPAN, MARGIN, 1848);
  ctx.textAlign = "right";
  ctx.fillText(SIGNATURE, WIDTH - MARGIN, 1848);
}

/** Saves the year on one 1080 × 1920 sheet. Rejects when it can't be drawn. */
export async function downloadRecapReceiptPng(): Promise<void> {
  await loadFonts();

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D is unavailable");
  }
  drawSheet(ctx);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/png");
  });
  if (!blob) {
    throw new Error("The sheet could not be encoded");
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.download = "minpeter-2026.png";
  link.href = url;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
