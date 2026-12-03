import type { Metadata } from "next";
import { createTranslator } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";

import { JsonLd } from "@/components/json-ld";
import { ProductFirstFramePreload } from "@/components/product-first-frame-preload";
import { ProductSpin } from "@/components/product-spin";
import { getCachedMessages } from "@/shared/i18n/messages-cache";
import { Link } from "@/shared/i18n/navigation";
import {
  buildProductsCatalogJsonLd,
  getBrandFaqs,
  getCatalogKeywords,
} from "@/shared/product-schema";
import { PRODUCTS, STORE_BRAND } from "@/shared/products";
import { buildTrackedSmartStoreUrl } from "@/shared/smartstore-url";
import {
  createMetadata,
  createSectionImage,
  resolveLocale,
} from "@/shared/utils/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const [rawLocale, t] = await Promise.all([getLocale(), getTranslations()]);
  const locale = resolveLocale(rawLocale);
  const title = t("products.catalogSeoTitle");

  return createMetadata({
    description: t("products.description"),
    image: createSectionImage(locale, "/products", title),
    keywords: getCatalogKeywords(locale),
    locale,
    path: "/products",
    title,
  });
}

export default async function Page(props: PageProps<"/[locale]/products">) {
  const { locale: routeLocale } = await props.params;
  const locale = resolveLocale(routeLocale);
  const messages = await getCachedMessages(locale);
  const t = createTranslator({ locale, messages });
  // Only the first visible catalog turntable: never preload every angle or product.
  // Detail URLs may select another configuration, so do not guess their frame here.
  const firstSpin = PRODUCTS[0]?.spin;
  const firstFrame = firstSpin?.frameSources?.[firstSpin.defaultFrame];

  const brandFaqs = getBrandFaqs(locale);
  const catalogJsonLd = buildProductsCatalogJsonLd({
    description: t("products.description"),
    faqs: brandFaqs,
    homeLabel: "minpeter",
    items: PRODUCTS.map((product) => ({
      description: t(`products.items.${product.key}.description`),
      name: t(`products.items.${product.key}.displayName`),
      slug: product.slug,
    })),
    locale,
    productsLabel: t("products.title"),
  });

  return (
    <>
      <JsonLd data={catalogJsonLd} />
      <section
        aria-label={t("products.title")}
        className="store-grid"
        data-testid="products-page"
      >
        {firstFrame ? <ProductFirstFramePreload source={firstFrame} /> : null}
        {PRODUCTS.map((product) => (
          <Link
            aria-label={product.name}
            className="store-card"
            data-testid={`product-link-${product.slug}`}
            href={`/products/${product.slug}`}
            key={product.slug}
            prefetch
          >
            {/* Hovering scrubs the turntable; the link itself carries the name. */}
            <ProductSpin
              sizes="(min-width: 64rem) 25vw, 50vw"
              spin={product.spin}
            />
            <span aria-hidden="true" className="store-card-caption store-label">
              <span>{product.name}</span>
              <span>{t(`products.items.${product.key}.license`)}</span>
            </span>
          </Link>
        ))}
      </section>

      <section
        aria-labelledby="store-catalog-heading"
        className="store-aeo-section store-aeo-catalog"
      >
        <div className="store-aeo-header">
          <h1 className="store-label" id="store-catalog-heading">
            {t("products.catalogHeading")}
          </h1>
          <p className="store-prose">{t("products.catalogIntro")}</p>
          <p className="store-label">
            <a
              className="store-aeo-link"
              href={buildTrackedSmartStoreUrl(
                STORE_BRAND.smartStoreUrl,
                "catalog-store-link"
              )}
              rel="noopener"
              target="_blank"
            >
              {t("products.catalogStoreLink")}
            </a>
          </p>
        </div>
        <dl className="store-aeo-list">
          {PRODUCTS.map((product) => (
            <div className="store-aeo-list-item" key={product.slug}>
              <dt className="store-label">
                <Link
                  className="store-aeo-link"
                  href={`/products/${product.slug}`}
                >
                  {t(`products.items.${product.key}.displayName`)}
                </Link>
                <span className="text-muted-foreground">
                  {" "}
                  · {t(`products.items.${product.key}.license`)}
                </span>
              </dt>
              <dd className="store-prose">
                {t(`products.items.${product.key}.description`)}
              </dd>
            </div>
          ))}
        </dl>
        <div className="store-aeo-faq">
          <h2 className="store-label">{t("products.faqLabel")}</h2>
          <div className="store-aeo-faq-list">
            {brandFaqs.map((faq) => (
              <details className="store-aeo-faq-item" key={faq.question}>
                <summary className="store-prose">{faq.question}</summary>
                <p className="store-prose">{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
