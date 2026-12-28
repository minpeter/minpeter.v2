import { describe, expect, it } from "vitest";

import {
  detectAiTrafficSource,
  matchAiReferrerEngine,
  matchAiUtmSource,
} from "@/components/ai-referral-tracker";
import {
  buildBlogPostJsonLd,
  buildHomeJsonLd,
  buildProductDetailJsonLd,
  buildProductsCatalogJsonLd,
  getBrandFaqs,
  getCatalogKeywords,
  getProductKeywords,
} from "./product-schema";
import { getProduct, STORE_BRAND } from "./products";
import { buildTrackedSmartStoreUrl } from "./smartstore-url";

describe("PETERMADE product JSON-LD & AEO metadata", () => {
  it("bridges minpeter and PETERMADE (피터메이드) with Smart Store sameAs on home and catalog", () => {
    const home = buildHomeJsonLd("ko", "intro");
    expect(home["@graph"]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          "@type": "Organization",
          name: "피터메이드 (PETERMADE)",
          sameAs: expect.arrayContaining([STORE_BRAND.smartStoreUrl]),
          url: "https://minpeter.com/store",
        }),
      ])
    );

    const catalog = buildProductsCatalogJsonLd({
      description: "desc",
      faqs: getBrandFaqs("ko"),
      homeLabel: "minpeter",
      items: [
        {
          description: "stand desc",
          name: "피터메이드 스케이트보드 거치대",
          slug: "skateboard-stand",
        },
      ],
      locale: "ko",
      productsLabel: "제품",
    });
    expect(catalog["@graph"]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          "@type": "ItemList",
          url: "https://minpeter.com/store",
        }),
        expect.objectContaining({ "@type": "BreadcrumbList" }),
        expect.objectContaining({ "@type": "FAQPage" }),
      ])
    );
  });

  it("emits Product, Offer (25000 KRW), BreadcrumbList, and FAQPage for Skateboard Stand", () => {
    const stand = getProduct("skateboard-stand");
    expect(stand).toBeDefined();
    if (!stand) {
      return;
    }
    const schema = buildProductDetailJsonLd({
      alternateNames: ["피터메이드 스케이트보드 거치대"],
      colorNames: ["본 화이트", "차콜"],
      description: "무타공 자립 거치대",
      displayName: "피터메이드 스케이트보드 거치대",
      faqs: [{ answer: "네, 무타공입니다.", question: "무타공인가요?" }],
      homeLabel: "minpeter",
      locale: "ko",
      product: stand,
      productsLabel: "제품",
    });

    const graph = schema["@graph"];
    expect(graph).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          "@type": "Product",
          offers: expect.objectContaining({
            price: "25000",
            priceCurrency: "KRW",
            url: "https://smartstore.naver.com/minpeter/products/13893892432",
          }),
          sku: "PM-SKB-01",
          url: "https://minpeter.com/store/skateboard-stand",
          weight: expect.objectContaining({
            unitCode: "GRM",
            value: 205,
          }),
        }),
        expect.objectContaining({
          "@type": "FAQPage",
        }),
        expect.objectContaining({
          "@type": "BreadcrumbList",
        }),
      ])
    );

    const maru = getProduct("maru60");
    expect(maru).toBeDefined();
    if (!maru) {
      return;
    }
    const maruSchema = buildProductDetailJsonLd({
      alternateNames: ["MARU60 DIY Kit"],
      description: "HHKB housing",
      displayName: "피터메이드 MARU60 DIY Kit",
      faqs: [],
      homeLabel: "minpeter",
      locale: "ko",
      product: maru,
      productsLabel: "제품",
    });
    expect(maruSchema["@graph"]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          "@type": "Product",
          offers: expect.objectContaining({
            availability: "https://schema.org/OutOfStock",
            highPrice: "300000",
            lowPrice: "200000",
          }),
        }),
      ])
    );
  });

  it("returns product-specific keywords without blog tech keywords", () => {
    const koStand = getProductKeywords("skateboard-stand", "ko");
    expect(koStand).toContain("피터메이드");
    expect(koStand).toContain("무타공 스케이트보드 거치대");
    expect(koStand).not.toContain("k8s");

    const catalog = getCatalogKeywords("ko");
    expect(catalog).toContain("피터메이드 스마트스토어");
    expect(catalog).toContain("결 GYUL 라이터 케이스");
    expect(catalog).not.toContain("k8s");

    const koGyul = getProductKeywords("gyul", "ko");
    expect(koGyul).toContain("결 라이터 케이스");
    expect(koGyul).toContain("BIC 슬림 라이터 케이스");
    expect(koGyul).not.toContain("k8s");

    const gyul = getProduct("gyul");
    expect(gyul).toBeDefined();
    if (!gyul) {
      return;
    }
    const gyulSchema = buildProductDetailJsonLd({
      alternateNames: ["결 / GYUL"],
      colorNames: ["Iron Gray Metallic"],
      description: "1-of-1 BIC 슬림 라이터 케이스",
      displayName: "피터메이드 결 / GYUL",
      faqs: [],
      homeLabel: "minpeter",
      locale: "ko",
      product: gyul,
      productsLabel: "제품",
    });
    expect(gyulSchema["@graph"]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          "@type": "Product",
          sku: "PM-OBJ-02",
          url: "https://minpeter.com/store/gyul",
        }),
      ])
    );
  });

  it("emits BlogPosting and BreadcrumbList JSON-LD and links PETERMADE when tagged", () => {
    const schema = buildBlogPostJsonLd({
      blogLabel: "민웅기의 개발 노트",
      datePublished: "2026-12-01T10:00:00.000Z",
      description: "무타공 보관 비교",
      homeLabel: "minpeter",
      imageUrl: "/blog/og/no-drill-skateboard-storage-guide",
      locale: "ko",
      slugPath: "no-drill-skateboard-storage-guide",
      tags: ["skateboard", "petermade"],
      title: "자취방 무타공 보관 비교",
    });

    expect(schema["@graph"]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          "@type": "BlogPosting",
          about: expect.objectContaining({
            "@type": "Organization",
            name: "피터메이드 (PETERMADE)",
          }),
          headline: "자취방 무타공 보관 비교",
        }),
        expect.objectContaining({
          "@type": "BreadcrumbList",
        }),
      ])
    );

    const techSchema = buildBlogPostJsonLd({
      blogLabel: "민웅기의 개발 노트",
      datePublished: "2026-01-20T00:00:00.000Z",
      description: "Go HTTP client",
      homeLabel: "minpeter",
      imageUrl: "/blog/og/go-http-client",
      locale: "ko",
      slugPath: "go-http-client",
      tags: ["golang", "http"],
      title: "Go언어 HTTP 클라이언트 작성",
    });
    const techPost = techSchema["@graph"].find(
      (node) => node["@type"] === "BlogPosting"
    );
    expect(techPost).toBeDefined();
    expect(techPost).not.toHaveProperty("about");
  });

  it("recognizes AI answer engine referrers accurately", () => {
    expect(matchAiReferrerEngine("https://chatgpt.com/")).toBe("chatgpt");
    expect(matchAiReferrerEngine("https://www.perplexity.ai/search/123")).toBe(
      "perplexity"
    );
    expect(matchAiReferrerEngine("https://gemini.google.com/app")).toBe(
      "gemini"
    );
    expect(matchAiReferrerEngine("https://claude.ai/chat/1")).toBe("claude");
    expect(matchAiReferrerEngine("https://copilot.microsoft.com/")).toBe(
      "copilot"
    );
    expect(matchAiReferrerEngine("https://cue.search.naver.com/")).toBe(
      "naver_cue"
    );
    expect(matchAiReferrerEngine("https://google.com/")).toBeNull();
    expect(matchAiReferrerEngine("not a url")).toBeNull();
  });

  it("falls back to utm_source when AI engines strip document.referrer", () => {
    expect(matchAiUtmSource("?utm_source=chatgpt.com")).toBe("chatgpt");
    expect(matchAiUtmSource("?utm_source=perplexity")).toBe("perplexity");
    expect(matchAiUtmSource("?utm_source=claude.ai&foo=1")).toBe("claude");
    expect(matchAiUtmSource("?utm_source=gemini")).toBe("gemini");
    expect(matchAiUtmSource("?utm_source=partner.openai")).toBeNull();
    expect(matchAiUtmSource("?utm_source=sub.chatgpt.com")).toBe("chatgpt");
    expect(matchAiUtmSource("?utm_source=google")).toBeNull();

    expect(
      detectAiTrafficSource({
        referrer: "",
        search: "?utm_source=chatgpt.com",
      })
    ).toEqual({
      engine: "chatgpt",
      signal: "chatgpt.com",
      source: "utm_source",
    });

    expect(
      detectAiTrafficSource({
        referrer: "https://www.perplexity.ai/search/abc",
        search: "?utm_source=chatgpt.com",
      })
    ).toEqual({
      engine: "perplexity",
      signal: "https://www.perplexity.ai/search/abc",
      source: "referrer",
    });
  });

  it("appends Naver Smart Store NT tracking params without mutating canonical URLs", () => {
    const tracked = buildTrackedSmartStoreUrl(
      "https://mkt.shopping.naver.com/link/6b0558f9d54ba872e8db5259",
      "skateboard-stand-buy"
    );
    const parsed = new URL(tracked);
    expect(parsed.origin + parsed.pathname).toBe(
      "https://mkt.shopping.naver.com/link/6b0558f9d54ba872e8db5259"
    );
    expect(parsed.searchParams.get("nt_source")).toBe("minpeter.com");
    expect(parsed.searchParams.get("nt_medium")).toBe("website");
    expect(parsed.searchParams.get("nt_detail")).toBe("skateboard-stand-buy");

    const preserved = buildTrackedSmartStoreUrl(
      "https://smartstore.naver.com/minpeter?nt_source=custom",
      "catalog-store-link"
    );
    expect(new URL(preserved).searchParams.get("nt_source")).toBe("custom");
  });
});
