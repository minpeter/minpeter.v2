import type { Viewport } from "next";
import Image from "next/image";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Suspense } from "react";

import { LanguageSelector } from "@/components/language-selector";
import { StoreThemeColor } from "@/components/store-theme-color";
import { Link } from "@/shared/i18n/navigation";

export const viewport: Viewport = {
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function ProductsLayout({ children }: { children: ReactNode }) {
  const t = useTranslations("products");

  return (
    // `dark` scopes Tailwind dark variants; data-store switches the page tokens (products.css).
    <div className="store dark" data-store>
      <StoreThemeColor />
      <header className="store-header">
        <Link
          className="store-header-home store-label tap-target rounded-sm"
          href="/"
        >
          minpeter
        </Link>
        <Link
          aria-label={t("navigationLabel")}
          className="tap-target inline-flex rounded-sm"
          href="/products"
        >
          <Image
            alt=""
            aria-hidden="true"
            className="site-logo"
            height={28}
            priority
            src="/assets/signature-mark.svg"
            width={28}
          />
        </Link>
        <Suspense
          fallback={
            <span aria-hidden="true" className="inline-block h-[22px] w-11" />
          }
        >
          <LanguageSelector className="text-xs" />
        </Suspense>
      </header>
      {children}
    </div>
  );
}
