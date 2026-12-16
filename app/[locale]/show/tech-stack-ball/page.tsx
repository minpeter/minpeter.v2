import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { ShowcaseDetailHeader } from "@/components/showcase-detail-header";
import { createMetadata, createSectionImage } from "@/shared/utils/metadata";

import { PlaygroundWrapper } from "./playground-wrapper";

export async function generateMetadata(): Promise<Metadata> {
  const [locale, t] = await Promise.all([getLocale(), getTranslations()]);
  const title = `minpeter | ${t("showcase.items.techStack.title")}`;

  return createMetadata({
    description: t("showcase.items.techStack.summary"),
    image: createSectionImage(locale, "/show/tech-stack-ball", title),
    locale,
    path: "/show/tech-stack-ball",
    title,
  });
}

export default async function Page() {
  const t = await getTranslations();

  return (
    <section className="site-page" data-testid="showcase-detail-shell">
      <ShowcaseDetailHeader
        backLabel={t("back")}
        description={t("showcase.items.techStack.description")}
        href="/show"
        kicker={t("showcase.items.techStack.kicker")}
        navigationLabel={t("showcase.detailNavigationLabel", {
          title: t("showcase.items.techStack.title"),
        })}
        title={t("showcase.items.techStack.title")}
      />

      <PlaygroundWrapper
        className="rounded-none border-0 bg-transparent shadow-none"
        h={400}
        w={800}
      />
    </section>
  );
}
