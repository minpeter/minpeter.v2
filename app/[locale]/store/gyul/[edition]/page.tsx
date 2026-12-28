import type { Metadata, Route } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { createTranslator } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { GyulEditionStage } from "@/components/gyul-edition-stage";
import { GyulWarrantyActions } from "@/components/gyul-warranty-actions";
import { GyulWarrantyCard3D } from "@/components/gyul-warranty-card-3d";
import {
  formatShortSha256,
  GYUL_EDITIONS,
  getGyulEdition,
  gyulTurntableToSpin,
  normalizeGyulEditionParam,
} from "@/shared/gyul-archive";
import { getCachedMessages } from "@/shared/i18n/messages-cache";
import { Link } from "@/shared/i18n/navigation";
import { STORE_BRAND } from "@/shared/products";
import { buildTrackedSmartStoreUrl } from "@/shared/smartstore-url";
import { formatDateLong } from "@/shared/utils/date";
import {
  createMetadata,
  createNotFoundMetadata,
  getLocalizedPath,
  resolveLocale,
} from "@/shared/utils/metadata";

// Unlisted params resolve before streaming starts so invalid editions return a real HTTP 404.
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return GYUL_EDITIONS.map((entry) => ({ edition: entry.edition }));
}

export async function generateMetadata(
  props: PageProps<"/[locale]/store/gyul/[edition]">
): Promise<Metadata> {
  const { edition: rawEdition } = await props.params;
  const normalized = normalizeGyulEditionParam(rawEdition);
  const record = normalized ? getGyulEdition(normalized) : undefined;
  const [rawLocale, t, tRoot] = await Promise.all([
    getLocale(),
    getTranslations("gyulArchive"),
    getTranslations(),
  ]);
  const locale = resolveLocale(rawLocale);

  if (!record) {
    return createNotFoundMetadata({
      description: tRoot("notFound.description"),
      locale,
    });
  }

  return createMetadata({
    description: t("editionSeoDescription", {
      code: record.code,
      edition: record.edition,
      seed: String(record.seed),
    }),
    image: {
      alt: t("editionSeoTitle", { edition: record.edition }),
      url: record.assets.og,
    },
    locale,
    path: `/store/gyul/${record.edition}`,
    title: t("editionSeoTitle", { edition: record.edition }),
  });
}

