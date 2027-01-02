import { cacheLife } from "next/cache";

import { getBaseUrl } from "@/shared/env";
import { routing } from "@/shared/i18n/routing";
import { getSiteDescription, siteConfig } from "@/shared/site-config";
import { getLocalizedPosts } from "@/shared/source";
import { getLocalizedPath } from "@/shared/utils/metadata";

type Locale = (typeof routing.locales)[number];

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

function escapeXml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

async function generateRssFeed(locale: Locale): Promise<string> {
  "use cache";
  cacheLife("max");

  const baseUrl = getBaseUrl();
  const posts = getLocalizedPosts(locale);

  const sortedPosts = posts
    .filter((post) => !(post.data.draft || post.data.hidden))
    .toSorted(
      (a, b) => b.data.published.getTime() - a.data.published.getTime()
    );

  const items = sortedPosts
    .map((post) => {
      const title = escapeXml(post.data.title ?? "Untitled");
      const link = escapeXml(`${baseUrl}${post.url}`);
      const description = escapeXml(post.data.description ?? "");
      const pubDate = post.data.published.toUTCString();
      // Feed readers key items by guid: keep the historical always-prefixed
      // form so switching Korean links to /blog/... does not re-announce posts.
      const guid = escapeXml(
        `${baseUrl}/${locale}/blog/${post.slugs.join("/")}`
      );

      return `    <item>
      <title>${title}</title>
      <link>${link}</link>
      <description>${description}</description>
      <pubDate>${pubDate}</pubDate>
      <guid isPermaLink="true">${guid}</guid>
    </item>`;
    })
    .join("\n");

  const langCodeMap: Record<Locale, string> = {
    en: "en-US",
    ja: "ja-JP",
    ko: "ko-KR",
  };
  const langCode = langCodeMap[locale];
  const lastBuildDate =
    sortedPosts[0]?.data.published.toUTCString() ?? new Date(0).toUTCString();

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(siteConfig.title)}</title>
    <link>${escapeXml(baseUrl)}</link>
    <description>${escapeXml(getSiteDescription(locale))}</description>
    <language>${langCode}</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    <atom:link href="${escapeXml(`${baseUrl}${getLocalizedPath(locale, "/blog/rss.xml")}`)}" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>`;
  // `"use cache"` requires async; feed assembly is sync.
  return await Promise.resolve(xml);
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: string }> }
) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as Locale)) {
    return new Response("Not Found", { status: 404 });
  }

  const feed = await generateRssFeed(locale as Locale);

  return new Response(feed, {
    headers: {
      "Cache-Control":
        "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000",
      "Content-Type": "application/rss+xml; charset=utf-8",
    },
  });
}
