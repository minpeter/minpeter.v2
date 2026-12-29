import type { ReactNode } from "react";

import { cn } from "@/shared/utils/tailwind";

import type { CitationMediaItem, CitationMediaLayout } from "./tweet";
import {
  CitationMediaGroup,
  formatSafeDate,
  resolveCitationMedia,
  safeExternalHref,
} from "./tweet";

const GITHUB_HOSTS = new Set(["github.com", "www.github.com"]);
const PR_NUMBER_RE = /^\d+$/u;
const LEADING_HASH_RE = /^#+/u;
const EDGE_SLASHES_RE = /^\/+|\/+$/gu;
const NUMBER_FORMAT = new Intl.NumberFormat("en-US");

type PullRequestStatus = "closed" | "merged" | "open";

interface PullRequestLabels {
  closed?: string;
  merged?: string;
  onGitHub?: string;
  open?: string;
}

export interface PullRequestProps {
  additions?: number;
  changedFiles?: number;
  children?: ReactNode;
  className?: string;
  date?: string;
  deletions?: number;
  labels?: PullRequestLabels;
  lang?: string;
  media?: CitationMediaItem[];
  mediaLayout?: CitationMediaLayout;
  note?: ReactNode;
  number?: number | string;
  repo?: string;
  status?: PullRequestStatus;
  title: string;
  url?: string;
}

function normalizeRepo(raw?: string): string | undefined {
  const cleaned = raw?.trim().replace(EDGE_SLASHES_RE, "");
  if (!cleaned) {
    return undefined;
  }
  const parts = cleaned.split("/").filter(Boolean);
  if (parts.length !== 2) {
    return undefined;
  }
  return `${parts[0]}/${parts[1]}`;
}

function normalizePullNumber(raw?: number | string): string | undefined {
  if (raw === undefined) {
    return undefined;
  }
  const cleaned = String(raw).trim().replace(LEADING_HASH_RE, "");
  if (!(cleaned && PR_NUMBER_RE.test(cleaned))) {
    return undefined;
  }
  return cleaned;
}

function resolvePullRequestPermalink(input: {
  number?: number | string;
  repo?: string;
  url?: string;
}): { href?: string; number?: string; repo?: string } {
  const safeUrl = safeExternalHref(input.url);
  let urlRepo: string | undefined;
  let urlNumber: string | undefined;
  let canonicalFromUrl: string | undefined;

  if (safeUrl) {
    const parsed = new URL(safeUrl);
    if (GITHUB_HOSTS.has(parsed.hostname.toLowerCase())) {
      const segments = parsed.pathname.split("/").filter(Boolean);
      const [owner, repoName, section, prNumber] = segments;
      if (
        owner &&
        repoName &&
        section === "pull" &&
        prNumber &&
        PR_NUMBER_RE.test(prNumber)
      ) {
        urlRepo = `${owner}/${repoName}`;
        urlNumber = prNumber;
        if (segments.length === 4 && !parsed.hash) {
          canonicalFromUrl = `https://github.com/${urlRepo}/pull/${urlNumber}`;
        }
      }
    }
  }

  const repo = normalizeRepo(input.repo) ?? urlRepo;
  const number = normalizePullNumber(input.number) ?? urlNumber;

  if (safeUrl) {
    return { href: canonicalFromUrl ?? safeUrl, number, repo };
  }

  if (repo && number) {
    return {
      href: `https://github.com/${repo}/pull/${number}`,
      number,
      repo,
    };
  }

  return { number, repo };
}

function formatDiffStats(input: {
  additions?: number;
  changedFiles?: number;
  deletions?: number;
}): string | undefined {
  const parts: string[] = [];
  if (
    typeof input.additions === "number" &&
    Number.isFinite(input.additions) &&
    input.additions >= 0
  ) {
    parts.push(`+${NUMBER_FORMAT.format(Math.trunc(input.additions))}`);
  }
  if (
    typeof input.deletions === "number" &&
    Number.isFinite(input.deletions) &&
    input.deletions >= 0
  ) {
    // Use typographic minus sign U+2212 for balanced monochrome alignment.
    parts.push(`\u2212${NUMBER_FORMAT.format(Math.trunc(input.deletions))}`);
  }
  if (parts.length > 0) {
    return parts.join(" ");
  }
  if (
    typeof input.changedFiles === "number" &&
    Number.isFinite(input.changedFiles) &&
    input.changedFiles > 0
  ) {
    const count = Math.trunc(input.changedFiles);
    return count === 1 ? "1 file" : `${NUMBER_FORMAT.format(count)} files`;
  }
  return undefined;
}

