import type { LocaleCode } from "@/shared/constants/locales";
import type { Product } from "@/shared/products";
import { SKATEBOARD_STAND_OFFER, STORE_BRAND } from "@/shared/products";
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

const getBrandDescription = (locale: LocaleCode): string => {
  if (locale === "ko") {
    return "피터메이드(PETERMADE)는 대한민국의 소프트웨어 엔지니어 겸 메이커 minpeter(민웅기, 피터앤코)가 직접 설계·3D 프린팅 제작하는 오브젝트 브랜드입니다. 8인치 스케이트보드 무타공 바닥 자립 거치대와 MARU60 커스텀 키보드 하우징을 네이버 스마트스토어(smartstore.naver.com/minpeter)에서 선보입니다.";
  }
  if (locale === "ja") {
    return "PETERMADE（ピーターメイド / 피터메이드）は、韓国のソフトウェアエンジニア兼メイカー minpeter（Woonggi Min・ピーター앤코）が設計・3Dプリント製作するオブジェクトブランドです。8インチスケートボード自立型フロアスタンドやMARU60カスタムキーボードハウジングをNaver Smart Store（smartstore.naver.com/minpeter）で展開しています。";
  }
  return "PETERMADE (피터메이드) is a South Korean 3D-printed object brand designed and made by software engineer and maker minpeter (Woonggi Min, Peter&Co), offering the freestanding 8-inch Skateboard Stand and upcoming MARU60 custom keyboard housing on Naver Smart Store (smartstore.naver.com/minpeter).";
};

