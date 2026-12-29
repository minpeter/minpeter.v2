import type { ReactNode } from "react";

import { formatDateLong } from "@/shared/utils/date";
import { cn } from "@/shared/utils/tailwind";

import { ImageZoom } from "./image-zoom";
import { parseSocialUrl, SocialIcon } from "./social-link";

const STATUS_ID_RE = /^\d+$/u;
const LEADING_AT_OR_SLASH_RE = /^[@/]+/u;
const TRAILING_SLASH_RE = /\/+$/u;

const TALL_PORTRAIT_RATIO = 1.65;
const PORTRAIT_RATIO = 1.05;
const LANDSCAPE_RATIO = 0.95;

export interface CitationMediaItem {
  alt: string;
  height: number;
  src: string;
  width: number;
}

export type CitationMediaAspect =
  "landscape" | "multi" | "none" | "portrait" | "square" | "tall-portrait";

export type CitationMediaLayout = "auto" | "rail" | "stack";

interface TweetQuotedPost {
  author?: string;
  date?: string;
  handle?: string;
  id?: string;
  lang?: string;
  text: string;
  url?: string;
}

interface TweetLabels {
  archived?: string;
  deleted?: string;
  onX?: string;
  replyingTo?: string;
  unavailable?: string;
}

type TweetStatus = "deleted" | "live" | "unavailable";

export interface TweetProps {
  archiveUrl?: string;
  author?: string;
  children?: ReactNode;
  className?: string;
  date?: string;
  handle?: string;
  id?: string;
  labels?: TweetLabels;
  lang?: string;
  media?: CitationMediaItem[];
  mediaLayout?: CitationMediaLayout;
  note?: ReactNode;
  quoted?: TweetQuotedPost;
  replyTo?: string;
  status?: TweetStatus;
  url?: string;
}

function normalizeHandle(raw?: string): string | undefined {
  const cleaned = raw
    ?.trim()
    .replace(LEADING_AT_OR_SLASH_RE, "")
    .replace(TRAILING_SLASH_RE, "")
    .trim();
  return cleaned || undefined;
}

function normalizeStatusId(raw?: string): string | undefined {
  const cleaned = raw?.trim();
  if (!(cleaned && STATUS_ID_RE.test(cleaned))) {
    return undefined;
  }
  return cleaned;
}

export function safeExternalHref(raw?: string): string | undefined {
  if (!raw) {
    return undefined;
  }
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return undefined;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return undefined;
  }
  return parsed.href;
}

function resolveTweetPermalink(input: {
  handle?: string;
  id?: string;
  url?: string;
}): { handle?: string; href?: string; id?: string } {
  const safeUrl = safeExternalHref(input.url);
  const parsedSocial = parseSocialUrl(safeUrl);
  const handle = normalizeHandle(input.handle) ?? parsedSocial?.handle;
  const id = normalizeStatusId(input.id) ?? parsedSocial?.statusId;

  if (safeUrl) {
    if (parsedSocial?.platform === "x" && id) {
      const canonical = handle
        ? `https://x.com/${handle}/status/${id}`
        : `https://x.com/i/web/status/${id}`;
      return { handle, href: canonical, id };
    }
    return { handle, href: safeUrl, id };
  }

  if (id) {
    const canonical = handle
      ? `https://x.com/${handle}/status/${id}`
      : `https://x.com/i/web/status/${id}`;
    return { handle, href: canonical, id };
  }

  if (handle) {
    return { handle, href: `https://x.com/${handle}` };
  }

  return {};
}

export function formatSafeDate(date?: string): string | undefined {
  if (!date) {
    return undefined;
  }
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) {
    return undefined;
  }
  return formatDateLong(parsed);
}

function getSingleMediaAspect(
  item: CitationMediaItem
): "landscape" | "portrait" | "square" | "tall-portrait" {
  const ratio = item.height / item.width;
  if (ratio > TALL_PORTRAIT_RATIO) {
    return "tall-portrait";
  }
  if (ratio > PORTRAIT_RATIO) {
    return "portrait";
  }
  if (ratio < LANDSCAPE_RATIO) {
    return "landscape";
  }
  return "square";
}

