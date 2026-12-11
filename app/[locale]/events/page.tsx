import { Calendar } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { JsonLd } from "@/components/json-ld";
import { SiteNav } from "@/components/site-nav";
import {
  EVENT_LINKS,
  EVENT_STATS,
  EVENTS,
  getEventDisplayDate,
} from "@/shared/events";
import { buildEventsJsonLd } from "@/shared/events-schema";
import { formatDateLong } from "@/shared/utils/date";
import {
  createMetadata,
  createSectionImage,
  resolveLocale,
} from "@/shared/utils/metadata";
import { cn } from "@/shared/utils/tailwind";

import { EventsMarqueeSection } from "./events-marquee-section";

export async function generateMetadata(): Promise<Metadata> {
  const [rawLocale, t] = await Promise.all([getLocale(), getTranslations()]);
  const locale = resolveLocale(rawLocale);
  const title = `minpeter | ${t("events.kicker")}`;

  return createMetadata({
    description: t("events.metadataDescription"),
    image: createSectionImage(locale, "/events", title),
    locale,
    path: "/events",
    title,
  });
}

function LumaProfileLink({ label }: { label: string }) {
  return (
    <a
      className="site-tool tap-target"
      href={EVENT_LINKS.lumaProfile}
      rel="noopener noreferrer"
      target="_blank"
      title={label}
    >
      <Calendar aria-hidden="true" className="h-3 w-3" />
      <span>Luma</span>
    </a>
  );
}

export default async function Page(_props: PageProps<"/[locale]/events">) {
  const [rawLocale, t] = await Promise.all([getLocale(), getTranslations()]);
  const locale = resolveLocale(rawLocale);

  const jsonLd = buildEventsJsonLd({
    description: t("events.metadataDescription"),
    eventsLabel: t("events.kicker"),
    homeLabel: "minpeter",
    items: EVENTS.map((event) => ({
      description: t(`events.items.${event.key}.description`),
      endIso: event.endIso,
      location: t(`events.items.${event.key}.location`),
      name: t(`events.items.${event.key}.title`),
      startIso: event.startIso,
      url: event.lumaUrl,
    })),
    locale,
  });

  const nav = (
    <SiteNav
      home={{ href: "/", label: t("backToHome") }}
      navigationLabel={t("events.navigationLabel")}
      tools={<LumaProfileLink label={t("events.lumaProfile")} />}
    />
  );

  const [firstEvent] = EVENTS;
  const keepKoreanWords = locale === "ko";

  const fallback = (
    <div className="events-viewport" data-testid="events-stage">
      <header className="events-topbar">{nav}</header>
      {firstEvent ? (
        <section className="events-readout" data-testid="events-readout">
          <p className="events-readout-kicker">
            {t("events.stageKicker", {
              total: String(EVENT_STATS.totalHosted),
            })}
          </p>
          <h1
            className={cn(
              "events-readout-title",
              keepKoreanWords && "break-keep"
            )}
          >
            {t(`events.items.${firstEvent.key}.title`)}
          </h1>
          <p className="events-readout-meta">
            {[
              formatDateLong(getEventDisplayDate(firstEvent.date)),
              t(`events.items.${firstEvent.key}.location`),
              firstEvent.attendees
                ? t("events.attendees", {
                    count: String(firstEvent.attendees),
                  })
                : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p
            className={cn(
              "events-readout-description",
              keepKoreanWords && "break-keep"
            )}
          >
            {t(`events.items.${firstEvent.key}.description`)}
          </p>
        </section>
      ) : null}
    </div>
  );

  return (
    <div className="events-shell" data-events-page="" data-testid="events-page">
      <JsonLd data={jsonLd} />
      <Suspense fallback={fallback}>
        <EventsMarqueeSection events={EVENTS} header={nav} />
      </Suspense>
    </div>
  );
}
