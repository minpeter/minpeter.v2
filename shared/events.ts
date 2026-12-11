export const EVENT_LINKS = {
  lumaProfile: "https://luma.com/user/minpeter",
} as const;

export const EVENT_FILTERS = ["all", "created", "co-host", "speaker"] as const;
export type EventFilter = (typeof EVENT_FILTERS)[number];

type EventRole =
  | "solo-host"
  | "creator"
  | "co-host"
  | "speaker"
  | "starter-kit";

type EventExtraLinkKind = "archive" | "fieldNote" | "starterKit";

interface EventExtraLink {
  href: string;
  kind: EventExtraLinkKind;
  label?: string;
}

type EventKey =
  | "omarchySeoul001"
  | "worldCupCodexBuildDay"
  | "pokemonTrainerHarness"
  | "bwUltrawork"
  | "hermesAgentSeoul"
  | "cmuxAimHackathon"
  | "omoconSeoulHashed"
  | "ralphthonUlwWrapup"
  | "omoconSf1st"
  | "ignition2026";

export interface EventItem {
  /** Number of attendees or registrants when publicly recorded on Luma. */
  attendees?: number;
  /** Square cover poster path under `public/assets/events/`. */
  cover: string;
  /** Event calendar date in YYYY-MM-DD (local to the primary venue). */
  date: string;
  /** ISO-8601 end timestamp with explicit timezone offset. */
  endIso: string;
  /** Related external links beyond the primary Luma page. */
  extraLinks?: readonly EventExtraLink[];
  /** Message key under `events.items.<key>`. */
  key: EventKey;
  /** Primary public Luma event URL. */
  lumaUrl: string;
  /** Roles held by minpeter in this event. */
  roles: readonly EventRole[];
  /** Stable identifier for React keys and DOM attributes. */
  slug: string;
  /** ISO-8601 start timestamp with explicit timezone offset. */
  startIso: string;
}

/**
 * Public events hosted or co-hosted by minpeter, sorted newest first.
 * Add new events here along with matching `events.items.<key>` entries in ko/en/ja.json.
 */
