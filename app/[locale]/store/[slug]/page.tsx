import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createTranslator } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { JsonLd } from "@/components/json-ld";
import { Maru60ScrollCinema } from "@/components/maru60-scroll-cinema";
import { ProductCustomizer } from "@/components/product-customizer";
import { ProductCustomizerSkeleton } from "@/components/product-customizer-skeleton";
import { SkateboardStandCustomizer } from "@/components/skateboard-stand-customizer";
import { SkateboardStandCustomizerSkeleton } from "@/components/skateboard-stand-customizer-skeleton";
import { SkateboardStandScrollCinema } from "@/components/skateboard-stand-scroll-cinema";
import { SkateboardStandShowcase } from "@/components/skateboard-stand-showcase";
import { StoreCtaLink } from "@/components/store-cta-link";
import type { LocaleCode } from "@/shared/constants/locales";
import { getCachedMessages } from "@/shared/i18n/messages-cache";
import { Link } from "@/shared/i18n/navigation";
import type { FaqEntry } from "@/shared/product-schema";
import {
  buildProductDetailJsonLd,
  getProductKeywords,
} from "@/shared/product-schema";
import type { Product } from "@/shared/products";
import { getProduct, PRODUCTS, STORE_BRAND } from "@/shared/products";
import { STAND_COLOR_OPTIONS } from "@/shared/skateboard-stand";
import { buildTrackedSmartStoreUrl } from "@/shared/smartstore-url";
import {
  createMetadata,
  createNotFoundMetadata,
  resolveLocale,
} from "@/shared/utils/metadata";

// Unlisted params must finish rendering before the response starts, so
// `notFound()` yields a real HTTP 404 instead of a streamed soft 404.
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return PRODUCTS.filter((product) => product.slug !== "gyul").map(
    (product) => ({ slug: product.slug })
  );
}

export async function generateMetadata(
  props: PageProps<"/[locale]/store/[slug]">
): Promise<Metadata> {
  const { slug } = await props.params;
  const product = getProduct(slug);
  const [rawLocale, t, tRoot] = await Promise.all([
    getLocale(),
    getTranslations("products"),
    getTranslations(),
  ]);
  const locale = resolveLocale(rawLocale);

  if (!product) {
    return createNotFoundMetadata({
      description: tRoot("notFound.description"),
      locale,
    });
  }

  return createMetadata({
    description: t(`items.${product.key}.description`),
    image: product.preview && {
      alt: t(`items.${product.key}.displayName`),
      url: product.preview.image,
    },
    keywords: getProductKeywords(product.slug, locale),
    locale,
    path: `/store/${product.slug}`,
    title: t(`items.${product.key}.seoTitle`),
    video: product.preview?.video,
  });
}

function renderStoreChannelCta(
  storeChannel: Product["storeChannel"],
  productSlug: string,
  labels: { buy: string; notify: string; soon: string }
): ReactNode {
  if (!storeChannel) {
    return null;
  }
  if (storeChannel.href) {
    const intent = storeChannel.intent === "notify" ? "notify" : "buy";
    return (
      <StoreCtaLink
        href={storeChannel.href}
        intent={intent}
        productSlug={productSlug}
      >
        {intent === "notify" ? labels.notify : labels.buy}
      </StoreCtaLink>
    );
  }
  return (
    <button
      className="store-button store-label"
      data-disabled="true"
      data-store-cta
      data-testid="product-store-cta"
      disabled
      type="button"
    >
      {labels.soon}
    </button>
  );
}

