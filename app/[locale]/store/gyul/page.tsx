import type { Metadata } from "next";
import { createTranslator } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { GyulArchiveLookup } from "@/components/gyul-archive-lookup";
import { GyulProductCustomizer } from "@/components/gyul-product-customizer";
import { JsonLd } from "@/components/json-ld";
import { StoreCtaLink } from "@/components/store-cta-link";
import { GYUL_EDITIONS, getDefaultGyulSpin } from "@/shared/gyul-archive";
import { getCachedMessages } from "@/shared/i18n/messages-cache";
import { Link } from "@/shared/i18n/navigation";
import type { FaqEntry } from "@/shared/product-schema";
import {
  buildProductDetailJsonLd,
  getProductKeywords,
} from "@/shared/product-schema";
import { getProduct, STORE_BRAND } from "@/shared/products";
import { buildTrackedSmartStoreUrl } from "@/shared/smartstore-url";
import { formatDateLong } from "@/shared/utils/date";
import { createMetadata, resolveLocale } from "@/shared/utils/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const [rawLocale, t] = await Promise.all([
    getLocale(),
    getTranslations("products"),
  ]);
  const locale = resolveLocale(rawLocale);
  const product = getProduct("gyul");

  return createMetadata({
    description: t("items.gyul.description"),
    image: product?.preview
      ? {
          alt: t("items.gyul.displayName"),
          url: product.preview.image,
        }
      : undefined,
    keywords: getProductKeywords("gyul", locale),
    locale,
    path: "/store/gyul",
    title: t("items.gyul.seoTitle"),
  });
}

