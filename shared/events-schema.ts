import type { LocaleCode } from "@/shared/constants/locales";
import { STORE_BRAND } from "@/shared/products";
import { getLocalizedPath } from "@/shared/utils/metadata";

export function buildEventsJsonLd({
  description,
  eventsLabel,
  homeLabel,
  items,
  locale,
}: {
  description: string;
  eventsLabel: string;
  homeLabel: string;
  items: readonly {
    description: string;
    endIso: string;
    location: string;
    name: string;
    startIso: string;
    url: string;
  }[];
  locale: LocaleCode;
}) {
  const origin = STORE_BRAND.siteUrl;
  const homeUrl = new URL(getLocalizedPath(locale, "/"), origin).toString();
  const eventsUrl = new URL(
    getLocalizedPath(locale, "/events"),
    origin
  ).toString();

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        description,
        inLanguage: locale,
        mainEntity: {
          "@type": "ItemList",
          itemListElement: items.map((item, index) => ({
            "@type": "ListItem",
            item: {
              "@type": "Event",
              description: item.description,
              endDate: item.endIso,
              location: {
                "@type": "Place",
                name: item.location,
              },
              name: item.name,
              organizer: {
                "@id": `${origin}/#minpeter`,
                "@type": "Person",
                name: "Woonggi Min",
                url: homeUrl,
              },
              startDate: item.startIso,
              url: item.url,
            },
            position: index + 1,
          })),
          numberOfItems: items.length,
        },
        name: `minpeter | ${eventsLabel}`,
        url: eventsUrl,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            item: homeUrl,
            name: homeLabel,
            position: 1,
          },
          {
            "@type": "ListItem",
            item: eventsUrl,
            name: eventsLabel,
            position: 2,
          },
        ],
      },
    ] as const,
  };
}
