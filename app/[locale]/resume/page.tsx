import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { BusinessCard3D } from "@/components/business-card-3d";
import { SiteIntro, SiteNav } from "@/components/site-nav";
import { Link } from "@/shared/i18n/navigation";
import { createMetadata, createSectionImage } from "@/shared/utils/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const [locale, t] = await Promise.all([getLocale(), getTranslations()]);
  const title = `minpeter | ${t("resume.kicker")}`;

  return createMetadata({
    description: t("resume.metadataDescription"),
    image: createSectionImage(locale, "/resume", title),
    locale,
    path: "/resume",
    title,
  });
}

export default async function Page() {
  const t = await getTranslations();

  return (
    <section className="site-page resume-page">
      <header>
        <SiteNav
          home={{ href: "/", label: t("backToHome") }}
          navigationLabel={t("resume.navigationLabel")}
        />
        <SiteIntro
          description={t("resume.description")}
          kicker={t("resume.kicker")}
          title={t("resume.title")}
        />
      </header>

      <BusinessCard3D
        copy={{
          focus: t("resume.card.focus"),
          linksLabel: t("resume.card.linksLabel"),
          location: t("resume.card.location"),
          primaryName: t("resume.card.primaryName"),
          role: t("resume.card.role"),
          secondaryName: t("resume.card.secondaryName"),
          sectionLabel: t("resume.card.sectionLabel"),
          stageLabel: t("resume.card.stageLabel"),
        }}
      />

      <section aria-labelledby="resume-status" className="resume-message">
        <h2 className="resume-message-title" id="resume-status">
          {t("resume.statusTitle")}
        </h2>
        <p className="resume-message-description">
          {t("resume.statusDescription")}
        </p>
        <Link className="resume-home-link tap-target" href="/">
          {t("resume.homeLabel")} <span aria-hidden="true">→</span>
        </Link>
      </section>
    </section>
  );
}
