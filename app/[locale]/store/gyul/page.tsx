import type { Metadata } from "next";
import { createTranslator } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";

import { GyulArchiveLookup } from "@/components/gyul-archive-lookup";
import { GYUL_EDITIONS } from "@/shared/gyul-archive";
import { getCachedMessages } from "@/shared/i18n/messages-cache";
import { Link } from "@/shared/i18n/navigation";
import { STORE_BRAND } from "@/shared/products";
import { buildTrackedSmartStoreUrl } from "@/shared/smartstore-url";
import { formatDateLong } from "@/shared/utils/date";
import { createMetadata, resolveLocale } from "@/shared/utils/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const [rawLocale, t] = await Promise.all([
    getLocale(),
    getTranslations("gyulArchive"),
  ]);
  const locale = resolveLocale(rawLocale);
  const [featured] = GYUL_EDITIONS;

  return createMetadata({
    description: t("description"),
    image: featured
      ? {
          alt: t("seoTitle"),
          url: featured.assets.og,
        }
      : undefined,
    locale,
    path: "/store/gyul",
    title: t("seoTitle"),
  });
}

export default async function Page(props: PageProps<"/[locale]/store/gyul">) {
  const { locale: routeLocale } = await props.params;
  const locale = resolveLocale(routeLocale);
  const messages = await getCachedMessages(locale);
  const t = createTranslator({ locale, messages, namespace: "gyulArchive" });

  const availableEditions = GYUL_EDITIONS.map((entry) => entry.edition);

  return (
    <article className="gyul-archive-page" data-testid="gyul-archive-page">
      <header className="gyul-archive-hero">
        <div className="gyul-archive-heading">
          <p className="store-label text-muted-foreground">{t("kicker")}</p>
          <h1>{t("title")}</h1>
          <p className="store-prose">{t("intro")}</p>
        </div>

        <div className="gyul-archive-lookup-wrap">
          <p className="store-label text-muted-foreground">
            {t("lookupHeading")}
          </p>
          <GyulArchiveLookup
            availableEditions={availableEditions}
            copy={{
              buttonLabel: t("lookupButton"),
              inputLabel: t("lookupHeading"),
              notFound: t("lookupNotFound"),
              placeholder: t("lookupPlaceholder"),
            }}
          />
        </div>
      </header>

      <section
        aria-labelledby="gyul-editions-heading"
        className="gyul-registry"
      >
        <div className="gyul-registry-bar">
          <h2 className="store-label" id="gyul-editions-heading">
            {t("registryHeading")}
          </h2>
          <span className="store-label text-muted-foreground">
            {t("editionCount", { count: String(GYUL_EDITIONS.length) })}
          </span>
        </div>

        <div className="gyul-edition-grid">
          {GYUL_EDITIONS.map((edition) => (
            <Link
              className="gyul-edition-tile"
              data-testid={`gyul-edition-link-${edition.edition}`}
              href={`/store/gyul/${edition.edition}` as never}
              key={edition.edition}
              prefetch
            >
              <div className="gyul-edition-media">
                {/* biome-ignore lint/performance/noImgElement: Static trimmed WebP cards swap cleanly on hover without Next image wrapper overhead. */}
                <img
                  alt={t("cardFrontAlt", { edition: edition.edition })}
                  className="gyul-edition-img gyul-edition-img-front"
                  decoding="async"
                  height={1000}
                  src={edition.assets.frontWebp}
                  width={1000}
                />
                {/* biome-ignore lint/performance/noImgElement: Hover-revealed 360-degree contour unwrap card back. */}
                <img
                  alt=""
                  aria-hidden="true"
                  className="gyul-edition-img gyul-edition-img-back"
                  decoding="async"
                  height={1000}
                  loading="lazy"
                  src={edition.assets.backWebp}
                  width={1000}
                />
              </div>

              <div className="gyul-edition-meta">
                <div className="gyul-edition-meta-top">
                  <span className="gyul-edition-number store-label">
                    #{edition.edition}
                  </span>
                  <span className="gyul-edition-status store-label">
                    {t(`status.${edition.status}`)}
                  </span>
                </div>
                <div className="gyul-edition-meta-sub store-label">
                  <span>
                    {edition.code} / SEED {edition.seed}
                  </span>
                  <span>{formatDateLong(edition.issuedAt)}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <footer className="gyul-archive-footer">
        <Link className="store-aeo-link store-label" href="/store">
          {t("backToStore")}
        </Link>
        <a
          className="store-aeo-link store-label"
          href={buildTrackedSmartStoreUrl(
            STORE_BRAND.smartStoreUrl,
            "gyul-archive-store-link"
          )}
          rel="noopener"
          target="_blank"
        >
          {t("smartStoreLink")}
        </a>
      </footer>
    </article>
  );
}
