import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";

import {
  LOCALE_COOKIE_MAX_AGE_SECONDS,
  LOCALE_COOKIE_NAME,
  routing,
} from "./shared/i18n/routing";

const exclusions = ["/_next/", "/.", "/api/"];
const publicAssetPrefixes = ["/assets/", "/fonts/"];
const metadataImageSuffixes = ["/opengraph-image", "/twitter-image"];
const publicAssetPaths = new Set([
  "/e7a4b9c2d1f8403e9a5c7b2d6f1e8a34.txt",
  "/favicon.ico",
  "/llms-full.txt",
  "/llms.txt",
  "/naver025f52a0ef0dd226840aebf74746b8bd.html",
  "/naver2d846b9f797451003a82b4505217b4c0.html",
  "/robots.txt",
  "/sitemap.xml",
]);

const isMetadataImagePath = (path: string) =>
  metadataImageSuffixes.some(
    (suffix) =>
      path.endsWith(suffix) &&
      routing.locales.some((locale) => path.startsWith(`/${locale}/`))
  );

export const shouldExclude = (path: string) =>
  exclusions.some((p) => path.startsWith(p)) ||
  publicAssetPrefixes.some((p) => path.startsWith(p)) ||
  isMetadataImagePath(path) ||
  publicAssetPaths.has(path);

// Locale detection (cookie, then Accept-Language) runs only for a real page
// load of the site root `/`. Every other URL renders in the locale it names
// (unprefixed = Korean), so:
// - client-router fetches never get a cross-locale redirect, which would hand
//   the router a different root layout to soft-merge into the current page;
// - Back after a language switch returns to the Korean page instead of being
//   bounced to the saved locale again;
// - a shared Korean link always opens in Korean.
const handleDetecting = createMiddleware(routing);
// Only page loads of `/` and of locale-prefixed URLs (the language selector's
// targets) update the saved preference; every other visit leaves it untouched.
const handleUrlLocale = createMiddleware({
  ...routing,
  localeCookie: false,
  localeDetection: false,
});

/**
 * App Router navigations and prefetches are `fetch()` calls (`Sec-Fetch-Dest:
 * empty`) carrying the `RSC` header. Next strips router headers before Proxy
 * runs on some paths, so the fetch destination is the reliable signal;
 * images, scripts and iframes keep document locale handling.
 */
export const isRouterFetch = (request: NextRequest) =>
  request.headers.get("sec-fetch-dest") === "empty" ||
  request.headers.get("rsc") === "1";

/**
 * Page loads of the bare site root pick a locale from the visitor's
 * preference; page loads of the language-switch targets (`/ko/...`, `/en/...`)
 * record it. Everything else renders the URL's own locale untouched.
 */
export const shouldDetectLocale = (request: NextRequest) =>
  !isRouterFetch(request) &&
  (request.nextUrl.pathname === "/" ||
    routing.locales.some(
      (locale) =>
        request.nextUrl.pathname === `/${locale}` ||
        request.nextUrl.pathname.startsWith(`/${locale}/`)
    ));

/** An uppercase ASCII letter that is not part of a `%XX` escape. */
const UPPERCASE_OUTSIDE_ESCAPES = /(?<percentEscape>%[0-9A-Fa-f]{2})|[A-Z]/gu;

/** Lowercases path letters while preserving percent-escapes such as `%3A`. */
export const foldPathCase = (path: string) =>
  path.replace(
    UPPERCASE_OUTSIDE_ESCAPES,
    (match, percentEscape?: string) => percentEscape ?? match.toLowerCase()
  );

const caseSensitivePrefixes = [...exclusions, ...publicAssetPrefixes];
const defaultLocaleRoot = `/${routing.defaultLocale}`;

const isHttpsRequest = (request: NextRequest) =>
  request.nextUrl.protocol === "https:" ||
  request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https";

const setLocaleCookie = (
  response: NextResponse,
  locale: string,
  secure: boolean
) => {
  response.cookies.set(LOCALE_COOKIE_NAME, locale, {
    maxAge: LOCALE_COOKIE_MAX_AGE_SECONDS,
    path: "/",
    sameSite: "lax",
    secure,
  });
};

const normalizeLocaleCookieSecurity = (
  request: NextRequest,
  response: NextResponse
) => {
  if (isHttpsRequest(request)) {
    return response;
  }
  const cookie = response.cookies.get(LOCALE_COOKIE_NAME);
  if (cookie) {
    setLocaleCookie(response, cookie.value, false);
  }
  return response;
};

/**
 * Canonicalizes path casing while preserving case-sensitive asset/exclusion
 * suffixes (e.g. `/Fonts/Pretendard-LICENSE.txt` -> `/fonts/Pretendard-LICENSE.txt`).
 */
