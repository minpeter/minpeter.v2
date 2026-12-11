import { describe, expect, it } from "vitest";

import {
  countEventsByFilter,
  EVENT_LINKS,
  EVENT_STATS,
  EVENTS,
  filterEvents,
  getEventDisplayDate,
} from "@/shared/events";
import { buildEventsJsonLd } from "@/shared/events-schema";
import en from "@/shared/i18n/en.json";
import ja from "@/shared/i18n/ja.json";
import ko from "@/shared/i18n/ko.json";
import { formatDateLong } from "@/shared/utils/date";

describe("shared/events", () => {
  it("lists all 10 public events in reverse chronological order with unique slugs and valid URLs", () => {
    expect(EVENTS).toHaveLength(10);
    expect(EVENT_STATS).toEqual({
      privateCount: 5,
      publicCount: 10,
      totalHosted: 15,
    });

    const slugs = new Set(EVENTS.map((event) => event.slug));
    expect(slugs.size).toBe(EVENTS.length);

    for (let index = 1; index < EVENTS.length; index += 1) {
      expect(EVENTS[index - 1].date >= EVENTS[index].date).toBe(true);
    }

    for (const event of EVENTS) {
      expect(new URL(event.lumaUrl).hostname).toBe("luma.com");
      for (const extra of event.extraLinks ?? []) {
        expect(new URL(extra.href).protocol).toBe("https:");
      }
    }

    expect(new URL(EVENT_LINKS.lumaProfile).pathname).toBe("/user/minpeter");
  });

  it("has complete i18n copy for every event key across ko, en, and ja", () => {
    for (const catalog of [ko, en, ja]) {
      for (const event of EVENTS) {
        const copy = catalog.events.items[event.key];
        expect(copy.title.length).toBeGreaterThan(0);
        expect(copy.location.length).toBeGreaterThan(0);
        expect(copy.description.length).toBeGreaterThan(0);
      }
    }
  });

  it("filters and counts events accurately by role", () => {
    expect(countEventsByFilter(EVENTS)).toEqual({
      all: 10,
      "co-host": 9,
      created: 3,
      speaker: 2,
    });

    expect(
      filterEvents(EVENTS, "created").map((event) => event.slug)
    ).toStrictEqual([
      "omarchy-seoul-meetup-001",
      "omocon-seoul-hashed",
      "ignition-2026",
    ]);

    expect(
      filterEvents(EVENTS, "speaker").map((event) => event.slug)
    ).toStrictEqual(["ralphthon-ulw-wrapup", "ignition-2026"]);

    expect(filterEvents(EVENTS, "all")).toBe(EVENTS);
  });

  it("anchors display dates without timezone drift", () => {
    const sfEvent = EVENTS.find((event) => event.slug === "omocon-sf-1st");
    expect(sfEvent).toBeDefined();
    expect(formatDateLong(getEventDisplayDate(sfEvent?.date ?? ""))).toBe(
      "26. 03. 28."
    );
  });

  it("builds valid CollectionPage + BreadcrumbList JSON-LD", () => {
    const schema = buildEventsJsonLd({
      description: ko.events.metadataDescription,
      eventsLabel: ko.events.kicker,
      homeLabel: "minpeter",
      items: EVENTS.map((event) => ({
        description: ko.events.items[event.key].description,
        endIso: event.endIso,
        location: ko.events.items[event.key].location,
        name: ko.events.items[event.key].title,
        startIso: event.startIso,
        url: event.lumaUrl,
      })),
      locale: "ko",
    });

    expect(schema["@context"]).toBe("https://schema.org");
    expect(schema["@graph"]).toHaveLength(2);
    const [collection] = schema["@graph"];
    expect(collection["@type"]).toBe("CollectionPage");
    expect(collection.url).toBe("https://minpeter.com/events");
    expect(collection.mainEntity["@type"]).toBe("ItemList");
    expect(collection.mainEntity.numberOfItems).toBe(EVENTS.length);
    expect(collection.mainEntity.itemListElement).toHaveLength(EVENTS.length);
    expect(collection.mainEntity.itemListElement[0]?.item.name).toBe(
      ko.events.items.omarchySeoul001.title
    );
    expect(collection.mainEntity.itemListElement.at(-1)?.item.name).toBe(
      ko.events.items.ignition2026.title
    );
  });
});
