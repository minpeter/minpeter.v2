import {
  getRedirectUrl,
  unstable_getResponseFromNextConfig,
} from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";

import { productRedirects } from "./product-redirects.js";
import { getProduct } from "./products";
import { createMetadata } from "./utils/metadata";

describe("canonical store and Maru60 product routes", () => {
  it.each(["", "/ko", "/en", "/ja"])(
    "permanently redirects %s legacy rule60 URLs to /store/maru60 in one hop with complete query",
    async (prefix) => {
      const query =
        "housing=ice-blue&keycaps=nicepbt-bow-retail&angle=270&campaign=hello%20world";
      const responses = await Promise.all(
        (["products", "store"] as const).map((base) =>
          unstable_getResponseFromNextConfig({
            nextConfig: { redirects: () => productRedirects },
            url: `https://minpeter.com${prefix}/${base}/rule60-hhkb-unibody?${query}`,
          })
        )
      );
      for (const response of responses) {
        expect(response.status).toBe(308);
        const target = new URL(getRedirectUrl(response) ?? "");
        expect(target.pathname).toBe(`${prefix}/store/maru60`);
        expect([...target.searchParams]).toEqual([
          ...new URLSearchParams(query),
        ]);
      }
    }
  );

  it.each(["", "/ko", "/en", "/ja"])(
    "permanently redirects %s /products index and subpaths to /store",
    async (prefix) => {
      const indexResponse = await unstable_getResponseFromNextConfig({
        nextConfig: { redirects: () => productRedirects },
        url: `https://minpeter.com${prefix}/products?ref=nav`,
      });
      expect(indexResponse.status).toBe(308);
      const indexTarget = new URL(getRedirectUrl(indexResponse) ?? "");
      expect(indexTarget.pathname).toBe(`${prefix}/store`);
      expect(indexTarget.searchParams.get("ref")).toBe("nav");

      const detailResponse = await unstable_getResponseFromNextConfig({
        nextConfig: { redirects: () => productRedirects },
        url: `https://minpeter.com${prefix}/products/skateboard-stand?color=bone-white`,
      });
      expect(detailResponse.status).toBe(308);
      const detailTarget = new URL(getRedirectUrl(detailResponse) ?? "");
      expect(detailTarget.pathname).toBe(`${prefix}/store/skateboard-stand`);
      expect(detailTarget.searchParams.get("color")).toBe("bone-white");
    }
  );

  it("does not redirect unrelated paths or /assets/products media", async () => {
    const paths = [
      "/products-archive",
      "/assets/products/maru60/og.png",
      "/store",
      "/store/maru60",
    ] as const;
    const responses = await Promise.all(
      paths.map((path) =>
        unstable_getResponseFromNextConfig({
          nextConfig: { redirects: () => productRedirects },
          url: `https://minpeter.com${path}`,
        })
      )
    );
    for (const response of responses) {
      expect(getRedirectUrl(response)).toBeNull();
    }
  });

  it.each(["ko", "en", "ja"] as const)(
    "uses the canonical store path and slug for %s metadata",
    (locale) => {
      const product = getProduct("maru60");
      expect(product?.name).toBe("MARU60 DIY Kit");
      expect(getProduct("rule60-hhkb-unibody")).toBeUndefined();
      const metadata = createMetadata({
        locale,
        path: `/store/${product?.slug}`,
        title: "MARU60 DIY Kit",
      });
      expect(metadata.alternates?.canonical).toBe(
        `https://minpeter.com${locale === "ko" ? "" : `/${locale}`}/store/maru60`
      );
    }
  );
});
