import type { Viewport } from "next";

import { getBaseUrl } from "@/shared/env";

export const metadata = {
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
