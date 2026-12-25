import type { ReactNode } from "react";
import { useId } from "react";

import type { LiquidwareQuote } from "./liquidware-match-cut.data";
import styles from "./liquidware-match-cut.module.css";

/* -------------------------------------------------------------------------- */
/* Art direction                                                              */
/* -------------------------------------------------------------------------- */

export type Medium =
  "blog" | "json" | "medium" | "phone" | "print" | "publish" | "search" | "web";

type Stroke = "box" | "dry" | "fall" | "quick" | "rise" | "round" | "twice";

interface Setting {
  readonly isDim?: boolean;
  readonly medium: Medium;
  readonly stroke: Stroke;
}

/**
 * Each record is staged in a distinct archival medium. No two neighbours share
 * a medium (including the wrap from frame 19 back to frame 1), alternating type
 * registers (sans / serif / mono) and physical framing around the locked word.
 */
const SETTINGS: Readonly<Record<string, Setting | undefined>> = {
  "aaronbyrne00-2026": { isDim: true, medium: "search", stroke: "quick" },
  "acercamientos-quote-2026": { medium: "phone", stroke: "round" },
  "acercamientos-reply-2026": { medium: "print", stroke: "fall" },
  "altimor-2024": { medium: "publish", stroke: "twice" },
  "amdaddeo-2026": { medium: "phone", stroke: "round" },
  "ben8t-2026": { medium: "print", stroke: "rise" },
  "clvpty-2026": { medium: "web", stroke: "quick" },
  "fortysevenfx-2024": { medium: "web", stroke: "rise" },
  "gakonst-2026": { medium: "publish", stroke: "twice" },
  "julianmhess-2024": { medium: "print", stroke: "dry" },
  "katoshi-2025": { medium: "medium", stroke: "fall" },
  "kiter-js-2026": { isDim: true, medium: "web", stroke: "twice" },
  "minpeter-blog-en-2026": { medium: "blog", stroke: "rise" },
  "minpeter-en-2026": { medium: "publish", stroke: "rise" },
  "mjaureguizar-2026": { medium: "json", stroke: "box" },
  "oneirophrenla-2024": { isDim: true, medium: "search", stroke: "fall" },
  "steve-dv-2026": { isDim: true, medium: "search", stroke: "quick" },
  "tainanfidelis-2026": { medium: "json", stroke: "box" },
  "yfactr-2024": { medium: "phone", stroke: "round" },
};

export function settingOf(quote: LiquidwareQuote): Setting {
  const setting = SETTINGS[quote.id];
  if (setting) {
    return setting;
  }
  if (quote.kind !== "x") {
    return { medium: quote.kind, stroke: "rise" };
  }
  return {
    medium: quote.replyingTo === undefined ? "web" : "search",
    stroke: "rise",
  };
}

/* -------------------------------------------------------------------------- */
/* Verbatim text                                                              */
/* -------------------------------------------------------------------------- */