function getMediaSizes(aspect: CitationMediaAspect, useRail: boolean): string {
  if (aspect === "multi") {
    return "(max-width: 540px) 50vw, 336px";
  }
  if (useRail) {
    return aspect === "tall-portrait"
      ? "(max-width: 540px) 76px, 116px"
      : "(max-width: 540px) 84px, 152px";
  }
  if (aspect === "tall-portrait") {
    return "192px";
  }
  if (aspect === "portrait") {
    return "240px";
  }
  if (aspect === "square") {
    return "(max-width: 540px) calc(100vw - 3rem), 384px";
  }
  return "(max-width: 540px) calc(100vw - 3rem), 672px";
}

export function resolveCitationMedia(input: {
  disableRail?: boolean;
  media?: CitationMediaItem[];
  mediaLayout?: CitationMediaLayout;
}): {
  aspect: CitationMediaAspect;
  items: CitationMediaItem[];
  layout: "rail" | "stack";
  sizes: string;
} {
  const items = (input.media ?? [])
    .filter((item) => Boolean(item.src) && item.width > 0 && item.height > 0)
    .slice(0, 4);

  let aspect: CitationMediaAspect = "none";
  if (items.length > 1) {
    aspect = "multi";
  } else if (items.length === 1) {
    aspect = getSingleMediaAspect(items[0]);
  }

  const isPortraitSingle =
    items.length === 1 &&
    !input.disableRail &&
    (aspect === "portrait" || aspect === "tall-portrait");
  const requestedLayout = input.mediaLayout ?? "auto";
  // Auto-guard: never crush landscape, square, or multi-image media into a narrow rail.
  const useRail = requestedLayout !== "stack" && isPortraitSingle;

  return {
    aspect,
    items,
    layout: useRail ? "rail" : "stack",
    sizes: getMediaSizes(aspect, useRail),
  };
}

function resolveStatusStamp(
  status: TweetStatus,
  labels?: TweetLabels
): string | undefined {
  if (status === "deleted") {
    return labels?.deleted ?? "원문 삭제됨";
  }
  if (status === "unavailable") {
    return labels?.unavailable ?? "원문 접근 불가";
  }
  return undefined;
}

function formatRecordContext(input: {
  author?: string;
  formattedDate?: string;
  handle?: string;
}): string {
  const parts: string[] = [];
  if (input.author) {
    parts.push(input.author);
  }
  if (input.handle) {
    parts.push(`@${input.handle}`);
  }
  if (input.formattedDate) {
    parts.push(input.formattedDate);
  }
  return parts.join(" · ");
}

