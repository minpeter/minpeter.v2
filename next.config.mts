import { createMDX } from "fumadocs-mdx/next";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

import { productRedirects } from "./shared/product-redirects.js";

/** Hostnames only (no scheme/port). Extra LAN hosts via ALLOWED_DEV_ORIGINS. */
function resolveAllowedDevOrigins(): string[] {
  const defaults = ["127.0.0.1", "minpeter.localhost", "*.localhost"];
  const extra =
    process.env.ALLOWED_DEV_ORIGINS?.split(",")
      .map((host) => host.trim())
      .filter(Boolean) ?? [];
  return [...new Set([...defaults, ...extra])];
}

const nextConfig: NextConfig = {
  // Next 16 blockCrossSiteDEV: allowlisted origins may load /_next in dev.
  allowedDevOrigins: resolveAllowedDevOrigins(),
  cacheComponents: true,
  experimental: {
    // Only for local/CI measured production builds used by @next/playwright instant().
    // Never enable in real production deploys.
    exposeTestingApiInProductionBuild: process.env.EXPOSE_TESTING_API === "1",
    globalNotFound: true,
    optimizePackageImports: ["lucide-react", "@radix-ui/react-icons"],
  },
  headers: () => [
    {
      // Apex HSTS for minpeter.com and every subdomain. Rollout step 4: 7 days; raise to
      // two years only after the stability checks in homelab/public-https/RUNBOOK.md. No preload.
      headers: [
        {
          key: "Strict-Transport-Security",
          value: "max-age=604800; includeSubDomains",
        },
      ],
      source: "/:path*",
    },
    {
      headers: [
        {
          key: "Cache-Control",
          value: "public, max-age=31536000, immutable",
        },
      ],
      source: "/assets/products/maru60/cinema/:path*",
    },
    {
      headers: [
        {
          key: "Cache-Control",
          value: "public, max-age=31536000, immutable",
        },
      ],
      source: "/assets/products/maru60/assembled/:path*",
    },
    {
      headers: [
        {
          key: "Cache-Control",
          value: "public, max-age=31536000, immutable",
        },
      ],
      source: "/assets/products/skateboard-stand/sequence/:path*",
    },
    {
      headers: [
        {
          key: "Cache-Control",
          value: "public, max-age=31536000, immutable",
        },
      ],
      source: "/assets/products/skateboard-stand/turntable/:path*",
    },
    {
      headers: [
        {
          key: "Cache-Control",
          value: "public, max-age=31536000, immutable",
        },
      ],
      source: "/assets/products/skateboard-stand/scenes/:path*",
    },
    {
      headers: [
        {
          key: "Cache-Control",
          value: "public, max-age=31536000, immutable",
        },
      ],
      source: "/assets/gyul/editions/:path*",
    },
    {
      headers: [
        {
          key: "Cache-Control",
          value: "public, max-age=86400, stale-while-revalidate=604800",
        },
      ],
      source: "/assets/events/:path*",
    },
  ],
  images: {
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    formats: ["image/webp"],
    minimumCacheTTL: 2_678_400,
  },
  logging: {
    browserToTerminal: "error",
    fetches: {
      fullUrl: true,
    },
  },
  // Local previews run a copied build, never the mutable .next directory.
  output: process.env.NEXT_PREVIEW === "1" ? "standalone" : undefined,
  partialPrefetching: true,
  poweredByHeader: false,
  reactCompiler: true,
  redirects: () => [
    ...productRedirects,
    // Vercel answers bare directory paths of the deployment (/api, /_next, /assets, /fonts and their
    // sub-folders) with an auto-generated "Files within /x/" index, before rewrites run. Redirect
    // (307, never cached) every dot-free path under those names instead; real files and
    // /api/search, /_next/image keep working.
    ...["/api", "/_next", "/_next/static"].map((source) => ({
      destination: "/",
      permanent: false,
      source,
    })),
    { destination: "/", permanent: false, source: "/_next/static/:id([^/.]+)" },
    {
      destination: "/",
      permanent: false,
      source: "/:top(assets|fonts)/:path*/:leaf([^/.]+)",
    },
    { destination: "/", permanent: false, source: "/:top(assets|fonts)" },
  ],
  rewrites: () => ({
    afterFiles: [
      {
        destination: "/:locale/blog/llms.md/:path*",
        source: "/:locale(ko|en|ja)/blog/:path*.md",
      },
    ],
    beforeFiles: [
      // Client-router / RSC prefetches of `/` bypass proxy.ts and resolve
      // directly to the default Korean root without locale detection.
      {
        destination: "/ko",
        has: [{ key: "rsc", type: "header" }],
        source: "/",
      },
      {
        destination: "/ko",
        has: [{ key: "next-router-prefetch", type: "header" }],
        source: "/",
      },
      {
        destination: "/ko",
        has: [{ key: "sec-fetch-dest", type: "header", value: "empty" }],
        source: "/",
      },
      // Unprefixed Korean routes never run locale detection or mutate cookies;
      // uppercase variants are 308-folded by proxy.ts before beforeFiles runs.
      {
        destination: "/ko/blog/llms.md/:path*",
        source: "/blog/:path*.md",
      },
      {
        destination: "/ko/blog",
        source: "/blog",
      },
      {
        destination: "/ko/blog/:path+",
        source: "/blog/:path+",
      },
      {
        destination: "/ko/store",
        source: "/store",
      },
      {
        destination: "/ko/store/:path+",
        source: "/store/:path+",
      },
      {
        destination: "/ko/show",
        source: "/show",
      },
      {
        destination: "/ko/show/:path+",
        source: "/show/:path+",
      },
      {
        destination: "/ko/events",
        source: "/events",
      },
      {
        destination: "/ko/events/opengraph-image",
        source: "/events/opengraph-image",
      },
      {
        destination: "/ko/resume",
        source: "/resume",
      },
      {
        destination: "/ko/resume/opengraph-image",
        source: "/resume/opengraph-image",
      },
      {
        destination: "/ko/og/not-found",
        source: "/og/not-found",
      },
      {
        destination: "/ko/opengraph-image",
        source: "/opengraph-image",
      },
      {
        destination:
          "/ko/73e3da8fa7a397e7b1bc36efabb2cbb265524a75d7d5e6d1620b9e10e694257",
        source:
          "/73e3da8fa7a397e7b1bc36efabb2cbb265524a75d7d5e6d1620b9e10e694257",
      },
      {
        destination:
          "/ko/73e3da8fa7a397e7b1bc36efabb2cbb265524a75d7d5e6d1620b9e10e694257/opengraph-image",
        source:
          "/73e3da8fa7a397e7b1bc36efabb2cbb265524a75d7d5e6d1620b9e10e694257/opengraph-image",
      },
    ],
    fallback: [],
  }),
  turbopack: {
    root: process.cwd(),
  },
  typedRoutes: true,
  // Use polling on busy runners where the per-user inotify limit is exhausted.
  watchOptions:
    process.env.NEXT_DEV_POLLING === "1" ? { pollIntervalMs: 1000 } : undefined,
};

const withMDX = createMDX();
const withNextIntl = createNextIntlPlugin({
  experimental: {
    createMessagesDeclaration: "./shared/i18n/ko.json",
  },
  requestConfig: "./shared/i18n/request.ts",
});

export default withMDX(withNextIntl(nextConfig));
