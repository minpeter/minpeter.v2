import { z } from "zod";

import rawEditions from "./gyul-editions.json";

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

export function formatShortSha256(sha256: string): string {
  if (sha256.length <= 16) {
    return sha256;
  }
  return `${sha256.slice(0, 8)}…${sha256.slice(-6)}`;
}