function TweetIdentity({
  author,
  handle,
}: {
  author?: string;
  handle?: string;
}) {
  const hasIdentity = Boolean(author || handle);

  return (
    <span className="blog-tweet-identity">
      <span aria-hidden="true" className="blog-tweet-platform-icon">
        <SocialIcon platform="x" />
      </span>
      {hasIdentity ? (
        <span className="blog-tweet-author p-author h-card">
          {author ? <span className="p-name">{author}</span> : null}
          {author && handle ? (
            <span aria-hidden="true" className="blog-tweet-sep">
              ·
            </span>
          ) : null}
          {handle ? (
            <code className={cn("blog-tweet-handle", !author && "p-name")}>
              @{handle}
            </code>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}

function TweetArchiveLink({
  archivedLabel,
  archiveHref,
  recordContext,
}: {
  archivedLabel: string;
  archiveHref: string;
  recordContext: string;
}) {
  return (
    <a
      className="blog-tweet-archive-link tap-target"
      href={archiveHref}
      rel="external noopener noreferrer"
      target="_blank"
    >
      <span>{archivedLabel}</span>
      <span aria-hidden="true" className="blog-tweet-arrow">
        ↗
      </span>
      {recordContext ? (
        <span className="sr-only"> ({recordContext})</span>
      ) : null}
    </a>
  );
}

function TweetAttribution({
  archivedLabel,
  archiveHref,
  author,
  date,
  formattedDate,
  handle,
  liveHref,
  onXLabel,
  statusStamp,
}: {
  archivedLabel: string;
  archiveHref?: string;
  author?: string;
  date?: string;
  formattedDate?: string;
  handle?: string;
  liveHref?: string;
  onXLabel: string;
  statusStamp?: string;
}) {
  const recordContext = formatRecordContext({ author, formattedDate, handle });

  if (liveHref) {
    return (
      <figcaption className="blog-tweet-attribution">
        <a
          className="blog-tweet-colophon tap-target u-url"
          href={liveHref}
          rel="noopener noreferrer"
          target="_blank"
        >
          <TweetIdentity author={author} handle={handle} />
          <span className="blog-tweet-provenance">
            <span className="blog-tweet-dateline">
              {formattedDate ? (
                <time className="blog-tweet-date dt-published" dateTime={date}>
                  {formattedDate}
                </time>
              ) : null}
              <span aria-hidden="true" className="blog-tweet-arrow">
                ↗
              </span>
            </span>
          </span>
          {onXLabel ? <span className="sr-only"> {onXLabel}</span> : null}
        </a>
      </figcaption>
    );
  }

  return (
    <figcaption className="blog-tweet-attribution">
      <div className="blog-tweet-colophon" data-static="">
        <TweetIdentity author={author} handle={handle} />
        <span className="blog-tweet-provenance">
          <span className="blog-tweet-dateline">
            {formattedDate ? (
              <time className="blog-tweet-date dt-published" dateTime={date}>
                {formattedDate}
              </time>
            ) : null}
            {statusStamp ? (
              <>
                {formattedDate ? (
                  <span aria-hidden="true" className="blog-tweet-sep">
                    ·
                  </span>
                ) : null}
                <span className="blog-tweet-status-stamp">{statusStamp}</span>
              </>
            ) : null}
            {archiveHref ? (
              <>
                <span aria-hidden="true" className="blog-tweet-sep">
                  ·
                </span>
                <TweetArchiveLink
                  archivedLabel={archivedLabel}
                  archiveHref={archiveHref}
                  recordContext={recordContext}
                />
              </>
            ) : null}
          </span>
        </span>
      </div>
    </figcaption>
  );
}

function TweetQuotedAttributionContent({
  author,
  date,
  formattedDate,
  handle,
  onXLabel,
  showArrow,
}: {
  author?: string;
  date?: string;
  formattedDate?: string;
  handle?: string;
  onXLabel: string;
  showArrow: boolean;
}) {
  const hasIdentity = Boolean(author || handle);

  return (
    <>
      {author ? <span>{author}</span> : null}
      {author && handle ? (
        <span aria-hidden="true" className="blog-tweet-sep">
          ·
        </span>
      ) : null}
      {handle ? <code className="blog-tweet-handle">@{handle}</code> : null}
      {hasIdentity && formattedDate ? (
        <span aria-hidden="true" className="blog-tweet-sep">
          ·
        </span>
      ) : null}
      {formattedDate ? (
        <time className="blog-tweet-date" dateTime={date}>
          {formattedDate}
        </time>
      ) : null}
      {showArrow ? (
        <span aria-hidden="true" className="blog-tweet-arrow">
          ↗
        </span>
      ) : null}
      {showArrow && onXLabel ? (
        <span className="sr-only"> {onXLabel}</span>
      ) : null}
    </>
  );
}

function TweetQuotedBlock({
  onXLabel,
  quoted,
}: {
  onXLabel: string;
  quoted: TweetQuotedPost;
}) {
  const resolved = resolveTweetPermalink({
    handle: quoted.handle,
    id: quoted.id,
    url: quoted.url,
  });
  const formattedDate = formatSafeDate(quoted.date);
  const hasAttribution = Boolean(
    quoted.author || resolved.handle || formattedDate
  );

  return (
    <div className="blog-tweet-quoted">
      <blockquote
        cite={resolved.href}
        className="blog-tweet-quoted-body"
        dir="auto"
        lang={quoted.lang}
      >
        <p>{quoted.text}</p>
      </blockquote>
      {hasAttribution ? (
        <div className="blog-tweet-quoted-attribution">
          {resolved.href ? (
            <a
              className="blog-tweet-quoted-link tap-target"
              href={resolved.href}
              rel="noopener noreferrer"
              target="_blank"
            >
              <TweetQuotedAttributionContent
                author={quoted.author}
                date={quoted.date}
                formattedDate={formattedDate}
                handle={resolved.handle}
                onXLabel={onXLabel}
                showArrow
              />
            </a>
          ) : (
            <span className="blog-tweet-quoted-static">
              <TweetQuotedAttributionContent
                author={quoted.author}
                date={quoted.date}
                formattedDate={formattedDate}
                handle={resolved.handle}
                onXLabel={onXLabel}
                showArrow={false}
              />
            </span>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function CitationMediaGroup({
  aspect,
  mediaItems,
  mediaSizes,
}: {
  aspect: CitationMediaAspect;
  mediaItems: CitationMediaItem[];
  mediaSizes: string;
}) {
  if (mediaItems.length === 0) {
    return null;
  }

  return (
    <div
      className="blog-tweet-media"
      data-media-aspect={aspect === "none" ? undefined : aspect}
      data-media-count={mediaItems.length}
    >
      {mediaItems.map((item) => (
        <div className="blog-tweet-media-frame" key={item.src}>
          <ImageZoom
            alt={item.alt}
            className="blog-tweet-media-img"
            height={item.height}
            loading="lazy"
            sizes={mediaSizes}
            src={item.src}
            triggerClassName="blog-tweet-media-trigger"
            width={item.width}
          />
          <span aria-hidden="true" className="blog-tweet-zoom-cue">
            <svg
              aria-hidden="true"
              fill="none"
              focusable="false"
              height="12"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.5"
              viewBox="0 0 12 12"
              width="12"
            >
              <path d="M7.5 1.5h3v3M4.5 10.5h-3v-3M10.5 1.5L7 5M1.5 10.5L5 7" />
            </svg>
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * Editorial inline X/Twitter quotation component (Content-First Provenance Plate)
 * for MDX blog posts. Zero runtime network fetches, zero third-party iframes, and
 * verbatim MDX children so `/blog/llms.md/[...slug]` and full-text search preserve
 * every quoted word.
 */
export function Tweet({
  archiveUrl,
  author,
  children,
  className,
  date,
  handle,
  id,
  labels,
  lang,
  media,
  mediaLayout = "auto",
  note,
  quoted,
  replyTo,
  status = "live",
  url,
}: TweetProps) {
  const resolved = resolveTweetPermalink({ handle, id, url });
  const isArchivedStatus = status === "deleted" || status === "unavailable";
  const liveHref = isArchivedStatus ? undefined : resolved.href;
  const archiveHref = isArchivedStatus
    ? safeExternalHref(archiveUrl)
    : undefined;
  const formattedDate = formatSafeDate(date);
  const cleanReplyTo = normalizeHandle(replyTo);
  const statusStamp = resolveStatusStamp(status, labels);
  const onXLabel = labels?.onX ?? "(X)";
  const replyingToLabel = labels?.replyingTo ?? "Replying to";
  const archivedLabel = labels?.archived ?? "보관본";

  const resolvedMedia = resolveCitationMedia({
    disableRail: Boolean(quoted),
    media,
    mediaLayout,
  });
  const hasAttribution = Boolean(
    author ||
      resolved.handle ||
      formattedDate ||
      statusStamp ||
      liveHref ||
      archiveHref
  );

  return (
    <div className={cn("blog-tweet-container not-prose", className)}>
      <figure
        className="blog-tweet h-cite"
        data-cite-kind="x"
        data-tweet=""
        data-tweet-aspect={resolvedMedia.aspect}
        data-tweet-layout={resolvedMedia.layout}
        data-tweet-status={status}
      >
        <div className="blog-tweet-stage">
          <div className="blog-tweet-text">
            {cleanReplyTo ? (
              <p className="blog-tweet-reply">
                <span aria-hidden="true" className="blog-tweet-reply-glyph">
                  ↳
                </span>
                <span className="sr-only">{replyingToLabel} </span>
                <code className="blog-tweet-handle">@{cleanReplyTo}</code>
              </p>
            ) : null}

            <blockquote
              cite={resolved.href}
              className="blog-tweet-body p-content"
              dir="auto"
              lang={lang}
            >
              {children}
            </blockquote>

            {quoted ? (
              <TweetQuotedBlock onXLabel={onXLabel} quoted={quoted} />
            ) : null}
          </div>

          <CitationMediaGroup
            aspect={resolvedMedia.aspect}
            mediaItems={resolvedMedia.items}
            mediaSizes={resolvedMedia.sizes}
          />

          {note ? <p className="blog-tweet-note">{note}</p> : null}
        </div>

        {hasAttribution ? (
          <TweetAttribution
            archivedLabel={archivedLabel}
            archiveHref={archiveHref}
            author={author}
            date={date}
            formattedDate={formattedDate}
            handle={resolved.handle}
            liveHref={liveHref}
            onXLabel={onXLabel}
            statusStamp={statusStamp}
          />
        ) : null}
      </figure>
    </div>
  );
}
