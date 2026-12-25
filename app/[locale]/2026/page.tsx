import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { SiteNavSkeleton } from "@/components/site-nav";
import { Skeleton } from "@/components/ui/skeleton";
import {
  createMetadata,
  createSectionImage,
  resolveLocale,
} from "@/shared/utils/metadata";

import { Book2026Stage } from "./book-2026-stage";

export async function generateMetadata(): Promise<Metadata> {
  const [rawLocale, t] = await Promise.all([getLocale(), getTranslations()]);
  const locale = resolveLocale(rawLocale);
  const title = `minpeter | ${t("book2026.kicker")}`;

  return createMetadata({
    description: t("book2026.metadataDescription"),
    image: createSectionImage(locale, "/2026", title),
    locale,
    path: "/2026",
    title,
  });
}

function Book2026Fallback({ label }: { label: string }) {
  return (
    <div
      aria-busy="true"
      className="book2026-shell"
      data-book2026-mode="3d"
      data-book2026-page=""
    >
      <header className="book2026-topbar">
        <SiteNavSkeleton tools />
      </header>
      <div className="flex h-dvh flex-col items-center justify-center gap-3">
        <Skeleton className="h-96 w-68 rounded-sm" />
        <p className="text-muted-foreground text-xs">{label}</p>
      </div>
    </div>
  );
}

export default async function Page() {
  const t = await getTranslations();

  const copy = {
    closeViewer: t("book2026.closeViewer"),
    fallbackNotice: t("book2026.fallbackNotice"),
    gallerySubtitle: t("book2026.gallerySubtitle"),
    homeLabel: t("backToHome"),
    navigationLabel: t("book2026.navigationLabel"),
    openSpread: t("book2026.openSpread"),
    title: t("book2026.title"),
    view3d: t("book2026.view3d"),
    viewGallery: t("book2026.viewGallery"),
    viewerTitle: t("book2026.viewerTitle"),
  };

  return (
    <Suspense fallback={<Book2026Fallback label={t("book2026.loadingBook")} />}>
      <Book2026Stage copy={copy} />
    </Suspense>
  );
}
