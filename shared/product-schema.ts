import type { LocaleCode } from "@/shared/constants/locales";
import {
  type Product,
  SKATEBOARD_STAND_OFFER,
  STORE_BRAND,
} from "@/shared/products";
import { STAND_COLOR_OPTIONS } from "@/shared/skateboard-stand";
import { getLocalizedPath } from "@/shared/utils/metadata";

const CANONICAL_ORIGIN = STORE_BRAND.siteUrl;
const ORGANIZATION_ID = `${CANONICAL_ORIGIN}/#petermade`;
const PERSON_ID = `${CANONICAL_ORIGIN}/#minpeter`;

export interface FaqEntry {
  answer: string;
  question: string;
}

const absoluteUrl = (path: string) =>
  new URL(path, CANONICAL_ORIGIN).toString();

export function buildHomeJsonLd(locale: LocaleCode, description: string) {
  const homeUrl = absoluteUrl(getLocalizedPath(locale, "/"));
  const productsUrl = absoluteUrl(getLocalizedPath(locale, "/products"));

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@id": PERSON_ID,
        "@type": "Person",
        alternateName: ["minpeter", "민웅기", "Woonggi Min"],
        description,
        name: "Woonggi Min",
        sameAs: [
          "https://github.com/minpeter",
          "https://x.com/minpeter",
          "https://linkedin.com/in/minpeter/",
          STORE_BRAND.smartStoreUrl,
        ],
        url: homeUrl,
      },
      {
        "@id": ORGANIZATION_ID,
        "@type": "Organization",
        alternateName: [...STORE_BRAND.alternateNames],
        founder: { "@id": PERSON_ID },
        name: `${STORE_BRAND.name} (${STORE_BRAND.nameEn})`,
        sameAs: [
          STORE_BRAND.smartStoreUrl,
          "https://github.com/minpeter",
          "https://x.com/minpeter",
        ],
        url: productsUrl,
      },
      {
        "@type": "WebSite",
        author: { "@id": PERSON_ID },
        description,
        inLanguage: locale,
        name: "minpeter",
        url: homeUrl,
      },
    ],
  };
}

export function buildProductsCatalogJsonLd({
  description,
  homeLabel,
  items,
  locale,
  productsLabel,
}: {
  description: string;
  homeLabel: string;
  items: readonly { description: string; name: string; slug: string }[];
  locale: LocaleCode;
  productsLabel: string;
}) {
  const homeUrl = absoluteUrl(getLocalizedPath(locale, "/"));
  const catalogUrl = absoluteUrl(getLocalizedPath(locale, "/products"));

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@id": ORGANIZATION_ID,
        "@type": "Organization",
        alternateName: [...STORE_BRAND.alternateNames],
        description,
        founder: { "@id": PERSON_ID },
        name: `${STORE_BRAND.name} (${STORE_BRAND.nameEn})`,
        sameAs: [
          STORE_BRAND.smartStoreUrl,
          "https://github.com/minpeter",
          "https://x.com/minpeter",
        ],
        url: catalogUrl,
      },
      {
        "@type": "ItemList",
        itemListElement: items.map((item, index) => ({
          "@type": "ListItem",
          description: item.description,
          name: item.name,
          position: index + 1,
          url: absoluteUrl(getLocalizedPath(locale, `/products/${item.slug}`)),
        })),
        name: `${STORE_BRAND.name} (${STORE_BRAND.nameEn}) — ${productsLabel}`,
        url: catalogUrl,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            item: homeUrl,
            name: homeLabel,
            position: 1,
          },
          {
            "@type": "ListItem",
            item: catalogUrl,
            name: productsLabel,
            position: 2,
          },
        ],
      },
    ],
  };
}

