"use client";

import type { ReactNode } from "react";
import { useCallback } from "react";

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
    const win = window as GtagWindow;
    const params = {
      brand: "petermade",
      intent,
      link_url: href,
      product_slug: productSlug,
    };
    if (typeof win.gtag === "function") {
      win.gtag("event", "smartstore_cta_click", params);
      return;
    }
    win.dataLayer = win.dataLayer ?? [];
    win.dataLayer.push(["event", "smartstore_cta_click", params]);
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
