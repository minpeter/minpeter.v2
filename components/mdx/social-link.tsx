import type { ComponentProps } from "react";

import { cn } from "@/shared/utils/tailwind";

import { estimateVisualWidth, extractNodeText } from "./text-metrics";

const COMPACT_SOCIAL_LABEL_MAX_WIDTH = 26;

export type SocialPlatform = "github" | "linkedin" | "threads" | "x";
type SocialLinkKind = "other" | "post" | "profile" | "repo" | "status";

export type SocialSrLabels = Partial<Record<SocialPlatform, string>>;

const DEFAULT_SOCIAL_SR_LABELS: Record<SocialPlatform, string> = {
  github: "(GitHub)",
  linkedin: "(LinkedIn)",
  threads: "(Threads)",
  x: "(X)",
};

const X_HOSTS = new Set([
  "x.com",
  "www.x.com",
  "mobile.x.com",
  "twitter.com",
  "www.twitter.com",
  "mobile.twitter.com",
]);

const GITHUB_HOSTS = new Set(["github.com", "www.github.com"]);
const THREADS_HOSTS = new Set([
  "threads.com",
  "www.threads.com",
  "threads.net",
  "www.threads.net",
]);

const LINKEDIN_HOST_RE = /^(?:(?:www|m|[a-z]{2})\.)?linkedin\.com$/u;

const X_RESERVED_PATHS = new Set([
  "compose",
  "explore",
  "hashtag",
  "home",
  "i",
  "intent",
  "login",
  "messages",
  "notifications",
  "privacy",
  "search",
  "settings",
  "share",
  "signup",
  "tos",
]);

const GITHUB_RESERVED_PATHS = new Set([
  "about",
  "account",
  "apps",
  "blog",
  "codespaces",
  "collections",
  "contact",
  "copilot",
  "customer-stories",
  "enterprise",
  "events",
  "explore",
  "features",
  "gist",
  "issues",
  "join",
  "login",
  "logout",
  "marketplace",
  "new",
  "notifications",
  "organizations",
  "orgs",
  "pricing",
  "pulls",
  "readme",
  "resources",
  "search",
  "security",
  "sessions",
  "settings",
  "signup",
  "site",
  "solutions",
  "sponsors",
  "team",
  "topics",
  "trending",
  "users",
  "why-github",
]);

const STATUS_ID_RE = /^\d+$/u;
const LEADING_AT_OR_SLASH_RE = /^[@/]+/u;
const TRAILING_SLASH_RE = /\/+$/u;
const LINKEDIN_PREFIX_RE = /^(?:in|company)\//u;
const LINKEDIN_IN_PREFIX_RE = /^in\//u;

export interface ParsedSocialUrl {
  handle?: string;
  href: string;
  kind: SocialLinkKind;
  platform: SocialPlatform;
  statusId?: string;
}

function parseXSegments(segments: string[], href: string): ParsedSocialUrl {
  const [first, second, third, fourth] = segments;

  if (
    first === "i" &&
    second === "web" &&
    third === "status" &&
    fourth &&
    STATUS_ID_RE.test(fourth)
  ) {
    return { href, kind: "status", platform: "x", statusId: fourth };
  }

  if (
    first === "i" &&
    second === "status" &&
    third &&
    STATUS_ID_RE.test(third)
  ) {
    return { href, kind: "status", platform: "x", statusId: third };
  }

  if (
    first &&
    !X_RESERVED_PATHS.has(first.toLowerCase()) &&
    (second === "status" || second === "statuses") &&
    third &&
    STATUS_ID_RE.test(third)
  ) {
    return {
      handle: first,
      href,
      kind: "status",
      platform: "x",
      statusId: third,
    };
  }

  if (
    segments.length === 1 &&
    first &&
    !X_RESERVED_PATHS.has(first.toLowerCase())
  ) {
    return { handle: first, href, kind: "profile", platform: "x" };
  }

  return { href, kind: "other", platform: "x" };
}

