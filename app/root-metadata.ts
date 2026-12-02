import type { Viewport } from "next";

import { getBaseUrl } from "@/shared/env";
import { routing } from "@/shared/i18n/routing";
import { getSiteDescription } from "@/shared/site-config";
import { createMetadata } from "@/shared/utils/metadata";

export const metadata = {
  ...createMetadata({
    description: getSiteDescription(routing.defaultLocale),
    locale: routing.defaultLocale,
    path: "/",
    title: "minpeter",
  }),
  metadataBase: new URL(getBaseUrl()),
  verification: {
    other: {
      "naver-site-verification": "4a94774b2287f6ffa44773b64e5ffa42e0e7fc73",
    },
  },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
};