export function buildProductDetailJsonLd({
  alternateNames,
  colorNames,
  description,
  displayName,
  faqs,
  homeLabel,
  locale,
  product,
  productsLabel,
}: {
  alternateNames: readonly string[];
  colorNames?: readonly string[];
  description: string;
  displayName: string;
  faqs: readonly FaqEntry[];
  homeLabel: string;
  locale: LocaleCode;
  product: Product;
  productsLabel: string;
}) {
  const homeUrl = absoluteUrl(getLocalizedPath(locale, "/"));
  const catalogUrl = absoluteUrl(getLocalizedPath(locale, "/products"));
  const productUrl = absoluteUrl(
    getLocalizedPath(locale, `/products/${product.slug}`)
  );

  const brand = {
    "@type": "Brand",
    alternateName: [...STORE_BRAND.alternateNames],
    name: `${STORE_BRAND.name} (${STORE_BRAND.nameEn})`,
    url: STORE_BRAND.smartStoreUrl,
  };

  const seller = {
    "@id": ORGANIZATION_ID,
    "@type": "Organization",
    alternateName: [...STORE_BRAND.alternateNames],
    name: `${STORE_BRAND.name} (${STORE_BRAND.nameEn})`,
    sameAs: [STORE_BRAND.smartStoreUrl],
    url: catalogUrl,
  };

  const images = [
    ...(product.preview?.image ? [absoluteUrl(product.preview.image)] : []),
    ...(product.slug === "skateboard-stand"
      ? [
          absoluteUrl(
            "/assets/products/skateboard-stand/scenes/scene-real.webp"
          ),
          absoluteUrl(
            "/assets/products/skateboard-stand/scenes/scene-wall.webp"
          ),
        ]
      : []),
  ];

  const productNode =
    product.slug === "skateboard-stand"
      ? {
          "@id": `${productUrl}#product`,
          "@type": "Product",
          additionalProperty: [
            {
              "@type": "PropertyValue",
              name: "Tail slot angle",
              value: "20° (minimum 12 mm width)",
            },
            {
              "@type": "PropertyValue",
              name: "Bottom pads",
              value: "4× 3M SJ5302 clear silicone bumper pads",
            },
            {
              "@type": "PropertyValue",
              name: "Verified deck fit",
              value: '8" standard street skateboard deck (800.1 × 203.2 mm)',
            },
            {
              "@type": "PropertyValue",
              name: "Color lineup",
              value: `${STAND_COLOR_OPTIONS.length} colors total (currently in stock on Smart Store: Bone White, Cobalt Blue, Ash Gray; remaining colors vary by batch)`,
            },
            {
              "@type": "PropertyValue",
              name: "Lead time",
              value: "Made to order, ships within 3 business days",
            },
          ],
          alternateName: [...alternateNames],
          brand,
          category: "Sporting Goods > Skateboarding > Skateboard Stands",
          color:
            colorNames && colorNames.length > 0 ? [...colorNames] : undefined,
          countryOfOrigin: "KR",
          depth: {
            "@type": "QuantitativeValue",
            unitCode: "MMT",
            value: 157.5,
          },
          description,
          height: {
            "@type": "QuantitativeValue",
            unitCode: "MMT",
            value: 62.8,
          },
          image: images,
          manufacturer: {
            "@type": "Organization",
            name: `${STORE_BRAND.legalName} (${STORE_BRAND.nameEn})`,
            url: STORE_BRAND.smartStoreUrl,
          },
          material: "PLA Matte / PLA Marble (3D Printed), 3M SJ5302 Silicone",
          mpn: SKATEBOARD_STAND_OFFER.sku,
          name: displayName,
          offers: {
            "@type": "Offer",
            availability: SKATEBOARD_STAND_OFFER.availability,
            itemCondition: "https://schema.org/NewCondition",
            price: String(SKATEBOARD_STAND_OFFER.priceKrw),
            priceCurrency: SKATEBOARD_STAND_OFFER.currency,
            seller,
            shippingDetails: {
              "@type": "OfferShippingDetails",
              shippingDestination: {
                "@type": "DefinedRegion",
                addressCountry: "KR",
              },
              shippingRate: {
                "@type": "MonetaryAmount",
                currency: SKATEBOARD_STAND_OFFER.currency,
                value: String(SKATEBOARD_STAND_OFFER.shippingKrw),
              },
            },
            url: SKATEBOARD_STAND_OFFER.canonicalStoreUrl,
          },
          sku: SKATEBOARD_STAND_OFFER.sku,
          url: productUrl,
          weight: {
            "@type": "QuantitativeValue",
            unitCode: "GRM",
            value: SKATEBOARD_STAND_OFFER.weightGrams,
          },
          width: {
            "@type": "QuantitativeValue",
            unitCode: "MMT",
            value: 162.7,
          },
        }
      : {
          "@id": `${productUrl}#product`,
          "@type": "Product",
          additionalProperty: [
            {
              "@type": "PropertyValue",
              name: "Internal compatibility",
              value:
                "Rule 60 V3 internals (plate, PCB, weight); not an INKC STUDIO product",
            },
            {
              "@type": "PropertyValue",
              name: "Joinery",
              value: "3× top dovetails, 5× sliding bottom dovetails",
            },
            {
              "@type": "PropertyValue",
              name: "Open-source print files license",
              value: "CC BY-NC 4.0 (personal, non-commercial use only)",
            },
          ],
          alternateName: [...alternateNames],
          brand,
          category: "Electronics > Keyboards > Custom Mechanical Keyboard Kits",
          depth: {
            "@type": "QuantitativeValue",
            unitCode: "MMT",
            value: 198.3,
          },
          description,
          image: images,
          manufacturer: seller,
          material: "PLA Matte / PLA Marble / Translucent PETG (3D Printed)",
          name: displayName,
          offers: product.upcomingPrice
            ? {
                "@type": "AggregateOffer",
                availability: "https://schema.org/OutOfStock",
                highPrice: String(product.upcomingPrice.max),
                lowPrice: String(product.upcomingPrice.min),
                priceCurrency: "KRW",
                seller,
                url: STORE_BRAND.smartStoreUrl,
              }
            : undefined,
          sku: "PETERMADE-MARU60-DIY-KIT",
          url: productUrl,
          width: {
            "@type": "QuantitativeValue",
            unitCode: "MMT",
            value: 298.1,
          },
        };

  const graph: Record<string, unknown>[] = [
    productNode,
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          item: homeUrl,
          name: homeLabel,
          position: 1,
        },
        {
          "@type": "ListItem",
          item: catalogUrl,
          name: productsLabel,
          position: 2,
        },
        {
          "@type": "ListItem",
          item: productUrl,
          name: displayName,
          position: 3,
        },
      ],
    },
  ];

  if (faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer,
        },
        name: faq.question,
      })),
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}