function parseGitHubSegments(
  segments: string[],
  href: string
): ParsedSocialUrl {
  const [first] = segments;
  if (!first || GITHUB_RESERVED_PATHS.has(first.toLowerCase())) {
    return { href, kind: "other", platform: "github" };
  }

  if (segments.length === 1) {
    return { handle: first, href, kind: "profile", platform: "github" };
  }

  return { handle: first, href, kind: "repo", platform: "github" };
}

function parseLinkedInSegments(
  segments: string[],
  href: string
): ParsedSocialUrl {
  const [first, second, third] = segments;
  const section = first?.toLowerCase();

  if ((section === "in" || section === "company") && second) {
    return { handle: second, href, kind: "profile", platform: "linkedin" };
  }

  if (
    (section === "posts" && second) ||
    (section === "pulse" && second) ||
    (section === "feed" && second?.toLowerCase() === "update" && third)
  ) {
    return { href, kind: "post", platform: "linkedin" };
  }

  return { href, kind: "other", platform: "linkedin" };
}

function parseThreadsSegments(
  segments: string[],
  href: string
): ParsedSocialUrl {
  const [first, second, third] = segments;

  if (first?.startsWith("@") && first.length > 1) {
    const handle = first.slice(1);
    if (segments.length === 1) {
      return { handle, href, kind: "profile", platform: "threads" };
    }
    if (second === "post" && third) {
      return {
        handle,
        href,
        kind: "post",
        platform: "threads",
        statusId: third,
      };
    }
    return { handle, href, kind: "other", platform: "threads" };
  }

  if (first === "t" && second) {
    return { href, kind: "post", platform: "threads", statusId: second };
  }

  return { href, kind: "other", platform: "threads" };
}

export function parseSocialUrl(href?: string): ParsedSocialUrl | null {
  if (!href) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null;
  }

  const host = url.hostname.toLowerCase();
  const segments = url.pathname.split("/").filter(Boolean);

  if (X_HOSTS.has(host)) {
    return parseXSegments(segments, href);
  }
  if (GITHUB_HOSTS.has(host)) {
    return parseGitHubSegments(segments, href);
  }
  if (LINKEDIN_HOST_RE.test(host)) {
    return parseLinkedInSegments(segments, href);
  }
  if (THREADS_HOSTS.has(host)) {
    return parseThreadsSegments(segments, href);
  }

  return null;
}

function normalizeHandle(handle?: string): string | undefined {
  const cleaned = handle
    ?.trim()
    .replace(LEADING_AT_OR_SLASH_RE, "")
    .replace(TRAILING_SLASH_RE, "")
    .trim();
  return cleaned || undefined;
}

function resolveSocialHref(
  platform: SocialPlatform,
  href?: string,
  handle?: string,
  status?: string
): string {
  if (href) {
    return href;
  }

  const cleanHandle = normalizeHandle(handle);
  if (!cleanHandle) {
    return "";
  }

  switch (platform) {
    case "x": {
      const cleanStatus = status?.trim();
      return cleanStatus
        ? `https://x.com/${cleanHandle}/status/${cleanStatus}`
        : `https://x.com/${cleanHandle}`;
    }
    case "github":
      return `https://github.com/${cleanHandle}`;
    case "threads":
      return `https://www.threads.com/@${cleanHandle}`;
    case "linkedin": {
      if (cleanHandle.startsWith("company/")) {
        return `https://www.linkedin.com/${cleanHandle}`;
      }
      const slug = cleanHandle.replace(LINKEDIN_IN_PREFIX_RE, "");
      return slug ? `https://www.linkedin.com/in/${slug}` : "";
    }
    default:
      return "";
  }
}