/** Mentions and hashtags; X does not link purely numeric tags such as "#1". */
const ENTITY_RE = /(?<entity>[@#](?!\d+\b)\w*)/u;
const PROTOCOL_RE = /^https?:\/\//u;
const WHITESPACE_RE = /\s+/u;
const STARTS_LOOSE_RE = /^(?:$|\s)/u;
const ENDS_LOOSE_RE = /(?:^|\s)$/u;

function tokenize(text: string) {
  const tokens: { isEntity: boolean; key: string; text: string }[] = [];
  let offset = 0;
  for (const part of text.split(ENTITY_RE)) {
    if (part) {
      tokens.push({
        isEntity: ENTITY_RE.test(part),
        key: `${offset}:${part}`,
        text: part,
      });
    }
    offset += part.length;
  }
  return tokens;
}

/** X lifts leading reply mentions out of the text into "Replying to". */
function withoutReplyPrefix(text: string, replyingTo?: string): string {
  let rest = text;
  for (const handle of replyingTo?.split(" ") ?? []) {
    if (rest.startsWith(`${handle} `)) {
      rest = rest.slice(handle.length + 1);
    }
  }
  return rest;
}

function verbatim(quote: LiquidwareQuote): string {
  return [
    ...(quote.paragraphsBefore ?? []),
    `${quote.targetBefore}${quote.keyword}${quote.targetAfter}`,
    ...(quote.paragraphsAfter ?? []),
  ].join(" ");
}

const postedOn = (quote: LiquidwareQuote) =>
  quote.timestampLabel.split(" · ").at(-1);

const addressOf = (quote: LiquidwareQuote) =>
  quote.url?.replace(PROTOCOL_RE, "") ?? "x.com";

function RichText({ text }: { readonly text: string }) {
  return tokenize(text).map((token) =>
    token.isEntity ? (
      <span className={styles.entity} key={token.key}>
        {token.text}
      </span>
    ) : (
      token.text
    )
  );
}

/* -------------------------------------------------------------------------- */
/* The marker                                                                 */
/* -------------------------------------------------------------------------- */

/** Clean hand-drawn chisel felt-tip highlighter outlines stretched over the word. */
const STROKES: Readonly<Record<Stroke, string>> = {
  box: "M0.5 3.5H99.5V36.5H0.5Z",
  dry: "M1 5.5C22 3.5 48 4.8 72 3.2C84 2.5 93 3 98.5 3.4C99.5 10 98.4 16 99 22C98.2 28 99.4 32 97.6 35.8C76 34.8 52 37.2 31 36.2C18 35.8 8 37.5 1 36.4C2.2 30 0.6 23 1.6 16.5C2.1 12 0.5 8.5 1 5.5Z",
  fall: "M0.8 2.5C17 1.6 36 4.2 56 4.2C73 4.6 87 6.8 99.2 6.8C98.4 13 99.6 19 98.6 25C98 30 99 34 97.8 38.2C79 38.2 61 35.6 41 35.6C25 35.2 11 33.8 1.5 32.8C2.4 26 0.4 21 1.3 14C1.9 9 0.2 6 0.8 2.5Z",
  quick:
    "M1.8 7.5C24 4.2 52 6.2 77 4C86 3.2 95 3.8 99.5 5.5C98 11 99.2 17 98 22.5C97 27.5 95.5 31.5 93 33.8C70 32.6 44 35.6 21 34.8C13 34.8 6 36.8 0.5 35C1.8 29 0.8 22 1.8 16.5C2.2 13.5 1 10 1.8 7.5Z",
  rise: "M1.4 7.5C18 4.8 41 5.8 63 3.8C78 2.6 90 2.9 98.8 1.6C98 7.5 99.4 13.5 98.4 19.5C97.8 25.5 99 30.2 97.4 34.2C80 33.6 61 36.4 42 35.8C27 35.3 13 37.6 2.2 37C3.2 30.8 0.6 25 1.8 19C2.3 15 0.8 11 1.4 7.5Z",
  round:
    "M3.5 3.2C30 1.8 70 4.2 96.5 2.8C100.5 5.5 100.5 33.8 96.5 36.8C70 38.2 31 35.6 3.5 37.2C-0.5 34.6 -0.5 6.2 3.5 3.2Z",
  twice:
    "M1.8 4C30 2.6 64 4.8 98 2.4C99.4 7.2 98.4 12.2 99.6 17.2C98.6 22.2 99.6 27 97.6 32C98.8 34.2 96 36.8 90.5 36.4C62 35.4 31 38.2 2.8 36.8C0.8 34 1.5 30 0.4 26C1.6 20 0.7 14 1.2 10C0.7 8 1.2 6 1.8 4Z",
};

/** Subtle translucent second pass where the felt overlapped itself. */
const SECOND_PASS =
  "M3 20.5C31 18 66 20.2 97 17.2C98 23 97 28 96 32C66 31.5 31 33.4 3.5 32.4C2.6 29 3.5 25 3 20.5Z";

function Marker({ quote }: { readonly quote: LiquidwareQuote }) {
  const { medium, stroke } = settingOf(quote);
  const feltId = useId();
  const isFelt = medium === "print" || medium === "blog";
  return (
    <mark className={styles.keyword} data-keyword={quote.keyword}>
      {quote.keyword}
      {/* Felt ink + crisp dark word copy, allowing live wipe-in on opener & landing. */}
      <span
        className={styles.ink}
        data-loose-end={STARTS_LOOSE_RE.test(quote.targetAfter)}
        data-loose-start={ENDS_LOOSE_RE.test(quote.targetBefore)}
      >
        <svg
          aria-hidden="true"
          className={styles.stroke}
          focusable="false"
          preserveAspectRatio="none"
          viewBox="0 0 100 40"
        >
          {isFelt ? (
            <linearGradient id={feltId}>
              <stop className={styles.pool} offset="0" />
              <stop className={styles.felt} offset="0.08" />
              <stop className={styles.felt} offset="0.92" />
              <stop className={styles.pool} offset="1" />
            </linearGradient>
          ) : null}
          <path
            d={STROKES[stroke]}
            fill={isFelt ? `url(#${feltId})` : undefined}
          />
          {isFelt ? <path className={styles.pass} d={SECOND_PASS} /> : null}
        </svg>
        <span className={styles.inked}>{quote.keyword}</span>
      </span>
    </mark>
  );
}

interface PassageProps {
  readonly isSubject?: boolean;
  readonly quote: LiquidwareQuote;
}

/** The sentence containing the word. Only the subject's keyword is marked. */
function KeywordLine({ isSubject = false, quote }: PassageProps) {
  return (
    <>
      <RichText
        text={withoutReplyPrefix(quote.targetBefore, quote.replyingTo)}
      />
      {isSubject ? <Marker quote={quote} /> : quote.keyword}
      <RichText text={quote.targetAfter} />
    </>
  );
}

function Passage({ isSubject, quote }: PassageProps) {
  return (
    <div className={styles.passage}>
      {quote.paragraphsBefore?.map((paragraph) => (
        <div key={paragraph}>
          <RichText text={withoutReplyPrefix(paragraph, quote.replyingTo)} />
        </div>
      ))}
      <div>
        <KeywordLine isSubject={isSubject} quote={quote} />
      </div>
      {quote.paragraphsAfter?.map((paragraph) => (
        <div key={paragraph}>
          <RichText text={paragraph} />
        </div>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Shared capture anatomy                                                     */
/* -------------------------------------------------------------------------- */

const ICONS = {
  back: "M20 12H4.5M11 5.5 4.5 12l6.5 6.5",
  bell: "M6 10a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 15 6 10zM10 20h4",
  bookmark: "M6 4.5h12V20l-6-4.5L6 20z",
  chevronLeft: "M14.5 6 8.5 12l6 6",
  home: "M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z",
  like: "M12 20.5C6.5 17 3.5 13.6 3.5 9.7A4.7 4.7 0 0 1 12 7a4.7 4.7 0 0 1 8.5 2.7c0 3.9-3 7.3-8.5 10.8z",
  lock: "M6.5 11h11v8.5h-11zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  mail: "M3.5 5.5h17v13h-17zM4 6.5l8 6.5 8-6.5",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  reply: "M9.5 4h5a6.5 6.5 0 0 1 1 12.9L10 21v-4h-.5a6.5 6.5 0 0 1 0-13z",
  repost:
    "M2.5 9l3-3 3 3M13 18H7.5a2 2 0 0 1-2-2V6.5M21.5 15l-3 3-3-3M11 6h5.5a2 2 0 0 1 2 2v9.5",
  search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5l5 5",
  share:
    "M12 15V4M7.5 8 12 3.5 16.5 8M4.5 14.5V19A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-4.5",
  signal: "M4 18v-3M9 18v-6M14 18V9M19 18V6",
  user: "M12 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM5 20c.5-4 3.2-6 7-6s6.5 2 7 6",
  views: "M5 20v-7M10 20V4M15 20v-9M20 20V8",
  wifi: "M3 9.5a13 13 0 0 1 18 0M6.5 13a8 8 0 0 1 11 0M10 16.5a3 3 0 0 1 4 0",
} as const;

function Icon({ name }: { readonly name: keyof typeof ICONS }) {
  return (
    <svg
      aria-hidden="true"
      className={styles.icon}
      data-icon={name}
      focusable="false"
      viewBox="0 0 24 24"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

function XLogo() {
  return (
    <svg
      aria-hidden="true"
      className={styles.logo}
      focusable="false"
      viewBox="0 0 24 24"
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function VerifiedBadge() {
  return (
    <svg
      aria-hidden="true"
      className={styles.verified}
      focusable="false"
      viewBox="0 0 22 22"
    >
      <path d="M20.396 11c-.018-.646-.215-1.275-.57-1.816-.354-.54-.852-.972-1.438-1.246.223-.607.27-1.264.14-1.897-.131-.634-.437-1.218-.882-1.687-.47-.445-1.053-.75-1.687-.882-.633-.13-1.29-.083-1.897.14-.273-.587-.704-1.086-1.245-1.44S11.647 1.62 11 1.604c-.646.017-1.273.213-1.813.568s-.969.854-1.24 1.44c-.608-.223-1.267-.272-1.902-.14-.635.13-1.22.436-1.69.882-.445.47-.749 1.055-.878 1.688-.13.633-.08 1.29.144 1.896-.587.274-1.087.705-1.443 1.245-.356.54-.555 1.17-.574 1.817.02.647.218 1.276.574 1.817.356.54.856.972 1.443 1.245-.224.606-.274 1.263-.144 1.896.13.634.433 1.218.877 1.688.47.443 1.054.747 1.687.878.633.132 1.29.084 1.897-.136.274.586.705 1.084 1.246 1.439.54.354 1.17.551 1.816.569.647-.016 1.276-.213 1.817-.567s.972-.854 1.245-1.44c.604.239 1.266.296 1.903.164.636-.132 1.22-.447 1.68-.907.46-.46.776-1.044.908-1.681s.075-1.299-.165-1.903c.586-.274 1.084-.705 1.439-1.246.354-.54.551-1.17.569-1.816zM9.662 14.85l-3.429-3.428 1.293-1.302 2.072 2.072 4.4-4.794 1.347 1.246z" />
    </svg>
  );
}

/* Crisp typographic monogram avatars — razor sharp at any scale, without fake
   photos or blocky pixel artifacts. */

const TONES = ["a", "b", "c", "d", "e"] as const;

function toneForHandle(handle: string): (typeof TONES)[number] {
  let hash = 0;
  for (const ch of handle) {
    hash = (hash * 31 + (ch.codePointAt(0) ?? 0)) % TONES.length;
  }
  return TONES[hash] ?? "a";
}

function initialsForName(name: string): string {
  const parts = name.trim().split(WHITESPACE_RE).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function Avatar({
  initials,
  small = false,
  tone,
}: {
  readonly initials: string;
  readonly small?: boolean;
  readonly tone: "a" | "b" | "c" | "d" | "e";
}) {
  return (
    <span
      aria-hidden="true"
      className={styles.avatar}
      data-small={small ? "" : undefined}
      data-tone={tone}
    >
      {initials}
    </span>
  );
}

interface BrowserProps {
  readonly address: string;
  /** Whether the settled page frames the browser bar as well. */
  readonly isScene?: boolean;
  readonly title: string;
}

function Browser({ address, isScene, title }: BrowserProps) {
  return (
    <div className={styles.browser}>
      <div className={styles.tabStrip} data-scene={isScene ? "" : undefined}>
        <span className={styles.lights} />
        <span className={styles.browserTab}>{title}</span>
      </div>
      <div className={styles.toolbar}>
        <Icon name="back" />
        <span className={styles.address}>
          <Icon name="lock" />
          {address}
        </span>
        <Icon name="more" />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* X, in the browser and on a phone                                           */
/* -------------------------------------------------------------------------- */

/** X leaves a zero blank. */
const shownCount = (count = "0") => (count === "0" ? "" : count);

function Actions({ quote }: PassageProps) {
  const { metrics } = quote;
  const counters = [
    { count: metrics?.replies, icon: "reply" },
    { count: metrics?.retweets, icon: "repost" },
    { count: metrics?.likes, icon: "like" },
    { count: metrics?.views, icon: "views" },
  ] as const;
  return (
    <div className={styles.actions}>
      {counters.map(({ count, icon }) => (
        <span className={styles.counter} key={icon}>
          <Icon name={icon} />
          {shownCount(count)}
        </span>
      ))}
      <Icon name="bookmark" />
      <Icon name="share" />
    </div>
  );
}

function Attachments({ quote }: PassageProps) {
  return (
    <>
      {quote.quote ? (
        <div className={styles.quoted}>
          <div className={styles.byline}>
            <Avatar
              initials={initialsForName(quote.quote.name)}
              small
              tone={toneForHandle(quote.quote.handle)}
            />
            <span className={styles.name}>{quote.quote.name}</span>
            <span className={styles.handle}>@{quote.quote.handle}</span>
          </div>
          <div>
            <RichText text={quote.quote.text} />
          </div>
        </div>
      ) : null}
      {quote.linkCard ? (
        <div className={styles.linkCard}>
          <span className={styles.linkThumb} />
          <span className={styles.linkText}>
            <span className={styles.handle}>{quote.linkCard.domain}</span>
            {quote.linkCard.title}
          </span>
        </div>
      ) : null}
    </>
  );
}

function ReplyingTo({ quote }: PassageProps) {
  return quote.replyingTo ? (
    <div className={styles.handle}>
      Replying to <RichText text={quote.replyingTo.split(" ").join(" and ")} />
    </div>
  ) : null;
}

/** A post as it appears in a timeline / search feed. */
function FeedPost({ isSubject, quote }: PassageProps) {
  return (
    <div className={styles.feedPost} data-subject={isSubject ? "" : undefined}>
      <Avatar initials={quote.avatarInitials} tone={quote.avatarTone} />
      <div className={styles.feedBody}>
        <div className={styles.byline}>
          <span className={styles.name}>{quote.displayName}</span>
          {quote.verified ? <VerifiedBadge /> : null}
          <span className={styles.handle}>{quote.authorLabel}</span>
          <span className={styles.posted}>· {postedOn(quote)}</span>
          <Icon name="more" />
        </div>
        <ReplyingTo quote={quote} />
        <Passage isSubject={isSubject} quote={quote} />
        <Attachments quote={quote} />
        <Actions quote={quote} />
      </div>
    </div>
  );
}

function Author({
  children,
  quote,
}: PassageProps & { readonly children?: ReactNode }) {
  return (
    <div className={styles.author}>
      <Avatar initials={quote.avatarInitials} tone={quote.avatarTone} />
      <span className={styles.person}>
        <span className={styles.byline}>
          <span className={styles.name}>{quote.displayName}</span>
          {quote.verified ? <VerifiedBadge /> : null}
        </span>
        <span className={styles.handle}>{quote.authorLabel}</span>
      </span>
      {children}
    </div>
  );
}

/** A post opened on its own detail page. */
function OpenPost({ quote }: PassageProps) {
  return (
    <div className={styles.openPost} data-subject="">
      <Author quote={quote}>
        <span className={styles.pill}>Follow</span>
        <Icon name="more" />
      </Author>
      <ReplyingTo quote={quote} />
      <Passage isSubject quote={quote} />
      <Attachments quote={quote} />
      <div className={styles.stamp}>
        {quote.timestampLabel}
        {quote.metrics ? (
          <>
            {" · "}
            <span className={styles.name}>{quote.metrics.views}</span> Views
          </>
        ) : null}
      </div>
      <Actions quote={quote} />
    </div>
  );
}

const RAIL = [
  { icon: "home", label: "Home" },
  { icon: "search", label: "Explore" },
  { icon: "bell", label: "Notifications" },
  { icon: "mail", label: "Chat" },
  { icon: "bookmark", label: "Bookmarks" },
  { icon: "user", label: "Profile" },
  { icon: "more", label: "More" },
] as const;

function Rail() {
  return (
    <div className={styles.rail}>
      <XLogo />
      {RAIL.map(({ icon, label }) => (
        <span className={styles.railItem} key={icon}>
          <Icon name={icon} />
          {label}
        </span>
      ))}
      <span className={styles.railPost}>Post</span>
    </div>
  );
}

interface CaptureProps {
  readonly above?: LiquidwareQuote;
  readonly below?: LiquidwareQuote;
  readonly quote: LiquidwareQuote;
}

function WebCapture({ below, quote }: CaptureProps) {
  return (
    <>
      <Browser
        address={addressOf(quote)}
        title={`${quote.displayName} on X: "${verbatim(quote)}" / X`}
      />
      <div className={styles.columns}>
        <Rail />
        <div className={styles.column}>
          <div className={styles.columnHead}>
            <Icon name="back" />
            Post
          </div>
          <OpenPost quote={quote} />
          <div className={styles.composer}>
            <Avatar initials="ME" tone="b" />
            Post your reply
            <span className={styles.pill}>Reply</span>
          </div>
          <div className={styles.discover}>Discover more</div>
          {below ? <FeedPost quote={below} /> : null}
        </div>
        <div className={styles.aside}>
          <span className={styles.searchField}>
            <Icon name="search" />
            Search
          </span>
          <div className={styles.panel}>
            <span className={styles.panelTitle}>Relevant people</span>
            <Author quote={quote}>
              <span className={styles.pill}>Follow</span>
            </Author>
          </div>
        </div>
      </div>
    </>
  );
}

const SEARCH_TABS = ["Top", "Latest", "People", "Media", "Lists"];

/** Replies & short posts framed inside an X Dim search timeline. */
function SearchCapture({ above, below, quote }: CaptureProps) {
  const query = quote.keyword.toLowerCase();
  return (
    <>
      <Browser
        address={`x.com/search?q=${encodeURIComponent(query)}&src=typed_query`}
        title={`${query} - Search / X`}
      />
      <div className={styles.columns}>
        <Rail />
        <div className={styles.column}>
          <div className={styles.columnHead}>
            <Icon name="back" />
            <span className={styles.searchField}>
              <Icon name="search" />
              {query}
            </span>
          </div>
          <div className={styles.tabs}>
            {SEARCH_TABS.map((tab) => (
              <span data-on={tab === "Top"} key={tab}>
                {tab}
              </span>
            ))}
          </div>
          {above ? <FeedPost quote={above} /> : null}
          <FeedPost isSubject quote={quote} />
          {below ? <FeedPost quote={below} /> : null}
        </div>
        <div className={styles.aside}>
          <div className={styles.panel}>
            <span className={styles.panelTitle}>Search filters</span>
            <span className={styles.name}>People</span>
            <span className={styles.option} data-on="true">
              From anyone
            </span>
            <span className={styles.option}>People you follow</span>
            <span className={styles.name}>Location</span>
            <span className={styles.option} data-on="true">
              Anywhere
            </span>
            <span className={styles.option}>Near you</span>
          </div>
        </div>
      </div>
    </>
  );
}

function PhoneCapture({ below, quote }: CaptureProps) {
  return (
    <div className={styles.phoneDesk}>
      <div className={styles.phone}>
        <div className={styles.statusBar}>
          <span>9:41</span>
          <span className={styles.island} />
          <span className={styles.statusIcons}>
            <Icon name="signal" />
            <Icon name="wifi" />
            <span className={styles.battery} />
          </span>
        </div>
        <div className={styles.phoneNav}>
          <Icon name="chevronLeft" />
          Post
          <Icon name="more" />
        </div>
        <OpenPost quote={quote} />
        {below ? <FeedPost quote={below} /> : null}
        <div className={styles.phoneDock}>
          <div className={styles.phoneReply}>Post your reply</div>
          <div className={styles.phoneTabs}>
            <Icon name="home" />
            <Icon name="search" />
            <Icon name="bell" />
            <Icon name="mail" />
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Editorial embed, API JSON, and archival printout                           */
/* -------------------------------------------------------------------------- */

/** Editorial pull-quote / publish.x.com embed in wide serif. */
function PublishCapture({ quote }: CaptureProps) {
  return (
    <>
      <div className={styles.publishBar}>
        <XLogo />
        <span>publish.x.com</span>
      </div>
      <div className={styles.publishBody}>
        <div className={styles.snippet}>
          {`<blockquote class="twitter-tweet"><p lang="${quote.lang.toLowerCase()}">${verbatim(quote).slice(0, 88)}…</p></blockquote>`}
          <span className={styles.copyCode}>Copy</span>
        </div>
        <div className={styles.quotation} data-subject="">
          <div className={styles.quoteEyebrow}>
            <XLogo />
            <span>{addressOf(quote)}</span>
          </div>
          <Passage isSubject quote={quote} />
          <div className={styles.cite}>
            — {quote.displayName} ({quote.authorLabel}) ·{" "}
            <span className={styles.entity}>{postedOn(quote)}</span>
          </div>
        </div>
      </div>
    </>
  );
}

interface FieldProps {
  readonly children: ReactNode;
  readonly depth: number;
  readonly name?: string;
}

function Field({ children, depth, name }: FieldProps) {
  return (
    <div className={styles.jsonLine}>
      <div style={{ marginInlineStart: `${depth * 2}ch` }}>
        {name ? (
          <span className={styles.jsonKey}>&quot;{name}&quot;</span>
        ) : null}
        {name ? ": " : null}
        {children}
      </div>
    </div>
  );
}

function Text({
  children,
  comma = true,
}: {
  readonly children: ReactNode;
  readonly comma?: boolean;
}) {
  return (
    <>
      <span className={styles.jsonString}>&quot;{children}&quot;</span>
      {comma ? "," : null}
    </>
  );
}

function Count({ children = "0" }: { readonly children?: string }) {
  return (
    <>
      <span className={styles.jsonNumber}>{children}</span>,
    </>
  );
}

const escaped = (text: string) => JSON.stringify(text).slice(1, -1);

const joined = (paragraphs: readonly string[]) =>
  escaped(paragraphs.join("\n\n"));

/** Raw fxtwitter JSON archive capture with line gutter & syntax tokens. */
function JsonCapture({ quote }: CaptureProps) {
  const path = addressOf(quote).replace("x.com", "api.fxtwitter.com");
  return (
    <>
      <Browser address={path} title={path} />
      <div className={styles.jsonShell}>
        <div className={styles.json} data-subject="">
          <Field depth={0}>{"{"}</Field>
          <Field depth={1} name="code">
            <Count>200</Count>
          </Field>
          <Field depth={1} name="tweet">
            {"{"}
          </Field>
          <Field depth={2} name="author">
            {"{ "}
            <span className={styles.jsonKey}>&quot;handle&quot;</span>:{" "}
            <Text comma={false}>{quote.authorLabel}</Text>
            {" },"}
          </Field>
          <Field depth={2} name="created_at">
            <Text>{quote.timestampLabel}</Text>
          </Field>
          <Field depth={2} name="text">
            <Text>
              {joined([...(quote.paragraphsBefore ?? []), quote.targetBefore])}
              <Marker quote={quote} />
              {joined([quote.targetAfter, ...(quote.paragraphsAfter ?? [])])}
            </Text>
          </Field>
          <Field depth={2} name="likes">
            <Count>{quote.metrics?.likes}</Count>
          </Field>
          <Field depth={2} name="views">
            <Count>{quote.metrics?.views}</Count>
          </Field>
          <Field depth={2} name="lang">
            <Text comma={false}>{quote.lang.toLowerCase()}</Text>
          </Field>
          <Field depth={1}>{"}"}</Field>
          <Field depth={0}>{"}"}</Field>
        </div>
      </div>
    </>
  );
}

/** Archival printout sheet resting visibly on a desk cutting mat. */
function PrintCapture({ quote }: CaptureProps) {
  return (
    <div className={styles.pageDesk}>
      <div className={styles.page}>
        <div className={styles.pageEdge}>
          <span>{quote.displayName} on X</span>
          <span>{addressOf(quote)}</span>
        </div>
        <div className={styles.printed} data-subject="">
          <div className={styles.printedName}>{quote.displayName}</div>
          <div className={styles.printedMeta}>
            {quote.authorLabel}
            {quote.replyingTo ? ` · replying to ${quote.replyingTo}` : null}
          </div>
          <Passage isSubject quote={quote} />
          {quote.quote ? (
            <div className={styles.printedQuote}>
              <div className={styles.printedMeta}>
                {quote.quote.name} @{quote.quote.handle}
              </div>
              {quote.quote.text}
            </div>
          ) : null}
          <div className={styles.printedMeta}>
            {quote.timestampLabel} · {quote.metrics?.views} Views
          </div>
        </div>
        <div className={styles.pageEdge}>
          <span>ARCHIVAL PRINT · 1 / 1</span>
          <span>{postedOn(quote)}</span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Medium and this blog                                                       */
/* -------------------------------------------------------------------------- */

function MediumCapture({ quote }: CaptureProps) {
  return (
    <>
      <Browser
        address="medium.com"
        title={`${quote.targetBefore}${quote.keyword}${quote.targetAfter} | by ${quote.displayName} | Medium`}
      />
      <div className={styles.mediumNav}>
        <span className={styles.wordmark}>Medium</span>
        <span className={styles.searchField}>
          <Icon name="search" />
          Search
        </span>
        <span className={styles.mediumWrite}>Write</span>
        <Icon name="bell" />
        <Avatar initials="RD" small tone="c" />
      </div>
      <div className={styles.article} data-subject="">
        <div className={styles.mediumTitle}>
          <KeywordLine isSubject quote={quote} />
        </div>
        <div className={styles.author}>
          <Avatar initials={quote.avatarInitials} tone={quote.avatarTone} />
          <span className={styles.person}>
            <span className={styles.name}>{quote.displayName}</span>
            <span className={styles.handle}>
              {quote.publication} · {quote.timestampLabel}
            </span>
          </span>
          <span className={styles.pill}>Follow</span>
        </div>
        <div className={styles.mediumBar}>
          <Icon name="like" />
          <Icon name="reply" />
          <Icon name="bookmark" />
          <Icon name="share" />
          <Icon name="more" />
        </div>
        {quote.paragraphsAfter?.map((paragraph) => (
          <div className={styles.mediumBody} key={paragraph}>
            {paragraph}
          </div>
        ))}
      </div>
    </>
  );
}

function BlogCapture({ quote }: CaptureProps) {
  const [heading, ...lead] = quote.paragraphsBefore ?? [];
  return (
    <>
      <Browser
        address={quote.publication?.replaceAll(" ", "") ?? quote.authorLabel}
        isScene
        title={quote.displayName}
      />
      <div className={styles.post} data-subject="">
        <div className={styles.postTitle}>{heading}</div>
        {lead.map((paragraph) => (
          <div key={paragraph}>{paragraph}</div>
        ))}
        <div>
          <KeywordLine isSubject quote={quote} />
        </div>
        {quote.paragraphsAfter?.map((paragraph) => (
          <div key={paragraph}>{paragraph}</div>
        ))}
      </div>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* One record, the way it was found                                           */
/* -------------------------------------------------------------------------- */

const CAPTURES = {
  blog: BlogCapture,
  json: JsonCapture,
  medium: MediumCapture,
  phone: PhoneCapture,
  print: PrintCapture,
  publish: PublishCapture,
  search: SearchCapture,
  web: WebCapture,
} as const;

export function Capture(props: CaptureProps) {
  const Surface = CAPTURES[settingOf(props.quote).medium];
  return <Surface {...props} />;
}