export function buildHomeJsonLd(locale: LocaleCode, description: string) {
  const homeUrl = absoluteUrl(getLocalizedPath(locale, "/"));
  const productsUrl = absoluteUrl(getLocalizedPath(locale, "/store"));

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
        ],
        url: homeUrl,
      },
      {
        "@id": ORGANIZATION_ID,
        "@type": "Organization",
        alternateName: [...STORE_BRAND.alternateNames],
        description: getBrandDescription(locale),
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
  faqs,
  homeLabel,
  items,
  locale,
  productsLabel,
}: {
  description: string;
  faqs?: readonly FaqEntry[];
  homeLabel: string;
  items: readonly { description: string; name: string; slug: string }[];
  locale: LocaleCode;
  productsLabel: string;
}) {
  const homeUrl = absoluteUrl(getLocalizedPath(locale, "/"));
  const catalogUrl = absoluteUrl(getLocalizedPath(locale, "/store"));

  const graph: Record<string, unknown>[] = [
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
        url: absoluteUrl(getLocalizedPath(locale, `/store/${item.slug}`)),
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
  ];

  if (faqs && faqs.length > 0) {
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

export function getBrandFaqs(locale: LocaleCode): readonly FaqEntry[] {
  const standPrice = `₩${SKATEBOARD_STAND_OFFER.priceKrw.toLocaleString("en-US")}`;
  const standListPrice = `₩${SKATEBOARD_STAND_OFFER.listPriceKrw.toLocaleString("en-US")}`;

  if (locale === "ko") {
    return [
      {
        answer:
          "피터메이드(PETERMADE)는 대한민국의 소프트웨어 엔지니어 겸 메이커 minpeter(민웅기, 사업자 상호 피터앤코)가 직접 설계하고 3D 프린팅으로 제작하는 오브젝트 브랜드입니다. 8인치 스케이트보드 무타공 바닥 자립 거치대(PM-SKB-01)와 MARU60 HHKB 커스텀 키보드 DIY 키트를 선보이며, 해외 동명 브랜드(미국 Petermade Inc., 프랑스 아이웨어 PETER AND MAY, 캐나다 petermade.ca 등)와는 무관한 국내 브랜드입니다.",
        question: "피터메이드(PETERMADE)는 어떤 브랜드인가요?",
      },
      {
        answer: `피터메이드 공식 네이버 스마트스토어(smartstore.naver.com/minpeter)에서 주문할 수 있으며, 전체 제품 스펙과 3D 턴테이블 프리뷰는 공식 카탈로그(minpeter.com/store)에서 확인할 수 있습니다. 스케이트보드 거치대(${SKATEBOARD_STAND_OFFER.sku})는 할인가 ${standPrice}(정가 ${standListPrice}, 결제 후 3영업일 이내 발송)으로 판매 중이며, MARU60 DIY Kit는 발매 예정입니다.`,
        question: "피터메이드 제품은 어디에서 구매할 수 있나요?",
      },
      {
        answer:
          "minpeter(민웅기)가 개인 기술 블로그와 제품 카탈로그를 운영하는 공식 웹사이트가 minpeter.com이며, 3D 프린팅 오브젝트 브랜드명이 피터메이드(PETERMADE), 국내 제조·판매 사업자 상호가 피터앤코입니다.",
        question:
          "피터메이드(PETERMADE)와 minpeter, 피터앤코는 어떤 관계인가요?",
      },
    ];
  }

  if (locale === "ja") {
    return [
      {
        answer:
          "PETERMADE（ピーターメイド / 피터메이드）は、韓国のソフトウェアエンジニア兼メイカーであるminpeter（Woonggi Min、事業者名ピーター앤코）が設計・3Dプリント製作するオブジェクトブランドです。8インチスケートボード自立型フロアスタンド（PM-SKB-01）やMARU60 HHKBカスタムキーボードDIYキットを展開しており、海外の同名ブランド（米国Petermade Inc.、フランス眼鏡ブランドPETER AND MAY、カナダpetermade.caなど）とは無関係です。",
        question: "PETERMADE（ピーターメイド）とはどんなブランドですか？",
      },
      {
        answer:
          "公式Naver Smart Store（smartstore.naver.com/minpeter）で販売しており、製品仕様と3Dターンテーブルプレビューは公式カタログ（minpeter.com/ja/store）で確認できます。",
        question: "PETERMADEの製品はどこで購入できますか？",
      },
    ];
  }

  return [
    {
      answer:
        "PETERMADE (피터메이드) is a South Korean 3D-printed object brand designed and made by software engineer and maker minpeter (Woonggi Min, legal manufacturer Peter&Co / 피터앤코). Its lineup includes the freestanding no-drill 8-inch Skateboard Stand (PM-SKB-01) and the upcoming MARU60 HHKB custom keyboard DIY kit. It is independent of unrelated overseas namesakes such as Petermade, Inc. (Brooklyn), PETER AND MAY eyewear (Paris), and petermade.ca.",
      question: "What is PETERMADE (피터메이드)?",
    },
    {
      answer: `PETERMADE products are sold on the official Naver Smart Store (smartstore.naver.com/minpeter), with full specs and 3D turntable previews at minpeter.com/store. The Skateboard Stand (${SKATEBOARD_STAND_OFFER.sku}) is ${standPrice} KRW (ships within 3 business days), and the MARU60 DIY Kit is upcoming.`,
      question: "Where can I buy PETERMADE products?",
    },
  ];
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
  const catalogUrl = absoluteUrl(getLocalizedPath(locale, "/store"));
  const productUrl = absoluteUrl(
    getLocalizedPath(locale, `/store/${product.slug}`)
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

  let productNode: Record<string, unknown>;
  if (product.slug === "skateboard-stand") {
    productNode = {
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
          value: `${STAND_COLOR_OPTIONS.length} colors (live availability on Naver Smart Store)`,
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
      color: colorNames && colorNames.length > 0 ? [...colorNames] : undefined,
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
    };
  } else if (product.slug === "maru60") {
    productNode = {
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
  } else if (product.slug === "gyul") {
    productNode = {
      "@id": `${productUrl}#product`,
      "@type": "Product",
      additionalProperty: [
        {
          "@type": "PropertyValue",
          name: "Compatible lighter",
          value: "BIC Slim (J23 / J3) — sleeve only, lighter not included",
        },
        {
          "@type": "PropertyValue",
          name: "Edition uniqueness",
          value:
            "1-of-1 generative contour topography with individual digital warranty",
        },
        {
          "@type": "PropertyValue",
          name: "Release hole",
          value: "7 mm bottom push-out release hole",
        },
      ],
      alternateName: [...alternateNames],
      brand,
      category: "Home & Garden > Smoking Accessories > Lighter Cases",
      color: "Iron Gray Metallic",
      countryOfOrigin: "KR",
      depth: {
        "@type": "QuantitativeValue",
        unitCode: "MMT",
        value: 18.6,
      },
      description,
      height: {
        "@type": "QuantitativeValue",
        unitCode: "MMT",
        value: 68.0,
      },
      image: images,
      manufacturer: {
        "@type": "Organization",
        name: `${STORE_BRAND.legalName} (${STORE_BRAND.nameEn})`,
        url: STORE_BRAND.smartStoreUrl,
      },
      name: displayName,
      offers: {
        "@type": "Offer",
        availability: "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition",
        priceCurrency: "KRW",
        seller,
        url: STORE_BRAND.smartStoreUrl,
      },
      sku: "PM-OBJ-02",
      url: productUrl,
      width: {
        "@type": "QuantitativeValue",
        unitCode: "MMT",
        value: 28.6,
      },
    };
  } else {
    productNode = {
      "@id": `${productUrl}#product`,
      "@type": "Product",
      alternateName: [...alternateNames],
      brand,
      description,
      image: images,
      manufacturer: seller,
      name: displayName,
      url: productUrl,
    };
  }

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
                url: absoluteUrl(getLocalizedPath(locale, "/store")),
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

  if (slug === "maru60") {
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

  if (slug === "gyul") {
    if (locale === "ko") {
      return [
        "피터메이드",
        "PETERMADE",
        "결",
        "GYUL",
        "결 라이터 케이스",
        "BIC 슬림 라이터 케이스",
        "1-of-1 라이터 케이스",
        "등고선 라이터 케이스",
        "minpeter",
      ];
    }
    if (locale === "ja") {
      return [
        "PETERMADE",
        "GYUL",
        "결",
        "BIC スリム ライターケース",
        "1-of-1 ライターケース",
        "等高線オブジェ",
        "minpeter",
      ];
    }
    return [
      "PETERMADE",
      "GYUL",
      "BIC Slim lighter case",
      "1-of-1 lighter sleeve",
      "topographic contour object",
      "3D printed lighter case",
      "minpeter",
    ];
  }

  return getCatalogKeywords(locale);
}

export function getCatalogKeywords(locale: LocaleCode): readonly string[] {
  if (locale === "ko") {
    return [
      "피터메이드",
      "PETERMADE",
      "피터메이드 스마트스토어",
      "스케이트보드 거치대",
      "MARU60 DIY Kit",
      "결 GYUL 라이터 케이스",
      "3D 프린팅 제품",
      "minpeter",
    ];
  }
  if (locale === "ja") {
    return [
      "PETERMADE",
      "スケートボードスタンド",
      "MARU60 DIY Kit",
      "GYUL ライターケース",
      "3Dプリント製品",
      "minpeter",
    ];
  }
  return [
    "PETERMADE",
    "minpeter products",
    "Skateboard Stand",
    "MARU60 DIY Kit",
    "GYUL lighter case",
    "3D printed objects",
    "Naver Smart Store",
  ];
}