function resolveSocialChildren(
  children: ComponentProps<"a">["children"],
  platform: SocialPlatform,
  cleanHandle: string | undefined,
  resolvedHref: string
) {
  if (children !== undefined && children !== null && children !== "") {
    return children;
  }

  if (cleanHandle) {
    if (platform === "linkedin") {
      const displaySlug = cleanHandle.replace(LINKEDIN_PREFIX_RE, "");
      return <code>{displaySlug || cleanHandle}</code>;
    }
    return <code>@{cleanHandle}</code>;
  }

  return resolvedHref;
}

export function SocialIcon({ platform }: { platform: SocialPlatform }) {
  switch (platform) {
    case "x":
      return (
        <svg
          aria-hidden="true"
          fill="currentColor"
          focusable="false"
          viewBox="0 0 24 24"
        >
          <path d="M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z" />
        </svg>
      );
    case "github":
      return (
        <svg
          aria-hidden="true"
          fill="currentColor"
          focusable="false"
          viewBox="0 0 24 24"
        >
          <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
        </svg>
      );
    case "linkedin":
      return (
        <svg
          aria-hidden="true"
          fill="currentColor"
          focusable="false"
          viewBox="0 0 15 15"
        >
          <path
            clipRule="evenodd"
            d="M2 1C1.44772 1 1 1.44772 1 2V13C1 13.5523 1.44772 14 2 14H13C13.5523 14 14 13.5523 14 13V2C14 1.44772 13.5523 1 13 1H2ZM3.05 6H4.95V12H3.05V6ZM5.075 4.005C5.075 4.59871 4.59371 5.08 4 5.08C3.4063 5.08 2.925 4.59871 2.925 4.005C2.925 3.41129 3.4063 2.93 4 2.93C4.59371 2.93 5.075 3.41129 5.075 4.005ZM12 8.35713C12 6.55208 10.8334 5.85033 9.67449 5.85033C9.29502 5.83163 8.91721 5.91119 8.57874 6.08107C8.32172 6.21007 8.05265 6.50523 7.84516 7.01853H7.79179V6.00044H6V12.0047H7.90616V8.8112C7.8786 8.48413 7.98327 8.06142 8.19741 7.80987C8.41156 7.55832 8.71789 7.49825 8.95015 7.46774H9.02258C9.62874 7.46774 10.0786 7.84301 10.0786 8.78868V12.0047H11.9847L12 8.35713Z"
            fillRule="evenodd"
          />
        </svg>
      );
    case "threads":
      return (
        <svg
          aria-hidden="true"
          fill="currentColor"
          focusable="false"
          viewBox="0 0 24 24"
        >
          <path d="M18.263 11.097c-.03-3.486-1.92-5.586-5.111-5.586-2.13 0-3.922.963-4.863 2.499l2.062 1.438c.535-.843 1.272-1.543 2.628-1.543 1.528 0 2.318.85 2.544 2.431a15 15 0 0 0-2.236-.173c-4.125 0-6.068 1.867-6.068 4.336s1.943 3.99 4.804 3.99c3.139 0 5.013-2.115 5.781-4.735.798.361 1.348 1.204 1.348 2.47 0 3.387-3.907 5.232-7.22 5.232-4.885 0-8.077-3.207-8.077-8.424 0-6.392 4.223-10.487 9.9-10.487 3.808 0 5.69 1.671 6.97 3.914l2.108-1.475C21.44 2.078 18.331 0 13.663 0 6.227 0 1.168 5.277 1.168 12.934c0 7 4.953 11.066 10.856 11.066 4.878 0 9.809-2.846 9.809-7.716 0-2.545-1.46-4.231-3.569-5.187m-6.33 4.855c-1.077 0-2.026-.512-2.026-1.453 0-1.483 1.822-1.934 3.606-1.934.678 0 1.34.045 1.927.173-.422 1.927-1.671 3.215-3.508 3.214Z" />
        </svg>
      );
    default:
      return null;
  }
}

export interface SocialLinkProps extends Omit<ComponentProps<"a">, "href"> {
  handle?: string;
  href?: string;
  platform?: SocialPlatform;
  srLabel?: string;
  srLabels?: SocialSrLabels;
  status?: string;
}

