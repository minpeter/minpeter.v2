"use client";

import { sendGAEvent } from "@next/third-parties/google";
import type { ReactNode } from "react";
import { useCallback } from "react";

import { buildTrackedSmartStoreUrl } from "@/shared/smartstore-url";

interface StoreCtaLinkProps {
  children: ReactNode;
  href: string;
  intent: "buy" | "notify";
  productSlug: string;
}

export function StoreCtaLink({
  children,
  href,
  intent,
  productSlug,
}: StoreCtaLinkProps) {
  const trackedHref = buildTrackedSmartStoreUrl(
    href,
    `${productSlug}-${intent}`
  );

  const handleClick = useCallback(() => {
    sendGAEvent("event", "smartstore_cta_click", {
      brand: "petermade",
      intent,
      link_url: trackedHref,
      product_slug: productSlug,
    });
  }, [intent, productSlug, trackedHref]);

  return (
    <a
      className="store-button store-label"
      data-primary
      data-store-cta
      data-testid="product-store-cta"
      href={trackedHref}
      onClick={handleClick}
      rel="noopener"
      target="_blank"
    >
      {children}
    </a>
  );
}