export function buildBlogPostJsonLd({
  blogLabel,
  dateModified,
  datePublished,
  description,
  homeLabel,
  imageUrl,
  locale,
  slugPath,
  tags,
  title,
}: {
  blogLabel: string;
  dateModified?: string;
  datePublished: string;
  description?: string;
  homeLabel: string;
  imageUrl: string;
  locale: LocaleCode;
  slugPath: string;
  tags?: readonly string[];
  title: string;
}) {
  const homeUrl = absoluteUrl(getLocalizedPath(locale, "/"));
  const blogUrl = absoluteUrl(getLocalizedPath(locale, "/blog"));
  const postUrl = absoluteUrl(getLocalizedPath(locale, `/blog/${slugPath}`));
  const isPetermadeTopic = Boolean(
    tags?.some((tag) => {
      const normalized = tag.toLowerCase();
      return (
        normalized === "petermade" ||
        normalized === "skateboard" ||
        normalized === "maru60"
      );
    })
  );

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        ...(isPetermadeTopic
          ? {
              about: {
                "@id": ORGANIZATION_ID,
                "@type": "Organization",
                alternateName: [...STORE_BRAND.alternateNames],
                name: `${STORE_BRAND.name} (${STORE_BRAND.nameEn})`,
                sameAs: [STORE_BRAND.smartStoreUrl],
                url: absoluteUrl(getLocalizedPath(locale, "/products")),
              },
            }
          : {}),
        author: {
          "@id": PERSON_ID,
          "@type": "Person",
          alternateName: ["minpeter", "민웅기", "Woonggi Min"],
          name: "Woonggi Min",
          url: homeUrl,
        },
        dateModified: dateModified ?? datePublished,
        datePublished,
        description,
        headline: title,
        image: absoluteUrl(imageUrl),
        inLanguage: locale,
        ...(tags && tags.length > 0 ? { keywords: [...tags] } : {}),
        mainEntityOfPage: {
          "@id": postUrl,
          "@type": "WebPage",
        },
        publisher: {
          "@id": PERSON_ID,
          "@type": "Person",
          name: "Woonggi Min",
          url: homeUrl,
        },
        url: postUrl,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            item: homeUrl,
            name: homeLabel,
            position: 1,
          },
          {
            "@type": "ListItem",
            item: blogUrl,
            name: blogLabel,
            position: 2,
          },
          {
            "@type": "ListItem",
            item: postUrl,
            name: title,
            position: 3,
          },
        ],
      },
    ],
  };
}