function resolveStatusLabel(
  status: PullRequestStatus,
  labels?: PullRequestLabels
): string {
  if (status === "merged") {
    return labels?.merged ?? "MERGED";
  }
  if (status === "closed") {
    return labels?.closed ?? "CLOSED";
  }
  return labels?.open ?? "OPEN";
}

function formatPullRequestIdentity(
  repo?: string,
  number?: string
): string | undefined {
  if (repo && number) {
    return `${repo}#${number}`;
  }
  if (repo) {
    return repo;
  }
  if (number) {
    return `#${number}`;
  }
  return undefined;
}

function PullRequestIcon({ status }: { status: PullRequestStatus }) {
  if (status === "merged") {
    return (
      <svg
        aria-hidden="true"
        fill="currentColor"
        focusable="false"
        viewBox="0 0 16 16"
      >
        <path d="M5.45 5.154A4.25 4.25 0 0 0 9.25 7.5h1.378a2.251 2.251 0 1 1 0 1.5H9.25A5.734 5.734 0 0 1 5 7.123v3.505a2.25 2.25 0 1 1-1.5 0V5.372a2.25 2.25 0 1 1 1.95-.218ZM4.25 13.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm8.5-4.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5ZM5 3.25a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Z" />
      </svg>
    );
  }
  if (status === "closed") {
    return (
      <svg
        aria-hidden="true"
        fill="currentColor"
        focusable="false"
        viewBox="0 0 16 16"
      >
        <path d="M3.25 1A2.25 2.25 0 0 1 4 5.372v5.256a2.251 2.251 0 1 1-1.5 0V5.372A2.251 2.251 0 0 1 3.25 1Zm9.5 5.5a.75.75 0 0 1 .75.75v3.378a2.251 2.251 0 1 1-1.5 0V7.25a.75.75 0 0 1 .75-.75Zm-2.03-5.28a.751.751 0 0 1 1.042.018.751.751 0 0 1 .018 1.042L10.81 3.25l.97.97a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215l-.97-.97-.97.97a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042l.97-.97-.97-.97a.749.749 0 0 1 .326-1.275.749.749 0 0 1 .734.215l.97.97.97-.97ZM3.25 2.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm0 9.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm9.5 0a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Z" />
      </svg>
    );
  }
  return (
    <svg
      aria-hidden="true"
      fill="currentColor"
      focusable="false"
      viewBox="0 0 16 16"
    >
      <path d="M1.5 3.25a2.25 2.25 0 1 1 3 2.122v5.256a2.251 2.251 0 1 1-1.5 0V5.372A2.25 2.25 0 0 1 1.5 3.25Zm5.677-.177L9.573.677A.25.25 0 0 1 10 .854V2.5h1A2.5 2.5 0 0 1 13.5 5v5.628a2.251 2.251 0 1 1-1.5 0V5a1 1 0 0 0-1-1h-1v1.646a.25.25 0 0 1-.427.177L7.177 3.427a.25.25 0 0 1 0-.354ZM3.75 2.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm0 9.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm8.25.75a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0Z" />
    </svg>
  );
}

