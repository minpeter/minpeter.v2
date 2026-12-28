import { z } from "zod";

import rawEditions from "./gyul-editions.json";
import type { ProductSpin } from "./products";

export const GYUL_VIEW_OPTIONS = [{ id: "lighter" }, { id: "sleeve" }] as const;
export type GyulViewId = (typeof GYUL_VIEW_OPTIONS)[number]["id"];

export const GYUL_STAGE_MODES = [{ id: "object" }, { id: "card" }] as const;
export type GyulStageMode = (typeof GYUL_STAGE_MODES)[number]["id"];

const gyulTurntableViewSchema = z.strictObject({
  basePath: z.string().startsWith("/assets/gyul/editions/"),
  frameCount: z.number().int().positive(),
  frameSources: z.array(z.string().startsWith("/assets/gyul/editions/")).min(1),
  height: z.literal(1536),
  width: z.literal(1024),
});

export type GyulTurntableView = z.infer<typeof gyulTurntableViewSchema>;

const gyulEditionSchema = z.object({
  assets: z.object({
    backDownload: z.string().startsWith("/assets/gyul/editions/"),
    backWebp: z.string().startsWith("/assets/gyul/editions/"),
    frontDownload: z.string().startsWith("/assets/gyul/editions/"),
    frontWebp: z.string().startsWith("/assets/gyul/editions/"),
    og: z.string().startsWith("/assets/gyul/editions/"),
  }),
  code: z.string().regex(/^GYL-\d{3,}$/u),
  edition: z.string().regex(/^\d{3,}$/u),
  editionNumber: z.number().int().positive(),
  finish: z.string().min(1),
  fit: z.string().min(1),
  issuedAt: z.string().min(1),
  seed: z.number().int().nonnegative(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/u),
  status: z.enum(["archived", "issued"]),
  turntable: z
    .strictObject({
      lighter: gyulTurntableViewSchema,
      sleeve: gyulTurntableViewSchema,
    })
    .optional(),
});

export type GyulEdition = z.infer<typeof gyulEditionSchema>;

const parsedEditions = z.array(gyulEditionSchema).parse(rawEditions);

/** Editions ordered newest-first for the `/store/gyul` Surface Archive. */
export const GYUL_EDITIONS: readonly GyulEdition[] = [...parsedEditions].sort(
  (a, b) => b.editionNumber - a.editionNumber
);

const EDITION_LOOKUP_PATTERN = /^(?:#|gyl-?|gy-?)?0*(?<num>\d{1,4})$/iu;

/**
 * Normalize user input or URL segments (`"88"`, `"#088"`, `"GYL-088"`, `"GY-88"`)
 * into canonical zero-padded edition IDs (`"088"`).
 */
export function normalizeGyulEditionParam(input: string): string | null {
  const trimmed = input.trim();
  const numText = EDITION_LOOKUP_PATTERN.exec(trimmed)?.groups?.num;
  if (!numText) {
    return null;
  }
  const num = Number.parseInt(numText, 10);
  if (!Number.isFinite(num) || num <= 0) {
    return null;
  }
  return String(num).padStart(3, "0");
}

export function getGyulEdition(edition: string): GyulEdition | undefined {
  return GYUL_EDITIONS.find((entry) => entry.edition === edition);
}

function getFeaturedGyulEdition(): GyulEdition | undefined {
  return (
    GYUL_EDITIONS.find((entry) => entry.turntable !== undefined) ??
    GYUL_EDITIONS[0]
  );
}

export function gyulTurntableToSpin(view: GyulTurntableView): ProductSpin {
  return {
    basePath: view.basePath,
    colorSpace: "display-p3",
    defaultFrame: 0,
    frameCount: view.frameCount,
    frameSources: view.frameSources,
    height: view.height,
    poster: view.frameSources[0],
    width: view.width,
  };
}

export function getDefaultGyulSpin(view: GyulViewId = "lighter"): ProductSpin {
  const featured = getFeaturedGyulEdition();
  const turntable = featured?.turntable?.[view];
  if (turntable) {
    return gyulTurntableToSpin(turntable);
  }
  const fallbackBase = `/assets/gyul/editions/088/turntable/${view}`;
  const fallbackSources = Array.from(
    { length: 24 },
    (_, index) =>
      `${fallbackBase}/frame_${String(index * 15).padStart(3, "0")}.webp`
  );
  return {
    basePath: fallbackBase,
    colorSpace: "display-p3",
    defaultFrame: 0,
    frameCount: 24,
    frameSources: fallbackSources,
    height: 1536,
    poster: fallbackSources[0],
    width: 1024,
  };
}

export function formatShortSha256(sha256: string): string {
  if (sha256.length <= 16) {
    return sha256;
  }
  return `${sha256.slice(0, 8)}…${sha256.slice(-6)}`;
}