export const canonicalizePathCase = (path: string) => {
  const lower = path.toLowerCase();
  const matchedPrefix = caseSensitivePrefixes.find((prefix) =>
    lower.startsWith(prefix)
  );
  if (matchedPrefix) {
    return `${matchedPrefix}${path.slice(matchedPrefix.length)}`;
  }
  return foldPathCase(path);
};

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Routes are lowercase; fold `/Blog`, `/EN/blog` or `/EN/Show/OpenGraph-Image`
  // onto one canonical URL before any exclusion. Case-sensitive static/API
  // prefixes only fold the prefix so on-disk filenames stay intact, and
  // percent-escapes are kept verbatim so `%3A` slugs and Hangul stay exact.
  const folded = canonicalizePathCase(pathname);
  if (folded !== pathname) {
    const url = request.nextUrl.clone();
    url.pathname = folded;
    return NextResponse.redirect(url, 308);
  }

  if (shouldExclude(pathname)) {
    return NextResponse.next();
  }

  // An explicit switch to the default-locale root (`/ko`) without an existing
  // locale cookie cannot rely on a 307 to `/`: cookie-blocked browsers drop
  // the new cookie and get bounced back to `Accept-Language` on `/`. Serve the
  // Korean root directly and still emit the preference cookie for browsers that
  // do accept it.
  if (
    pathname === defaultLocaleRoot &&
    !isRouterFetch(request) &&
    !request.cookies.has(LOCALE_COOKIE_NAME)
  ) {
    const response = NextResponse.next();
    setLocaleCookie(response, routing.defaultLocale, isHttpsRequest(request));
    return response;
  }

  if (shouldDetectLocale(request)) {
    return normalizeLocaleCookieSecurity(request, handleDetecting(request));
  }

  return handleUrlLocale(request);
}

export const config = {
  // Narrow proxy invocations so Vercel only wakes Node.js Fluid Compute when
  // routing actually requires case-folding, locale detection, or cookie sync:
  // 1. `/` only runs on real document loads (RSC/prefetch hits beforeFiles -> /ko).
  // 2. Lowercase `/en` and `/ja` pages only run on document loads when the
  //    visitor does not already carry that locale cookie (and never for OG/RSS/md).
  // 3. All other unmatched paths (e.g. `/ko/...`, uppercase URLs, unknown paths)
  //    still run, while static assets, metadata images, and lowercase unprefixed
  //    Korean routes handled by `next.config.mts` `beforeFiles` bypass proxy.
  matcher: [
    {
      missing: [
        { key: "rsc", type: "header" },
        { key: "next-router-prefetch", type: "header" },
        { key: "sec-fetch-dest", type: "header", value: "empty" },
      ],
      source: "/",
    },
    {
      missing: [
        { key: "rsc", type: "header" },
        { key: "next-router-prefetch", type: "header" },
        { key: "sec-fetch-dest", type: "header", value: "empty" },
        { key: "MINPETER-LOCATE", type: "cookie", value: "en" },
      ],
      source:
        "/en((?:/(?!(?:(?:[^A-Z%]|%[0-9A-Fa-f]{2})+/)?(?:opengraph-image|twitter-image)$|blog/og/(?:[^A-Z%]|%[0-9A-Fa-f]{2})+$|og/not-found$|blog/rss\\.xml$|blog/(?:[^A-Z%]|%[0-9A-Fa-f]{2})+\\.md$)(?:[^A-Z%]|%[0-9A-Fa-f]{2})+)?)",
    },
    {
      missing: [
        { key: "rsc", type: "header" },
        { key: "next-router-prefetch", type: "header" },
        { key: "sec-fetch-dest", type: "header", value: "empty" },
        { key: "MINPETER-LOCATE", type: "cookie", value: "ja" },
      ],
      source:
        "/ja((?:/(?!(?:(?:[^A-Z%]|%[0-9A-Fa-f]{2})+/)?(?:opengraph-image|twitter-image)$|blog/og/(?:[^A-Z%]|%[0-9A-Fa-f]{2})+$|og/not-found$|blog/rss\\.xml$|blog/(?:[^A-Z%]|%[0-9A-Fa-f]{2})+\\.md$)(?:[^A-Z%]|%[0-9A-Fa-f]{2})+)?)",
    },
    "/((?!$|_next/|_vercel/|api/|assets/|fonts/|\\.|(?:ko|en|ja)/(?:(?:[^A-Z%]|%[0-9A-Fa-f]{2})+/)?(?:opengraph-image|twitter-image)$|(?:en|ja)/(?:blog/og/(?:[^A-Z%]|%[0-9A-Fa-f]{2})+$|og/not-found$|blog/rss\\.xml$|blog/(?:[^A-Z%]|%[0-9A-Fa-f]{2})+\\.md$)|(?:en|ja)(?:/(?:[^A-Z%]|%[0-9A-Fa-f]{2})*)?$|(?:blog|store|show)(?:/(?:[^A-Z%]|%[0-9A-Fa-f]{2})*)?$|events(?:/opengraph-image)?$|resume(?:/opengraph-image)?$|og/not-found$|opengraph-image$|73e3da8fa7a397e7b1bc36efabb2cbb265524a75d7d5e6d1620b9e10e694257(?:/opengraph-image)?$|(?:favicon\\.ico|robots\\.txt|sitemap(?:-[^/]+)?\\.xml|llms(?:-full)?\\.txt|e7a4b9c2d1f8403e9a5c7b2d6f1e8a34\\.txt|naver025f52a0ef0dd226840aebf74746b8bd\\.html|naver2d846b9f797451003a82b4505217b4c0\\.html|apple-touch-icon[^/]*\\.png|site\\.webmanifest|manifest\\.json|browserconfig\\.xml|ads\\.txt)$|.*\\.php$).*)",
  ],
};
