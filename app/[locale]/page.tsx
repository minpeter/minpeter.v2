import { useLocale, useTranslations } from "next-intl";
import { Suspense } from "react";

import { JsonLd } from "@/components/json-ld";
import { SiteNav } from "@/components/site-nav";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/shared/i18n/navigation";
import { buildHomeJsonLd } from "@/shared/product-schema";
import { STORE_BRAND } from "@/shared/products";
import { SOCIAL_LINKS } from "@/shared/social-links";
import { resolveLocale } from "@/shared/utils/metadata";

import { RecentPosts } from "./recent-posts";

const SECTIONS = [
  {
    descriptionKey: "sections.developmentNotes.description",
    href: "/blog",
    titleKey: "sections.developmentNotes.title",
  },
  {
    descriptionKey: "sections.products.description",
    href: "/products",
    titleKey: "sections.products.title",
  },
  {
    descriptionKey: "sections.interactiveExperiments.description",
    href: "/show",
    titleKey: "sections.interactiveExperiments.title",
  },
  {
    descriptionKey: "sections.events.description",
    href: "/events",
    titleKey: "sections.events.title",
  },
  {
    descriptionKey: "sections.resume.description",
    href: "/resume",
    titleKey: "sections.resume.title",
  },
] as const;

const HOME_SOCIAL_LINKS = [
  ...SOCIAL_LINKS,
  {
    href: STORE_BRAND.smartStoreUrl,
    label: "PETERMADE",
    slug: "/minpeter",
  },
] as const;

const RECENT_POST_SLOTS = ["recent-1", "recent-2", "recent-3"] as const;

function RecentPostsFallback() {
  return (
    <section aria-busy="true" className="mt-11">
      <div className="mb-4 flex items-baseline justify-between">
        <Skeleton className="h-3 w-16 rounded-sm" />
        <Skeleton className="h-3 w-12 rounded-sm" />
      </div>
      <ul className="post-rows post-rows-flush">
        {RECENT_POST_SLOTS.map((slot) => (
          <li key={slot}>
            <div className="post-row">
              <div className="post-row-text w-3/4">
                <Skeleton className="h-4 w-4/5 rounded-sm" />
                <Skeleton className="h-3 w-full rounded-sm" />
              </div>
              <Skeleton className="h-3 w-16 shrink-0 rounded-sm" />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Page() {
  const locale = resolveLocale(useLocale());
  const t = useTranslations();

  return (
    <section
      className="site-page home-page flex flex-1 flex-col pb-12"
      data-testid="home-page"
    >
      <JsonLd data={buildHomeJsonLd(locale, t("home.introduction"))} />
      <header className="mb-10">
        <SiteNav
          className="mb-6"
          home={{ href: "/", label: t("home.homeLabel") }}
          navigationLabel={t("common.siteNavigation")}
        />
        <h1 className="text-base leading-tight tracking-tight">
          <span className="text-foreground font-semibold">MINPETER</span>
          <span className="text-muted-foreground"> — {t("home.role")}</span>
        </h1>
        <p className="text-foreground/85 mt-4 max-w-md text-sm leading-snug">
          {t("home.introduction")}
        </p>
      </header>

      <nav aria-label={t("home.exploreLabel")} className="home-links">
        {SECTIONS.map(({ descriptionKey, href, titleKey }) => (
          <Link
            className="home-link"
            data-testid={`home-link-${href.slice(1)}`}
            href={href}
            key={href}
            // Runtime prefetch only where destination has `"use cache"` data
            // (blog list). Default Partial Prefetching already warms App Shell.
            // See: next-partial-prefetching-adoption step 5 / runtime-prefetching.
            prefetch={href === "/blog" ? true : undefined}
          >
            <span className="home-link-title">{t(`home.${titleKey}`)}</span>
            <span className="home-link-description">
              {t(`home.${descriptionKey}`)}
            </span>
          </Link>
        ))}
      </nav>

      <Suspense fallback={<RecentPostsFallback />}>
        <RecentPosts />
      </Suspense>

      <section aria-labelledby="connect-title" className="mt-11">
        <h2 className="home-section-label mb-5" id="connect-title">
          {t("home.socialTitle")}
        </h2>
        <nav aria-label={t("home.socialLabel")} className="home-social-links">
          {HOME_SOCIAL_LINKS.map(({ href, label, slug }) => (
            <a
              className="home-social-link tap-target"
              href={href}
              key={href}
              rel="noreferrer"
              target="_blank"
            >
              <span>{label}</span>
              <span className="text-muted-foreground">{slug}</span>
            </a>
          ))}
        </nav>
      </section>
    </section>
  );
}
