import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { preload } from "react-dom";

import ExternalRedirect from "@/components/external-redirect";
import Header from "@/components/header";
import { JsonLd } from "@/components/json-ld";
import { MachineTranslationNotice } from "@/components/machine-translation-notice";
import type { PullRequestProps } from "@/components/mdx/pull-request";
import { PullRequest } from "@/components/mdx/pull-request";
import type { TweetProps } from "@/components/mdx/tweet";
import { Tweet } from "@/components/mdx/tweet";
import { PretendardFontLoader } from "@/components/pretendard-font-loader";
import { buildBlogPostJsonLd } from "@/shared/product-schema";
import { siteConfig } from "@/shared/site-config";
import {
  getLocalizedPost,
  getLocalizedPosts,
  getPostLocales,
} from "@/shared/source";
import styles from "@/shared/styles/stagger-fade-in.module.css";
import { formatDateLong } from "@/shared/utils/date";
import {
  createMetadata,
  createNotFoundMetadata,
  getLocalizedPath,
  resolveLocale,
} from "@/shared/utils/metadata";
import { cn } from "@/shared/utils/tailwind";

import Loading from "./loading";
import { createBlogMdxComponents } from "./mdx-components";
import { PostFooter } from "./post-footer";
import { PostToc } from "./post-toc";

// Unlisted params must finish rendering before the response starts, so
// `notFound()` yields a real HTTP 404 instead of a streamed soft 404.
export const ensureStatic = "navigation";

export function generateStaticParams({
  params,
}: {
  params: { locale: string; slug: string[] };
}) {
  const { locale } = params;
  // Untranslated posts are not prerendered under other locales (they 404).
  return getLocalizedPosts(locale).map((page) => ({ slug: page.slugs }));
}

export async function generateMetadata(
  props: PageProps<"/[locale]/blog/[...slug]">
) {
  const { slug } = await props.params;
  const [locale, t] = await Promise.all([getLocale(), getTranslations()]);
  const page = getLocalizedPost(slug, locale);
  if (!page) {
    return createNotFoundMetadata({
      description: t("notFound.description"),
      locale,
    });
  }

  const slugPath = page.slugs.join("/");
  const title = page.data.title ?? siteConfig.title;

  return createMetadata({
    article: {
      authors: [siteConfig.author],
      modifiedTime: page.data.lastModified
        ? new Date(page.data.lastModified).toISOString()
        : undefined,
      publishedTime: new Date(page.data.published).toISOString(),
      tags: page.data.tags,
    },
    description: page.data.description,
    image: {
      alt: title,
      url: getLocalizedPath(locale, `/blog/og/${slugPath}`),
    },
    keywords:
      page.data.tags && page.data.tags.length > 0 ? page.data.tags : undefined,
    // hreflang lists only editions that exist; a Korean-only post lists just
    // itself (ko + x-default).
    languages: getPostLocales(page.slugs),
    locale,
    path: `/blog/${slugPath}`,
    title,
  });
}

async function LocalizedBlogTweet(props: TweetProps) {
  const t = await getTranslations("mdx");
  return (
    <Tweet
      labels={{
        archived: t("tweetArchived"),
        deleted: t("tweetDeleted"),
        onX: t("onX"),
        replyingTo: t("replyingTo"),
        unavailable: t("tweetUnavailable"),
      }}
      {...props}
    />
  );
}

async function LocalizedBlogPullRequest(props: PullRequestProps) {
  const t = await getTranslations("mdx");
  return (
    <PullRequest
      labels={{
        onGitHub: t("onGitHub"),
      }}
      {...props}
    />
  );
}

/** Exported for unit tests; page wraps this in Suspense for the soft-nav shell. */
export async function PostBody({
  params,
}: {
  params: Promise<{ locale: string; slug: string[] }>;
}) {
  const { locale: routeLocale, slug } = await params;
  const locale = (await getLocale()) || routeLocale;
  const post = getLocalizedPost(slug, locale);

  if (!post) {
    notFound();
  }

  if (locale === "ko") {
    preload("/fonts/pretendard.css", { as: "style" });
  }

  const t = await getTranslations();

  if (post.data.external_url) {
    return (
      <section
        className={cn(
          styles.stagger_container,
          styles.post,
          "blog-post-page flex flex-1 flex-col pt-16 sm:pt-22"
        )}
        data-testid="blog-post-shell"
      >
        {locale === "ko" ? <PretendardFontLoader /> : null}
        <Header
          link={{ href: "/blog", text: t("backToBlog") }}
          title={post.data.title}
        />
        <ExternalRedirect url={post.data.external_url} />
      </section>
    );
  }

  const { body: MDX, toc } = await post.data.load();
  const blogMdxComponents = createBlogMdxComponents({
    pullRequestComponent: LocalizedBlogPullRequest,
    socialLinkLabels: {
      github: t("mdx.onGitHub"),
      linkedin: t("mdx.onLinkedIn"),
      threads: t("mdx.onThreads"),
      x: t("mdx.onX"),
    },
    tableLabel: t("mdx.table"),
    tweetComponent: LocalizedBlogTweet,
  });
  const resolvedLocale = resolveLocale(locale);
  const slugPath = post.slugs.join("/");
  const blogJsonLd = buildBlogPostJsonLd({
    blogLabel: t("blogPageTitle"),
    dateModified: post.data.lastModified
      ? new Date(post.data.lastModified).toISOString()
      : undefined,
    datePublished: new Date(post.data.published).toISOString(),
    description: post.data.description,
    homeLabel: "minpeter",
    imageUrl: getLocalizedPath(resolvedLocale, `/blog/og/${slugPath}`),
    locale: resolvedLocale,
    slugPath,
    tags: post.data.tags,
    title: post.data.title ?? siteConfig.title,
  });

  return (
    <section
      className={cn(
        styles.stagger_container,
        styles.post,
        "blog-post-page pt-16 sm:pt-22"
      )}
      data-testid="blog-post-shell"
    >
      <JsonLd data={blogJsonLd} />
      {locale === "ko" ? <PretendardFontLoader /> : null}
      <Header
        description={formatDateLong(post.data.published)}
        link={{ href: "/blog", text: t("backToBlog") }}
        title={post.data.title}
        titleTransitionName={`blog-title-${post.url.replaceAll("/", "-")}`}
      />

      {post.data.machine_translated || post.data.ai_generated_by ? (
        <MachineTranslationNotice
          className="mx-auto mb-8 w-full max-w-2xl"
          generatedBy={post.data.ai_generated_by}
        />
      ) : null}

      <PostToc toc={toc} />
      <div className="prose mx-auto w-full max-w-2xl flex-1">
        <div data-blog-body="" data-testid="blog-post-content" lang={locale}>
          <MDX className="mdx" components={blogMdxComponents} />
        </div>
      </div>

      <PostFooter
        labels={{
          draft: t("draft"),
          draftedDate: t("draftedDate"),
          lastModifiedDate: t("lastModifiedDate"),
          publishedDate: t("publishedDate"),
        }}
        locale={locale}
        post={post}
      />
    </section>
  );
}

export default function Page(props: PageProps<"/[locale]/blog/[...slug]">) {
  // Keep the segment shell (loading.tsx) instant; stream URL-specific post body.
  return (
    <Suspense fallback={<Loading />}>
      <PostBody params={props.params} />
    </Suspense>
  );
}