function ProductStaticDocumentation({
  brandLabel,
  colorAvailabilityNote,
  colorNames,
  colorsLabel,
  details,
  faqLabel,
  faqs,
  guides,
  guidesLabel,
  overview,
  overviewLabel,
  specsLabel,
  storeLinkLabel,
}: {
  brandLabel: string;
  colorAvailabilityNote: string;
  colorNames?: readonly string[];
  colorsLabel: string;
  details: readonly string[];
  faqLabel: string;
  faqs: readonly FaqEntry[];
  guides?: readonly { href: string; title: string }[];
  guidesLabel?: string;
  overview: string;
  overviewLabel: string;
  specsLabel: string;
  storeLinkLabel: string;
}) {
  return (
    <section
      aria-label={overviewLabel}
      className="store-aeo-section"
      data-testid="product-documentation"
    >
      <div className="store-aeo-grid">
        <div className="store-aeo-block">
          <h2 className="store-label">{overviewLabel}</h2>
          <p className="store-prose">{overview}</p>
          <p className="store-label text-muted-foreground">
            {brandLabel} ·{" "}
            <a
              className="store-aeo-link"
              href={buildTrackedSmartStoreUrl(
                STORE_BRAND.smartStoreUrl,
                "product-overview-link"
              )}
              rel="noopener"
              target="_blank"
            >
              {storeLinkLabel}
            </a>
          </p>
          {guides && guides.length > 0 && guidesLabel ? (
            <div className="store-aeo-block mt-2">
              <h3 className="store-label">{guidesLabel}</h3>
              <ul className="store-prose store-details">
                {guides.map((guide) => (
                  <li key={guide.href}>
                    <Link className="store-aeo-link" href={guide.href}>
                      {guide.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="store-aeo-block">
          <h2 className="store-label">{specsLabel}</h2>
          <ul className="store-prose store-details">
            {details.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <h3 className="store-label">{colorsLabel}</h3>
          {colorNames && colorNames.length > 0 ? (
            <p className="store-prose">{colorNames.join(" · ")}</p>
          ) : null}
          <p className="store-prose">{colorAvailabilityNote}</p>
        </div>
      </div>

      <div className="store-aeo-faq">
        <h2 className="store-label">{faqLabel}</h2>
        <div className="store-aeo-faq-list">
          {faqs.map((faq) => (
            <details className="store-aeo-faq-item" key={faq.question}>
              <summary className="store-prose">{faq.question}</summary>
              <p className="store-prose">{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

async function ProductDetailContent({
  locale,
  product,
}: {
  locale: LocaleCode;
  product: Exclude<Product, { customizer: "gyul" }>;
}) {
  const messages = await getCachedMessages(locale);
  const t = createTranslator({ locale, messages, namespace: "products" });

  const storeChannelCta = renderStoreChannelCta(
    product.storeChannel,
    product.slug,
    {
      buy: t("naverSmartStore"),
      notify: t("naverSmartStoreNotify"),
      soon: t("naverSmartStoreSoon"),
    }
  );

  const labels = {
    media: t("mediaLabel", { product: product.name }),
    spin: t("spinLabel", { product: product.name }),
  };

  if (product.customizer === "skateboard-stand") {
    const standDetailLines = product.details.map((detail) =>
      t(`items.skateboardStand.details.${detail}`)
    );
    const standColorNames = STAND_COLOR_OPTIONS.map((option) =>
      t(`standCustomization.colorNames.${option.id}`)
    );
    const standFaqs: readonly FaqEntry[] = [
      {
        answer: t("items.skateboardStand.faq.a1"),
        question: t("items.skateboardStand.faq.q1"),
      },
      {
        answer: t("items.skateboardStand.faq.a2"),
        question: t("items.skateboardStand.faq.q2"),
      },
      {
        answer: t("items.skateboardStand.faq.a3"),
        question: t("items.skateboardStand.faq.q3"),
      },
      {
        answer: t("items.skateboardStand.faq.a4"),
        question: t("items.skateboardStand.faq.q4"),
      },
      {
        answer: t("items.skateboardStand.faq.a5"),
        question: t("items.skateboardStand.faq.q5"),
      },
      {
        answer: t("items.skateboardStand.faq.a6"),
        question: t("items.skateboardStand.faq.q6"),
      },
    ];
    const standJsonLd = buildProductDetailJsonLd({
      alternateNames: [
        product.name,
        "피터메이드 스케이트보드 거치대",
        "8인치 바닥 자립형 보드 스탠드",
        "무타공 스케이트보드 거치대",
      ],
      colorNames: standColorNames,
      description: t("items.skateboardStand.description"),
      displayName: t("items.skateboardStand.displayName"),
      faqs: standFaqs,
      homeLabel: "minpeter",
      locale,
      product,
      productsLabel: t("title"),
    });

    const standIntro = (
      <header className="store-product-heading store-stand-heading">
        <div className="flex items-baseline justify-between gap-4">
          <h1>{product.name.toUpperCase()}</h1>
          <span className="store-label shrink-0">
            {t("items.skateboardStand.license")}
          </span>
        </div>
        <p className="store-label text-muted-foreground">
          {t("items.skateboardStand.variant")}
        </p>
      </header>
    );
    const standActions = storeChannelCta ? (
      <div className="store-actions store-actions-single">
        {storeChannelCta}
      </div>
    ) : null;
    const standSpecs = (
      <ul className="store-prose store-details">
        {standDetailLines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    );

    return (
      <article className="store-product" data-testid="product-detail">
        <JsonLd data={standJsonLd} />
        {/* Keep localized content and below-fold sections in the static shell; only URL-dependent controls suspend. */}
        <Suspense
          fallback={
            <SkateboardStandCustomizerSkeleton
              actions={standActions}
              intro={standIntro}
            />
          }
        >
          <SkateboardStandCustomizer
            actions={standActions}
            details={standSpecs}
            intro={standIntro}
            labels={labels}
          />
        </Suspense>
        <SkateboardStandScrollCinema />
        <SkateboardStandShowcase />
        <ProductStaticDocumentation
          brandLabel={t("brandName")}
          colorAvailabilityNote={t(
            "items.skateboardStand.colorAvailabilityNote"
          )}
          colorNames={standColorNames}
          colorsLabel={t("colorsLabel")}
          details={standDetailLines}
          faqLabel={t("faqLabel")}
          faqs={standFaqs}
          guides={
            locale === "ko"
              ? [
                  {
                    href: "/blog/no-drill-skateboard-storage-guide",
                    title:
                      "자취방·원룸 벽 안 뚫고 스케이트보드 보관하는 4가지 방법 비교",
                  },
                  {
                    href: "/blog/skateboard-floor-stand-design-and-buying-guide",
                    title:
                      "8인치 스케이트보드 바닥 거치대 고르는 기준과 20° 자립 구조 설계기",
                  },
                ]
              : undefined
          }
          guidesLabel={t("guidesLabel")}
          overview={t("items.skateboardStand.overview")}
          overviewLabel={t("overviewLabel")}
          specsLabel={t("specsLabel")}
          storeLinkLabel={t("catalogStoreLink")}
        />
      </article>
    );
  }

  const maruDetailLines = product.details.map((detail) =>
    t(`items.rule60.details.${detail}`)
  );
  const maruFaqs: readonly FaqEntry[] = [
    {
      answer: t("items.rule60.faq.a1"),
      question: t("items.rule60.faq.q1"),
    },
    {
      answer: t("items.rule60.faq.a2"),
      question: t("items.rule60.faq.q2"),
    },
    {
      answer: t("items.rule60.faq.a3"),
      question: t("items.rule60.faq.q3"),
    },
    {
      answer: t("items.rule60.faq.a4"),
      question: t("items.rule60.faq.q4"),
    },
  ];
  const maruJsonLd = buildProductDetailJsonLd({
    alternateNames: [
      product.name,
      "피터메이드 MARU60 DIY Kit",
      "MARU60 HHKB 커스텀 키보드 하우징",
      "Rule 60 V3 일체형 손목 받침 하우징",
    ],
    description: t("items.rule60.description"),
    displayName: t("items.rule60.displayName"),
    faqs: maruFaqs,
    homeLabel: "minpeter",
    locale,
    product,
    productsLabel: t("title"),
  });

  const intro = (
    <header className="store-product-heading store-stand-heading">
      <div className="flex items-baseline justify-between gap-4">
        <h1>{product.name.toUpperCase()}</h1>
        <span className="store-label shrink-0">
          {t(`items.${product.key}.license`)}
        </span>
      </div>
      <p className="store-label text-muted-foreground">
        {t(`items.${product.key}.variant`)}
      </p>
      {product.upcomingPrice ? (
        <p
          className="store-label mt-1.5 flex flex-wrap items-baseline gap-x-3"
          data-testid="product-price"
        >
          <span className="text-foreground">
            {new Intl.NumberFormat(locale, {
              currency: "KRW",
              currencyDisplay: "code",
              style: "currency",
            }).formatRange(
              product.upcomingPrice.min,
              product.upcomingPrice.max
            )}
          </span>
          <span className="text-muted-foreground">{t("upcoming")}</span>
        </p>
      ) : null}
    </header>
  );

  const actions =
    storeChannelCta || product.sourceHref || product.downloadHref ? (
      <div
        className={
          product.storeChannel && !(product.sourceHref || product.downloadHref)
            ? "store-actions store-actions-single"
            : "store-actions"
        }
      >
        {storeChannelCta}
        {product.sourceHref ? (
          <a
            className="store-button store-label"
            href={product.sourceHref}
            rel="noreferrer"
            target="_blank"
          >
            {t("viewSource")}
          </a>
        ) : null}
        {product.downloadHref ? (
          <a
            className="store-button store-label"
            data-store-cta={storeChannelCta ? undefined : ""}
            href={product.downloadHref}
            rel="noreferrer"
            target="_blank"
          >
            {t("downloadFiles")}
          </a>
        ) : null}
      </div>
    ) : null;

  const specs = (
    <ul className="store-prose store-details">
      {maruDetailLines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );

  return (
    <article className="store-product" data-testid="product-detail">
      <JsonLd data={maruJsonLd} />
      {/* Keep localized content in the static shell; only URL-dependent controls suspend. */}
      <Suspense
        fallback={<ProductCustomizerSkeleton actions={actions} intro={intro} />}
      >
        <ProductCustomizer
          actions={actions}
          details={specs}
          intro={intro}
          labels={labels}
          spin={product.spin}
        />
      </Suspense>
      {product.slug === "maru60" ? <Maru60ScrollCinema /> : null}
      <ProductStaticDocumentation
        brandLabel={t("brandName")}
        colorAvailabilityNote={t("items.rule60.colorAvailabilityNote")}
        colorsLabel={t("colorsLabel")}
        details={maruDetailLines}
        faqLabel={t("faqLabel")}
        faqs={maruFaqs}
        overview={t("items.rule60.overview")}
        overviewLabel={t("overviewLabel")}
        specsLabel={t("specsLabel")}
        storeLinkLabel={t("catalogStoreLink")}
      />
    </article>
  );
}

export default async function Page(props: PageProps<"/[locale]/store/[slug]">) {
  const { locale: routeLocale, slug } = await props.params;
  const product = getProduct(slug);

  if (!product || product.customizer === "gyul") {
    notFound();
  }

  return (
    <ProductDetailContent
      locale={resolveLocale(routeLocale)}
      product={product}
    />
  );
}