export const EVENTS: readonly EventItem[] = [
  {
    attendees: 14,
    cover: "/assets/events/omarchy-seoul-meetup-001.webp",
    date: "2026-09-12",
    endIso: "2026-09-12T17:00:00+09:00",
    extraLinks: [
      {
        href: "https://omarchyarchive.com/posts/minpeter-omarchy-seoul-meetup-001",
        kind: "archive",
      },
    ],
    key: "omarchySeoul001",
    lumaUrl: "https://luma.com/e6b115nm",
    roles: ["solo-host"],
    slug: "omarchy-seoul-meetup-001",
    startIso: "2026-09-12T14:00:00+09:00",
  },
  {
    cover: "/assets/events/world-cup-codex-build-day.webp",
    date: "2026-06-28",
    endIso: "2026-06-28T13:00:00+09:00",
    key: "worldCupCodexBuildDay",
    lumaUrl: "https://luma.com/s0a1otj0",
    roles: ["co-host"],
    slug: "world-cup-codex-build-day",
    startIso: "2026-06-28T10:00:00+09:00",
  },
  {
    attendees: 17,
    cover: "/assets/events/pokemon-trainer-harness.webp",
    date: "2026-06-06",
    endIso: "2026-06-06T15:00:00+09:00",
    extraLinks: [
      {
        href: "https://github.com/minpeter/pss-mgba",
        kind: "starterKit",
        label: "pss-mgba",
      },
      {
        href: "https://frontiernote.com/field-notes/first-map",
        kind: "fieldNote",
      },
    ],
    key: "pokemonTrainerHarness",
    lumaUrl: "https://luma.com/izrwu9dk",
    roles: ["co-host", "starter-kit"],
    slug: "pokemon-trainer-harness",
    startIso: "2026-06-06T11:00:00+09:00",
  },
  {
    attendees: 9,
    cover: "/assets/events/bw-ultrawork.webp",
    date: "2026-05-23",
    endIso: "2026-05-23T15:00:00+09:00",
    key: "bwUltrawork",
    lumaUrl: "https://luma.com/u0ijkpby",
    roles: ["co-host"],
    slug: "bw-ultrawork",
    startIso: "2026-05-23T12:00:00+09:00",
  },
  {
    cover: "/assets/events/hermes-agent-seoul.webp",
    date: "2026-05-09",
    endIso: "2026-05-09T18:00:00+09:00",
    key: "hermesAgentSeoul",
    lumaUrl: "https://luma.com/1cwwvh0p",
    roles: ["co-host"],
    slug: "hermes-agent-seoul",
    startIso: "2026-05-09T13:00:00+09:00",
  },
  {
    attendees: 356,
    cover: "/assets/events/cmux-aim-hackathon-seoul.webp",
    date: "2026-04-26",
    endIso: "2026-04-26T20:00:00+09:00",
    key: "cmuxAimHackathon",
    lumaUrl: "https://luma.com/zun4wf73",
    roles: ["co-host"],
    slug: "cmux-aim-hackathon-seoul",
    startIso: "2026-04-26T08:00:00+09:00",
  },
  {
    attendees: 252,
    cover: "/assets/events/omocon-seoul-hashed.webp",
    date: "2026-04-25",
    endIso: "2026-04-25T17:00:00+09:00",
    key: "omoconSeoulHashed",
    lumaUrl: "https://luma.com/0c78q15u",
    roles: ["creator", "co-host"],
    slug: "omocon-seoul-hashed",
    startIso: "2026-04-25T13:00:00+09:00",
  },
  {
    attendees: 162,
    cover: "/assets/events/ralphthon-ulw-wrapup.webp",
    date: "2026-04-09",
    endIso: "2026-04-09T21:30:00+09:00",
    key: "ralphthonUlwWrapup",
    lumaUrl: "https://luma.com/v0ujgf0w",
    roles: ["co-host", "speaker"],
    slug: "ralphthon-ulw-wrapup",
    startIso: "2026-04-09T19:00:00+09:00",
  },
  {
    attendees: 129,
    cover: "/assets/events/omocon-sf-1st.webp",
    date: "2026-03-28",
    endIso: "2026-03-28T15:00:00-07:00",
    key: "omoconSf1st",
    lumaUrl: "https://luma.com/omocon-sf",
    roles: ["co-host"],
    slug: "omocon-sf-1st",
    startIso: "2026-03-28T11:00:00-07:00",
  },
  {
    attendees: 113,
    cover: "/assets/events/ignition-2026.webp",
    date: "2026-02-27",
    endIso: "2026-02-27T18:00:00+09:00",
    key: "ignition2026",
    lumaUrl: "https://luma.com/ldy5ozkj",
    roles: ["creator", "co-host", "speaker"],
    slug: "ignition-2026",
    startIso: "2026-02-27T12:00:00+09:00",
  },
] as const;

const TOTAL_HOSTED_ON_LUMA = 15;

export const EVENT_STATS = {
  privateCount: TOTAL_HOSTED_ON_LUMA - EVENTS.length,
  publicCount: EVENTS.length,
  totalHosted: TOTAL_HOSTED_ON_LUMA,
} as const;

/** Anchor an event's calendar date at noon KST so `formatDateLong` never shifts a US-timezone event by a day. */
export function getEventDisplayDate(date: string): string {
  return `${date}T12:00:00+09:00`;
}

function matchesEventFilter(event: EventItem, filter: EventFilter): boolean {
  if (filter === "all") {
    return true;
  }
  if (filter === "created") {
    return event.roles.includes("solo-host") || event.roles.includes("creator");
  }
  return event.roles.includes(filter);
}

export function filterEvents(
  events: readonly EventItem[],
  filter: EventFilter
): readonly EventItem[] {
  if (filter === "all") {
    return events;
  }
  return events.filter((event) => matchesEventFilter(event, filter));
}

export function countEventsByFilter(
  events: readonly EventItem[]
): Record<EventFilter, number> {
  return {
    all: events.length,
    "co-host": events.filter((event) => matchesEventFilter(event, "co-host"))
      .length,
    created: events.filter((event) => matchesEventFilter(event, "created"))
      .length,
    speaker: events.filter((event) => matchesEventFilter(event, "speaker"))
      .length,
  };
}