export function getProductKeywords(
  slug: Product["slug"],
  locale: LocaleCode
): readonly string[] {
  if (slug === "skateboard-stand") {
    if (locale === "ko") {
      return [
        "피터메이드",
        "PETERMADE",
        "피터메이드 스케이트보드 거치대",
        "스케이트보드 거치대",
        "스케이트보드 스탠드",
        "무타공 스케이트보드 거치대",
        "바닥 자립형 보드 스탠드",
        "8인치 스케이트보드 보관",
        "스케이트보드 바닥 거치대",
        "minpeter",
      ];
    }
    if (locale === "ja") {
      return [
        "PETERMADE",
        "ピーターメイド",
        "スケートボードスタンド",
        "自立式スケートボードスタンド",
        "8インチスケートボード収納",
        "minpeter",
      ];
    }
    return [
      "PETERMADE",
      "skateboard stand",
      "freestanding skateboard stand",
      "8 inch skateboard floor stand",
      "no drill skateboard storage",
      "3D printed skateboard stand",
      "minpeter",
    ];
  }

  if (locale === "ko") {
    return [
      "피터메이드",
      "PETERMADE",
      "MARU60",
      "MARU60 DIY Kit",
      "HHKB 커스텀 키보드",
      "일체형 손목 받침 키보드 하우징",
      "Rule 60 V3 하우징",
      "3D 프린팅 키보드 하우징",
      "minpeter",
    ];
  }
  if (locale === "ja") {
    return [
      "PETERMADE",
      "MARU60",
      "MARU60 DIY Kit",
      "HHKB カスタムキーボード",
      "パームレスト一体型ハウジング",
      "Rule 60 V3",
      "minpeter",
    ];
  }
  return [
    "PETERMADE",
    "MARU60",
    "MARU60 DIY Kit",
    "HHKB keyboard housing",
    "integrated wrist rest 60% keyboard",
    "Rule 60 V3 housing",
    "3D printed mechanical keyboard",
    "minpeter",
  ];
}

export function getCatalogKeywords(locale: LocaleCode): readonly string[] {
  if (locale === "ko") {
    return [
      "피터메이드",
      "PETERMADE",
      "피터메이드 스마트스토어",
      "스케이트보드 거치대",
      "MARU60 DIY Kit",
      "3D 프린팅 제품",
      "minpeter",
    ];
  }
  if (locale === "ja") {
    return [
      "PETERMADE",
      "スケートボードスタンド",
      "MARU60 DIY Kit",
      "3Dプリント製品",
      "minpeter",
    ];
  }
  return [
    "PETERMADE",
    "minpeter products",
    "Skateboard Stand",
    "MARU60 DIY Kit",
    "3D printed objects",
    "Naver Smart Store",
  ];
}
