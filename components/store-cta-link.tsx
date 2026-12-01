"use client";

import { type ReactNode, useCallback } from "react";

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
  const handleClick = useCallback(() => {
    const { gtag } = window as GtagWindow;
    if (typeof gtag === "function") {
      gtag("event", "smartstore_cta_click", {
        brand: "petermade",
        intent,
        link_url: href,
        product_slug: productSlug,
      });
    }
  }, [href, intent, productSlug]);

  return (
    <a
      className="store-button store-label"
      data-primary
      data-store-cta
      data-testid="product-store-cta"
      href={href}
      onClick={handleClick}
      rel="noreferrer"
      target="_blank"
    >
      {children}
    </a>
  );
}