export default async function Page(props: PageProps<"/[locale]/store/gyul">) {
  const { locale: routeLocale } = await props.params;
  const locale = resolveLocale(routeLocale);
  const messages = await getCachedMessages(locale);
  const tProducts = createTranslator({
    locale,
    messages,
    namespace: "products",
  });
  const tArchive = createTranslator({
    locale,
    messages,
    namespace: "gyulArchive",
  });

  const product = getProduct("gyul");
  const gyulProduct = product?.customizer === "gyul" ? product : undefined;
  const availableEditions = GYUL_EDITIONS.map((entry) => entry.edition);
  const spins = {
    lighter: getDefaultGyulSpin("lighter"),
    sleeve: getDefaultGyulSpin("sleeve"),
  };

  const detailLines = (
    gyulProduct?.details ?? (["size", "fit", "release", "edition"] as const)
  ).map((detail) => tProducts(`items.gyul.details.${detail}`));

  const gyulFaqs: readonly FaqEntry[] = [
    {
      answer: tProducts("items.gyul.faq.a1"),
      question: tProducts("items.gyul.faq.q1"),
    },
    {
      answer: tProducts("items.gyul.faq.a2"),
      question: tProducts("items.gyul.faq.q2"),
    },
    {
      answer: tProducts("items.gyul.faq.a3"),
      question: tProducts("items.gyul.faq.q3"),
    },
    {
      answer: tProducts("items.gyul.faq.a4"),
      question: tProducts("items.gyul.faq.q4"),
    },
  ];

  const gyulJsonLd = product
    ? buildProductDetailJsonLd({
        alternateNames: [
          "결 / GYUL",
          "피터메이드 결 라이터 케이스",
          "PETERMADE GYUL Lighter Case",
          "BIC 슬림 라이터 케이스",
        ],
        colorNames: ["Iron Gray Metallic"],
        description: tProducts("items.gyul.description"),
        displayName: tProducts("items.gyul.displayName"),
        faqs: gyulFaqs,
        homeLabel: "minpeter",
        locale,
        product,
        productsLabel: tProducts("title"),
      })
    : null;

  const intro = (
    <header className="store-product-heading store-stand-heading">
      <div className="flex items-baseline justify-between gap-4">
        <h1>{tArchive("title")}</h1>
        <span className="store-label shrink-0">
          {tProducts("items.gyul.license")}
        </span>
      </div>
      <p className="store-label text-muted-foreground">
        {tProducts("items.gyul.variant")}
      </p>
      <p className="store-prose mt-1">{tProducts("items.gyul.intro")}</p>
    </header>
  );

  const actions = (
    <div className="store-actions store-actions-single">
      {product?.storeChannel?.href ? (
        <StoreCtaLink
          href={product.storeChannel.href}
          intent="notify"
          productSlug="gyul"
        >
          {tProducts("naverSmartStoreNotify")}
        </StoreCtaLink>
      ) : null}
      <a className="store-button store-label" href="#archive">
        {tArchive("jumpToArchive")}
      </a>
    </div>
  );

  const specs = (
    <ul className="store-prose store-details">
      {detailLines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );

  const customizerCopy = {
    detailsLabel: tProducts("standCustomization.detailsLabel"),
    loadError: tProducts("standCustomization.loadError"),
    loading: tProducts("standCustomization.loading"),
    mediaLabel: tProducts("mediaLabel", { product: "결 / GYUL" }),
    partial: tProducts("standCustomization.partial"),
    ready: tProducts("standCustomization.ready"),
    retry: tProducts("standCustomization.retry"),
    spinLighter: tProducts("gyulCustomization.lighterPreviewLabel"),
    spinSleeve: tProducts("gyulCustomization.sleevePreviewLabel"),
    viewLabel: tProducts("gyulCustomization.viewLabel"),
    views: {
      lighter: tProducts("gyulCustomization.views.lighter"),
      sleeve: tProducts("gyulCustomization.views.sleeve"),
    },
  };

  return (
    <article
      className="store-product gyul-product-page"
      data-testid="gyul-archive-page"
    >
      {gyulJsonLd ? <JsonLd data={gyulJsonLd} /> : null}

      <Suspense
        fallback={
          <div className="store-customizer store-customizer-minimal">
            <div className="store-custom-visual">
              <div className="store-media-stage" />
            </div>
            <div className="store-custom-sidebar store-stand-sidebar">
              {intro}
              {actions}
            </div>
          </div>
        }
      >
        <GyulProductCustomizer
          actions={actions}
          copy={customizerCopy}
          details={specs}
          intro={intro}
          spins={spins}
        />
      </Suspense>

      <section
        aria-labelledby="gyul-archive-heading"
        className="gyul-archive-band"
        id="archive"
      >
        <header className="gyul-archive-hero">
          <div className="gyul-archive-heading">
            <p className="store-label text-muted-foreground">
              {tArchive("kicker")}
            </p>
            <h2 id="gyul-archive-heading">{tArchive("archiveSectionTitle")}</h2>
            <p className="store-prose">{tArchive("intro")}</p>
          </div>

          <div className="gyul-archive-lookup-wrap">
            <p className="store-label text-muted-foreground">
              {tArchive("lookupHeading")}
            </p>
            <GyulArchiveLookup
              availableEditions={availableEditions}
              copy={{
                buttonLabel: tArchive("lookupButton"),
                inputLabel: tArchive("lookupHeading"),
                notFound: tArchive("lookupNotFound"),
                placeholder: tArchive("lookupPlaceholder"),
              }}
            />
          </div>
        </header>

        <div className="gyul-registry">
          <div className="gyul-registry-bar">
            <h3 className="store-label">{tArchive("registryHeading")}</h3>
            <span className="store-label text-muted-foreground">
              {tArchive("editionCount", {
                count: String(GYUL_EDITIONS.length),
              })}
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
                    alt={tArchive("cardFrontAlt", { edition: edition.edition })}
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
                      {tArchive(`status.${edition.status}`)}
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
        </div>
      </section>

      <section
        aria-label={tProducts("overviewLabel")}
        className="store-aeo-section"
        data-testid="product-documentation"
      >
        <div className="store-aeo-grid">
          <div className="store-aeo-block">
            <h2 className="store-label">{tProducts("overviewLabel")}</h2>
            <p className="store-prose">{tProducts("items.gyul.overview")}</p>
            <p className="store-label text-muted-foreground">
              {tProducts("brandName")} ·{" "}
              <a
                className="store-aeo-link"
                href={buildTrackedSmartStoreUrl(
                  STORE_BRAND.smartStoreUrl,
                  "gyul-overview-link"
                )}
                rel="noopener"
                target="_blank"
              >
                {tProducts("catalogStoreLink")}
              </a>
            </p>
          </div>

          <div className="store-aeo-block">
            <h2 className="store-label">{tProducts("specsLabel")}</h2>
            <ul className="store-prose store-details">
              {detailLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <h3 className="store-label">{tProducts("colorsLabel")}</h3>
            <p className="store-prose">
              {tProducts("items.gyul.colorAvailabilityNote")}
            </p>
          </div>
        </div>

        <div className="store-aeo-faq">
          <h2 className="store-label">{tProducts("faqLabel")}</h2>
          <div className="store-aeo-faq-list">
            {gyulFaqs.map((faq) => (
              <details className="store-aeo-faq-item" key={faq.question}>
                <summary className="store-prose">{faq.question}</summary>
                <p className="store-prose">{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </article>
  );
}
