"use client";

import type { ReactNode } from "react";
import { useCallback } from "react";

import { buildTrackedSmartStoreUrl } from "@/shared/smartstore-url";

interface GtagWindow extends Window {
  gtag?: (
    command: "event",
    eventName: string,
    params: Record<string, string>
  ) => void;
}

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
    const win = window as GtagWindow;
    const params = {
      brand: "petermade",
      intent,
      link_url: trackedHref,
      product_slug: productSlug,
    };
    if (typeof win.gtag === "function") {
      win.gtag("event", "smartstore_cta_click", params);
      return;
    }
    win.dataLayer = win.dataLayer ?? [];
    win.dataLayer.push(["event", "smartstore_cta_click", params]);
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