function PullRequestAttributionContent({
  date,
  diffStats,
  formattedDate,
  identity,
  onGitHubLabel,
  showArrow,
  status,
  statusLabel,
}: {
  date?: string;
  diffStats?: string;
  formattedDate?: string;
  identity?: string;
  onGitHubLabel: string;
  showArrow: boolean;
  status: PullRequestStatus;
  statusLabel: string;
}) {
  const hasRightDate = Boolean(formattedDate || showArrow);

  return (
    <>
      <span className="blog-tweet-identity">
        <span
          aria-hidden="true"
          className="blog-tweet-platform-icon"
          data-status={status}
        >
          <PullRequestIcon status={status} />
        </span>
        {identity ? (
          <code className="blog-tweet-pr-slug p-name">{identity}</code>
        ) : null}
      </span>

      <span className="blog-tweet-provenance">
        <span className="blog-tweet-meta-pair">
          <span className="blog-tweet-pr-status" data-status={status}>
            {statusLabel}
          </span>
          {diffStats ? (
            <>
              <span aria-hidden="true" className="blog-tweet-sep">
                ·
              </span>
              <span className="blog-tweet-pr-stats">{diffStats}</span>
            </>
          ) : null}
        </span>

        {hasRightDate ? (
          <>
            <span
              aria-hidden="true"
              className="blog-tweet-sep blog-tweet-sep--desk"
            >
              ·
            </span>
            <span className="blog-tweet-dateline">
              {formattedDate ? (
                <time className="blog-tweet-date dt-published" dateTime={date}>
                  {formattedDate}
                </time>
              ) : null}
              {showArrow ? (
                <span aria-hidden="true" className="blog-tweet-arrow">
                  ↗
                </span>
              ) : null}
            </span>
          </>
        ) : null}
      </span>

      {showArrow && onGitHubLabel ? (
        <span className="sr-only"> {onGitHubLabel}</span>
      ) : null}
    </>
  );
}

/**
 * Editorial inline GitHub Pull Request citation plate (Content-First Provenance Plate)
 * sharing the unified archival layout grammar with `<Tweet>`. Pure RSC: zero runtime
 * GitHub API fetches, zero iframes, and verbatim MDX children for search & `/llms.md`.
 */
export function PullRequest({
  additions,
  changedFiles,
  children,
  className,
  date,
  deletions,
  labels,
  lang,
  media,
  mediaLayout = "auto",
  note,
  number,
  repo,
  status = "open",
  title,
  url,
}: PullRequestProps) {
  const resolved = resolvePullRequestPermalink({ number, repo, url });
  const identity = formatPullRequestIdentity(resolved.repo, resolved.number);
  const formattedDate = formatSafeDate(date);
  const diffStats = formatDiffStats({ additions, changedFiles, deletions });
  const statusLabel = resolveStatusLabel(status, labels);
  const onGitHubLabel = labels?.onGitHub ?? "(GitHub)";

  const resolvedMedia = resolveCitationMedia({
    media,
    mediaLayout,
  });

  const hasChildren =
    children !== undefined && children !== null && children !== "";

  return (
    <div className={cn("blog-tweet-container not-prose", className)}>
      <figure
        className="blog-tweet h-cite"
        data-cite-kind="pr"
        data-tweet=""
        data-tweet-aspect={resolvedMedia.aspect}
        data-tweet-layout={resolvedMedia.layout}
        data-tweet-status={status}
      >
        <div className="blog-tweet-stage">
          <div className="blog-tweet-text">
            <p className="blog-tweet-title p-name" dir="auto" lang={lang}>
              {title}
            </p>

            {hasChildren ? (
              <blockquote
                cite={resolved.href}
                className="blog-tweet-body blog-tweet-body--with-title p-content"
                dir="auto"
                lang={lang}
              >
                {children}
              </blockquote>
            ) : null}
          </div>

          <CitationMediaGroup
            aspect={resolvedMedia.aspect}
            mediaItems={resolvedMedia.items}
            mediaSizes={resolvedMedia.sizes}
          />

          {note ? <p className="blog-tweet-note">{note}</p> : null}
        </div>

        <figcaption className="blog-tweet-attribution">
          {resolved.href ? (
            <a
              className="blog-tweet-colophon tap-target u-url"
              href={resolved.href}
              rel="noopener noreferrer"
              target="_blank"
            >
              <PullRequestAttributionContent
                date={date}
                diffStats={diffStats}
                formattedDate={formattedDate}
                identity={identity}
                onGitHubLabel={onGitHubLabel}
                showArrow
                status={status}
                statusLabel={statusLabel}
              />
            </a>
          ) : (
            <div className="blog-tweet-colophon" data-static="">
              <PullRequestAttributionContent
                date={date}
                diffStats={diffStats}
                formattedDate={formattedDate}
                identity={identity}
                onGitHubLabel={onGitHubLabel}
                showArrow={false}
                status={status}
                statusLabel={statusLabel}
              />
            </div>
          )}
        </figcaption>
      </figure>
    </div>
  );
}
