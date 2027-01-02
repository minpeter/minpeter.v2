import {
  getRewrittenUrl,
  isRewrite,
  unstable_doesMiddlewareMatch,
} from "next/experimental/testing/server";
import { NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { describe, expect, it, vi } from "vitest";

import {
  isRouterFetch,
  proxy,
  config as proxyConfig,
  shouldDetectLocale,
  shouldExclude,
} from "./proxy";

const TEST_TARGET_DOMAIN = "https://minpeter.com";
const NEXT_INTL_MIDDLEWARE_REWRITE = `${TEST_TARGET_DOMAIN}/HIT/NEXT-INTL`;

const ROUTER_FETCH_REWRITE = `${TEST_TARGET_DOMAIN}/HIT/NEXT-INTL-URL-LOCALE`;

// Each next-intl instance rewrites to a marker so dispatch is observable.
vi.mock(import("next-intl/middleware"), () => ({
  default: vi.fn((config) => () => {
    const response = NextResponse.rewrite(
      config?.localeDetection === false
        ? ROUTER_FETCH_REWRITE
        : NEXT_INTL_MIDDLEWARE_REWRITE
    );
    if (
      config?.localeDetection !== false &&
      typeof config?.localeCookie === "object" &&
      config.localeCookie?.name
    ) {
      response.cookies.set(config.localeCookie.name, "en", {
        maxAge: config.localeCookie.maxAge,
        path: config.localeCookie.path,
        sameSite: config.localeCookie.sameSite,
        secure: config.localeCookie.secure,
      });
    }
    return response;
  }),
}));

// Vitest 5 clears mock calls between tests; snapshot the import-time calls.
const middlewareConfigs = vi
  .mocked(createMiddleware)
  .mock.calls.map(([config]) => config);

describe("Proxy", () => {
  it("should exclude", () => {
    expect(shouldExclude("/robots.txt")).toBeTruthy();
    expect(shouldExclude("/llms.txt")).toBeTruthy();
    expect(shouldExclude("/llms-full.txt")).toBeTruthy();
    expect(shouldExclude("/e7a4b9c2d1f8403e9a5c7b2d6f1e8a34.txt")).toBeTruthy();
    expect(
      shouldExclude("/naver025f52a0ef0dd226840aebf74746b8bd.html")
    ).toBeTruthy();
    expect(shouldExclude("/favicon.ico")).toBeTruthy();
    expect(shouldExclude("/_next/static")).toBeTruthy();
    expect(shouldExclude("/_next/image")).toBeTruthy();
    expect(shouldExclude("/assets/signature-mark.svg")).toBeTruthy();
    expect(shouldExclude("/.well-known/vercel/flags")).toBeTruthy();
  });

  it("should exclude metadata image routes", () => {
    expect(shouldExclude("/ko/show/opengraph-image")).toBeTruthy();
    expect(shouldExclude("/en/resume/twitter-image")).toBeTruthy();
    expect(shouldExclude("/ja/blog/opengraph-image")).toBeTruthy();
  });

  it("should proxy metadata image routes without a supported locale", () => {
    expect(shouldExclude("/opengraph-image")).toBeFalsy();
    expect(shouldExclude("/twitter-image")).toBeFalsy();
    expect(shouldExclude("/show/opengraph-image")).toBeFalsy();
    expect(shouldExclude("/xx/show/opengraph-image")).toBeFalsy();
    expect(shouldExclude("/not_a_locale/show/opengraph-image")).toBeFalsy();
  });

  it("should not exclude", () => {
    expect(shouldExclude("/test")).toBeFalsy();
    expect(shouldExclude("/test.md")).toBeFalsy();
    expect(shouldExclude("/subpath/test")).toBeFalsy();
    expect(shouldExclude("/subpath/test.md")).toBeFalsy();
    expect(shouldExclude("/not-a-real-route.json")).toBeFalsy();
    expect(shouldExclude("/subpath/test.gltf")).toBeFalsy();
  });

  it("should proxy", async () => {
    // Deep URLs go through next-intl in URL-locale mode (no detection).
    const request = new NextRequest(`${TEST_TARGET_DOMAIN}/test`);
    const response = await proxy(request);

    expect(isRewrite(response)).toBeTruthy();
    expect(getRewrittenUrl(response)).toStrictEqual(ROUTER_FETCH_REWRITE);
  });

  it("should not proxy", async () => {
    const request = new NextRequest(`${TEST_TARGET_DOMAIN}/robots.txt`);
    const response = await proxy(request);

    expect(isRewrite(response)).toBeFalsy();
  });
});

describe("Proxy locale detection", () => {
  const requestWith = (path: string, headers: Record<string, string> = {}) =>
    new NextRequest(`${TEST_TARGET_DOMAIN}${path}`, { headers });

  it("recognizes only client-router fetches", () => {
    expect(isRouterFetch(requestWith("/", { "sec-fetch-dest": "empty" }))).toBe(
      true
    );
    expect(isRouterFetch(requestWith("/", { rsc: "1" }))).toBe(true);
    for (const dest of ["document", "image", "script", "style", "iframe"]) {
      expect(isRouterFetch(requestWith("/", { "sec-fetch-dest": dest }))).toBe(
        false
      );
    }
    expect(isRouterFetch(requestWith("/"))).toBe(false);
  });

  it("detects/saves the locale only for page loads of / and prefixed URLs", () => {
    for (const path of ["/", "/en", "/ja/blog/x", "/ko/blog/ai-sdk"]) {
      expect(shouldDetectLocale(requestWith(path))).toBe(true);
      expect(
        shouldDetectLocale(requestWith(path, { "sec-fetch-dest": "document" }))
      ).toBe(true);
      // Client-router fetches never detect.
      expect(
        shouldDetectLocale(requestWith(path, { "sec-fetch-dest": "empty" }))
      ).toBe(false);
    }
    // Unprefixed deep URLs render Korean and leave the preference alone.
    for (const path of [
      "/blog",
      "/blog/ai-sdk",
      "/store",
      "/english",
      "/jam",
    ]) {
      expect(shouldDetectLocale(requestWith(path))).toBe(false);
    }
  });

  it("creates one detecting and one URL-locale next-intl instance", () => {
    expect(middlewareConfigs).toHaveLength(2);
    expect(
      middlewareConfigs.map((config) => config?.localeDetection !== false)
    ).toEqual([true, false]);
    // The URL-locale instance never writes the preference cookie.
    expect(middlewareConfigs[1]).toMatchObject({ localeCookie: false });
  });

  it.each([
    ["/", {}, NEXT_INTL_MIDDLEWARE_REWRITE],
    ["/", { "sec-fetch-dest": "document" }, NEXT_INTL_MIDDLEWARE_REWRITE],
    ["/", { rsc: "1", "sec-fetch-dest": "empty" }, ROUTER_FETCH_REWRITE],
    ["/blog", { "sec-fetch-dest": "document" }, ROUTER_FETCH_REWRITE],
    ["/blog/ai-sdk", {}, ROUTER_FETCH_REWRITE],
    ["/blog", { "sec-fetch-dest": "empty" }, ROUTER_FETCH_REWRITE],
  ])(
    "dispatches %s %o to the matching handler",
    async (path, headers, expected) => {
      const response = await proxy(requestWith(path, headers));

      expect(isRewrite(response)).toBe(true);
      expect(getRewrittenUrl(response)).toBe(expected);
    }
  );
  it("serves /ko directly without bouncing when no locale cookie is present", async () => {
    const response = await proxy(
      requestWith("/ko", { "accept-language": "en-US,en;q=0.9" })
    );

    expect(response.status).toBe(200);
    expect(isRewrite(response)).toBe(false);
    expect(response.cookies.get("MINPETER-LOCATE")?.value).toBe("ko");
    expect(response.headers.get("set-cookie")).toContain("Secure");
  });

  it("delegates /ko to next-intl when a locale cookie is already present", async () => {
    const response = await proxy(
      requestWith("/ko", { cookie: "MINPETER-LOCATE=en" })
    );

    expect(isRewrite(response)).toBe(true);
    expect(getRewrittenUrl(response)).toBe(NEXT_INTL_MIDDLEWARE_REWRITE);
  });

  it("omits Secure on the locale cookie over plain HTTP and keeps it on HTTPS", async () => {
    const httpKo = await proxy(new NextRequest("http://127.0.0.1:3000/ko"));
    expect(httpKo.cookies.get("MINPETER-LOCATE")?.value).toBe("ko");
    expect(httpKo.headers.get("set-cookie")).not.toContain("Secure");

    const httpRoot = await proxy(new NextRequest("http://127.0.0.1:3000/"));
    expect(httpRoot.cookies.get("MINPETER-LOCATE")?.value).toBe("en");
    expect(httpRoot.headers.get("set-cookie")).not.toContain("Secure");

    const forwardedHttps = await proxy(
      new NextRequest("http://127.0.0.1:3000/", {
        headers: { "x-forwarded-proto": "https" },
      })
    );
    expect(forwardedHttps.cookies.get("MINPETER-LOCATE")?.value).toBe("en");
    expect(forwardedHttps.headers.get("set-cookie")).toContain("Secure");
  });
});

describe("Proxy case folding", () => {
  it.each([
    ["/Blog", "/blog"],
    ["/EN/blog", "/en/blog"],
    ["/BLOG/ai-sdk?q=Traefik", "/blog/ai-sdk?q=Traefik"],
    ["/blog/tiny-ko%3Awandb/X", "/blog/tiny-ko%3Awandb/x"],
    ["/Blog/%EC%95%84", "/blog/%EC%95%84"],
    ["/EN/Show/OpenGraph-Image", "/en/show/opengraph-image"],
    ["/Assets/Foo.webp", "/assets/Foo.webp"],
    ["/Fonts/Pretendard-LICENSE.txt", "/fonts/Pretendard-LICENSE.txt"],
    ["/_Next/static/ChunkA.js", "/_next/static/ChunkA.js"],
    ["/API/Search", "/api/Search"],
  ])("308-redirects %s to %s", async (from, to) => {
    const response = await proxy(
      new NextRequest(`${TEST_TARGET_DOMAIN}${from}`)
    );

    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(`${TEST_TARGET_DOMAIN}${to}`);
  });

  it("leaves excluded uppercase assets alone", async () => {
    const response = await proxy(
      new NextRequest(`${TEST_TARGET_DOMAIN}/fonts/Pretendard-LICENSE.txt`)
    );
    expect(response.status).toBe(200);
  });
});

describe("Proxy matcher", () => {
  const doesMatch = (
    url: string,
    headers: Record<string, string> = {},
    cookies: Record<string, string> = {}
  ) =>
    unstable_doesMiddlewareMatch({
      config: proxyConfig,
      cookies,
      headers,
      nextConfig: {},
      url,
    });

  it.each([
    "/_next/static/chunks/app.js",
    "/_next/image",
    "/_vercel/insights/script.js",
    "/_vercel/speed-insights/vitals",
    "/api/search",
    "/assets/signature-mark.svg",
    "/assets/products/maru60/cinema/001.webp",
    "/fonts/Pretendard-LICENSE.txt",
    "/.well-known/vercel/flags",
    "/.env",
    "/favicon.ico",
    "/robots.txt",
    "/sitemap.xml",
    "/sitemap-0.xml",
    "/llms.txt",
    "/llms-full.txt",
    "/e7a4b9c2d1f8403e9a5c7b2d6f1e8a34.txt",
    "/naver025f52a0ef0dd226840aebf74746b8bd.html",
    "/naver2d846b9f797451003a82b4505217b4c0.html",
    "/apple-touch-icon.png",
    "/wp-login.php",
    "/ko/opengraph-image",
    "/ko/show/opengraph-image",
    "/en/resume/twitter-image",
    "/ja/blog/opengraph-image",
    "/en/blog/og/ai-sdk",
    "/ja/og/not-found",
    "/en/blog/rss.xml",
    "/en/blog/ai-sdk.md",
    // Unprefixed lowercase Korean routes offloaded to next.config.mts beforeFiles
    "/blog",
    "/blog/ai-sdk",
    "/blog/ai-sdk.md",
    "/blog/rss.xml",
    "/blog/og/ai-sdk",
    "/blog/tiny-ko%3Awandb",
    "/store",
    "/store/maru60",
    "/store/gyul/088",
    "/show",
    "/show/the-load-balancer",
    "/events",
    "/events/opengraph-image",
    "/resume",
    "/resume/opengraph-image",
    "/og/not-found",
    "/opengraph-image",
    "/73e3da8fa7a397e7b1bc36efabb2cbb265524a75d7d5e6d1620b9e10e694257",
  ])("skips static/offloaded path %s before invoking proxy", (path) => {
    expect(doesMatch(path)).toBe(false);
  });

  it("matches / only on document loads and skips RSC/prefetch requests", () => {
    expect(doesMatch("/")).toBe(true);
    expect(doesMatch("/", { "sec-fetch-dest": "document" })).toBe(true);
    expect(doesMatch("/", { rsc: "1" })).toBe(false);
    expect(doesMatch("/", { "next-router-prefetch": "1" })).toBe(false);
    expect(doesMatch("/", { "sec-fetch-dest": "empty" })).toBe(false);
  });

  it("matches lowercase /en and /ja only on document loads missing that locale cookie", () => {
    for (const [locale, other, path] of [
      ["en", "ko", "/en"],
      ["en", "ja", "/en/blog/ai-sdk"],
      ["en", "ko", "/en/blog/google-calendar-agent-1%3Afriendli"],
      ["ja", "ko", "/ja"],
      ["ja", "en", "/ja/store/maru60"],
    ] as const) {
      // First load or language switch needs proxy to record the locale cookie.
      expect(doesMatch(path)).toBe(true);
      expect(doesMatch(path, { "sec-fetch-dest": "document" })).toBe(true);
      expect(doesMatch(path, {}, { "MINPETER-LOCATE": other })).toBe(true);

      // Repeat document load with matching cookie and router fetches skip proxy.
      expect(doesMatch(path, {}, { "MINPETER-LOCATE": locale })).toBe(false);
      expect(doesMatch(path, { rsc: "1" })).toBe(false);
      expect(doesMatch(path, { "next-router-prefetch": "1" })).toBe(false);
      expect(doesMatch(path, { "sec-fetch-dest": "empty" })).toBe(false);
    }
  });

  it.each([
    "/ko",
    "/ko/blog",
    "/ko/blog/ai-sdk",
    "/ko/store/maru60",
    "/english",
    "/jam",
    "/Blog",
    "/Blog/AI-SDK",
    "/blog/tiny-ko%3Awandb/X",
    "/Store",
    "/Show/The-Load-Balancer",
    "/Events",
    "/Resume",
    "/EN/blog",
    "/en/Blog",
    "/EN/Show/OpenGraph-Image",
    "/en/blog/og/AI-SDK",
    "/en/blog/AI-SDK.md",
    "/Assets/Foo.webp",
    "/Fonts/Pretendard-LICENSE.txt",
    "/_Next/static/ChunkA.js",
    "/API/Search",
  ])("matches %s for canonical locale or case-folding handling", (path) => {
    expect(doesMatch(path)).toBe(true);
  });
});