export default async function Page(
  props: PageProps<"/[locale]/store/gyul/[edition]">
) {
  const { edition: rawEdition, locale: routeLocale } = await props.params;
  const locale = resolveLocale(routeLocale);

  const normalized = normalizeGyulEditionParam(rawEdition);
  const record = normalized ? getGyulEdition(normalized) : undefined;

  if (!record) {
    notFound();
  }

  // Canonicalize shorthand URLs (e.g. `/store/gyul/88` -> `/store/gyul/088`).
  if (rawEdition !== record.edition) {
    permanentRedirect(
      getLocalizedPath(locale, `/store/gyul/${record.edition}`) as Route
    );
  }

  const messages = await getCachedMessages(locale);
  const t = createTranslator({ locale, messages, namespace: "gyulArchive" });
  const tProducts = createTranslator({
    locale,
    messages,
    namespace: "products",
  });

  const canonicalUrl = `${STORE_BRAND.siteUrl}${getLocalizedPath(
    locale,
    `/store/gyul/${record.edition}`
  )}`;

  const turntable = record.turntable
    ? {
        lighter: gyulTurntableToSpin(record.turntable.lighter),
        sleeve: gyulTurntableToSpin(record.turntable.sleeve),
      }
    : undefined;

  const cardCopy = {
    backAlt: t("cardBackAlt", {
      edition: record.edition,
      seed: String(record.seed),
    }),
    backLabel: t("sideBack"),
    frontAlt: t("cardFrontAlt", { edition: record.edition }),
    frontLabel: t("sideFront"),
    hint: t("cardHint"),
    stageLabel: t("cardStageLabel", { edition: record.edition }),
  };

  return (
    <article
      className="store-product gyul-certificate-page"
      data-testid="gyul-certificate-page"
    >
      <div className="gyul-certificate-grid">
        <section
          aria-label={t("cardSectionLabel", { edition: record.edition })}
          className="gyul-certificate-visual"
        >
          <Suspense
            fallback={
              <GyulWarrantyCard3D
                backSrc={record.assets.backWebp}
                copy={cardCopy}
                frontSrc={record.assets.frontWebp}
              />
            }
          >
            <GyulEditionStage
              backSrc={record.assets.backWebp}
              copy={{
                backAlt: cardCopy.backAlt,
                backLabel: cardCopy.backLabel,
                cardHint: cardCopy.hint,
                frontAlt: cardCopy.frontAlt,
                frontLabel: cardCopy.frontLabel,
                modeLabel: t("stageModeLabel"),
                modes: {
                  card: t("stageModeCard"),
                  object: t("stageModeObject"),
                },
                objectHint: t("objectHint"),
                spinLighter: tProducts("gyulCustomization.lighterPreviewLabel"),
                spinSleeve: tProducts("gyulCustomization.sleevePreviewLabel"),
                stageLabel: cardCopy.stageLabel,
                viewLabel: tProducts("gyulCustomization.viewLabel"),
                views: {
                  lighter: tProducts("gyulCustomization.views.lighter"),
                  sleeve: tProducts("gyulCustomization.views.sleeve"),
                },
              }}
              frontSrc={record.assets.frontWebp}
              turntable={turntable}
            />
          </Suspense>
        </section>

        <section className="gyul-certificate-sidebar">
          <nav aria-label={t("breadcrumbLabel")} className="gyul-breadcrumb">
            <Link
              className="store-aeo-link store-label"
              href={"/store/gyul" as never}
            >
              ← {t("backToArchive")}
            </Link>
          </nav>

          <header className="gyul-certificate-heading">
            <div className="gyul-certificate-title-row">
              <h1>{t("title")}</h1>
              <span
                className="gyul-certificate-edition"
                data-testid="gyul-edition-badge"
              >
                #{record.edition}
              </span>
            </div>
            <p className="store-label gyul-certificate-sub">
              <span>{t("oneOfOneBadge")}</span>
              <span>/</span>
              <span>{t(`status.${record.status}`)}</span>
            </p>
            <p className="store-prose">
              {record.edition === "088"
                ? t("certificateLeadRevisedRender")
                : t("certificateLead")}
            </p>
          </header>

          <GyulWarrantyActions
            backDownload={record.assets.backDownload}
            backFilename={`GYUL-${record.edition}-back.png`}
            canonicalUrl={canonicalUrl}
            copy={{
              copiedHash: t("copiedHash"),
              copiedLink: t("copiedLink"),
              copyHash: t("copyHash"),
              copyLink: t("copyLink"),
              downloadBack: t("downloadBack"),
              downloadFront: t("downloadFront"),
              shareLink: t("copyLink"),
              shareTitle: t("editionSeoTitle", { edition: record.edition }),
            }}
            frontDownload={record.assets.frontDownload}
            frontFilename={`GYUL-${record.edition}-front.png`}
            sha256={record.sha256}
          />

          <dl className="gyul-ledger" data-testid="gyul-provenance-ledger">
            <div className="gyul-ledger-row">
              <dt className="store-label">{t("ledger.code")}</dt>
              <dd className="store-label">{record.code}</dd>
            </div>
            <div className="gyul-ledger-row">
              <dt className="store-label">{t("ledger.seed")}</dt>
              <dd className="store-label">
                SEED {record.seed} · {t("ledger.seedNote")}
              </dd>
            </div>
            <div className="gyul-ledger-row">
              <dt className="store-label">{t("ledger.issued")}</dt>
              <dd className="store-label">{formatDateLong(record.issuedAt)}</dd>
            </div>
            <div className="gyul-ledger-row">
              <dt className="store-label">{t("ledger.finish")}</dt>
              <dd className="store-label">{record.finish}</dd>
            </div>
            <div className="gyul-ledger-row">
              <dt className="store-label">{t("ledger.fit")}</dt>
              <dd className="store-label">{record.fit}</dd>
            </div>
            <div className="gyul-ledger-row">
              <dt className="store-label">{t("ledger.fingerprint")}</dt>
              <dd
                className="store-label gyul-ledger-hash"
                title={record.sha256}
              >
                {formatShortSha256(record.sha256)}
              </dd>
            </div>
          </dl>

          <details className="store-custom-details gyul-care-details">
            <summary className="store-label">{t("care.heading")}</summary>
            <div className="store-custom-details-body">
              <ul className="store-prose store-details">
                <li>{t("care.fit")}</li>
                <li>{t("care.replace")}</li>
                <li>{t("care.heat")}</li>
              </ul>
            </div>
          </details>

          <div className="gyul-certificate-links">
            <Link className="store-aeo-link store-label" href="/store">
              {t("backToStore")}
            </Link>
            <a
              className="store-aeo-link store-label"
              href={buildTrackedSmartStoreUrl(
                STORE_BRAND.smartStoreUrl,
                `gyul-edition-${record.edition}-store-link`
              )}
              rel="noopener"
              target="_blank"
            >
              {t("smartStoreLink")}
            </a>
          </div>
        </section>
      </div>
    </article>
  );
}