export function SocialLink({
  children,
  className,
  handle,
  href,
  platform,
  rel = "noopener noreferrer",
  srLabel,
  srLabels,
  status,
  target = "_blank",
  ...props
}: SocialLinkProps) {
  const parsedFromHref = parseSocialUrl(href);
  const resolvedPlatform = platform ?? parsedFromHref?.platform;

  if (!resolvedPlatform) {
    if (!href) {
      return null;
    }
    return (
      <a className={className} href={href} rel={rel} target={target} {...props}>
        {children ?? href}
      </a>
    );
  }

  const resolvedHref = resolveSocialHref(
    resolvedPlatform,
    href,
    handle,
    status
  );
  if (!resolvedHref) {
    return null;
  }

  const parsed = parseSocialUrl(resolvedHref);
  const cleanHandle = normalizeHandle(handle) ?? parsed?.handle;
  const resolvedChildren = resolveSocialChildren(
    children,
    resolvedPlatform,
    cleanHandle,
    resolvedHref
  );
  const labelText = extractNodeText(resolvedChildren).trim();
  const labelWidth = estimateVisualWidth(labelText);
  const isCompact =
    labelWidth > 0 && labelWidth <= COMPACT_SOCIAL_LABEL_MAX_WIDTH;
  const resolvedSrLabel =
    srLabel ??
    srLabels?.[resolvedPlatform] ??
    DEFAULT_SOCIAL_SR_LABELS[resolvedPlatform];

  return (
    <a
      className={cn("blog-social-link", className)}
      data-social-compact={isCompact ? "" : undefined}
      data-social-kind={parsed?.kind ?? "other"}
      data-social-link=""
      data-social-platform={resolvedPlatform}
      href={resolvedHref}
      rel={rel}
      target={target}
      {...props}
    >
      <span aria-hidden="true" className="blog-social-link-icon">
        <SocialIcon platform={resolvedPlatform} />
        {"\u2060"}
      </span>
      <span className="blog-social-link-label">{resolvedChildren}</span>
      {resolvedSrLabel ? (
        <span className="sr-only"> {resolvedSrLabel}</span>
      ) : null}
    </a>
  );
}

export interface MentionProps extends SocialLinkProps {
  github?: string;
  linkedin?: string;
  threads?: string;
  x?: string;
}

function resolveMentionTarget(props: {
  github?: string;
  handle?: string;
  linkedin?: string;
  platform?: SocialPlatform;
  threads?: string;
  x?: string;
}): { handle?: string; platform?: SocialPlatform } {
  if (props.x) {
    return { handle: props.x, platform: "x" };
  }
  if (props.github) {
    return { handle: props.github, platform: "github" };
  }
  if (props.linkedin) {
    return { handle: props.linkedin, platform: "linkedin" };
  }
  if (props.threads) {
    return { handle: props.threads, platform: "threads" };
  }
  return { handle: props.handle, platform: props.platform };
}

/**
 * Ergonomic person/account mention component for MDX posts.
 * Supports shorthand props (`<Mention x="gakonst" />`, `<Mention github="minpeter" />`,
 * `<Mention linkedin="minpeter" />`, `<Mention threads="minpeter" />`) as well as
 * `<Mention platform="x" handle="gakonst">Georgios</Mention>`.
 */
export function Mention({
  github,
  handle,
  linkedin,
  platform,
  threads,
  x,
  ...props
}: MentionProps) {
  const target = resolveMentionTarget({
    github,
    handle,
    linkedin,
    platform,
    threads,
    x,
  });

  return (
    <SocialLink handle={target.handle} platform={target.platform} {...props} />
  );
}

export type XLinkProps = Omit<SocialLinkProps, "platform">;

export function XLink(props: XLinkProps) {
  return <SocialLink platform="x" {...props} />;
}
