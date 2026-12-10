import { pageSchema } from "fumadocs-core/source/schema";
import { z } from "zod";

import { parseFrontmatterDate } from "./frontmatter-date";
import { routing } from "./i18n/routing";

export const blogFrontmatterSchema = pageSchema.extend({
  ai_generated_by: z.string().optional(),
  draft: z.boolean().optional().default(false),
  drafted: z
    .string()
    .or(z.date())
    .optional()
    .transform((value, context) => {
      if (value === undefined) {
        return;
      }
      return parseFrontmatterDate(value, context);
    }),
  external_url: z.url({ protocol: /^https?$/u }).optional(),
  hidden: z.boolean().optional().default(false),
  lang: z
    .array(z.enum(routing.locales))
    .optional()
    .default([routing.defaultLocale]),
  machine_translated: z.boolean().optional().default(false),
  published: z.string().or(z.date()).transform(parseFrontmatterDate),
  tags: z
    .array(z.string())
    .nullish()
    .transform((value) => value?.map((tag) => tag.trim()).filter(Boolean)),
});
