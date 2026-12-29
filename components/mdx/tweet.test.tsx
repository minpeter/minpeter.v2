// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ComponentProps, ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { createBlogMdxComponents } from "@/app/[locale]/blog/[...slug]/mdx-components";
import ko from "@/shared/i18n/ko.json";

import { PullRequest } from "./pull-request";
import { Tweet } from "./tweet";

const SELF_COLOPHON_RE = /@minpeter.*26\. 10\. 19\..*\(X\)/u;
const EXTERNAL_COLOPHON_RE =
  /Dmitriy Chuta.*@dmitriychuta.*25\. 03\. 28\..*\(X\)/u;
const ARCHIVE_LINK_RE = /보관본.*@BlueSnyaiper/u;
const PR_OPEN_LINK_RE =
  /omacom\/omarchy#21430.*OPEN.*\+624 −134.*26\. 12\. 03\..*\(GitHub\)/u;
const PR_CLOSED_LINK_RE =
  /atuinsh\/atuin#3781.*CLOSED.*\+343 −5.*26\. 07\. 29\..*\(GitHub\)/u;
const PR_MERGED_LINK_RE =
  /minpeter\/minpeter\.v2#200.*MERGED.*\+6,354 −40.*26\. 12\. 27\..*\(GitHub\)/u;

function renderWithIntl(ui: ReactNode) {
  return render(
    <NextIntlClientProvider
      locale="ko"
      messages={
        ko as unknown as ComponentProps<
          typeof NextIntlClientProvider
        >["messages"]
      }
    >
      {ui}
    </NextIntlClientProvider>
  );
}

afterEach(() => {
  cleanup();
});

describe("MDX Tweet", () => {
  it("renders Content-First Provenance Plate with last-child figcaption and Readability-safe attribution class", () => {
    const { container } = renderWithIntl(
      <Tweet
        date="2026-10-18T15:59:12Z"
        handle="@minpeter"
        id="2111849585652203525"
        lang="en"
        media={[
          {
            alt: "Mirror debugging setup",
            height: 1600,
            src: "/assets/tweets/2111849585652203525/setup.webp",
            width: 1200,
          },
        ]}
        mediaLayout="rail"
      >
        <p>{"✅ Camera\n✅ Mirror"}</p>
        <p>Peak setup for debugging a fingerprint LED driver.</p>
      </Tweet>
    );

    const figure = container.querySelector("figure.blog-tweet");
    expect(figure).not.toBeNull();
    expect(figure?.getAttribute("data-cite-kind")).toBe("x");
    expect(figure?.getAttribute("data-tweet-layout")).toBe("rail");
    expect(figure?.getAttribute("data-tweet-aspect")).toBe("portrait");
    expect(figure?.getAttribute("data-tweet-variant")).toBeNull();
    expect(container.querySelector("footer")).toBeNull();
    expect(container.querySelector(".blog-tweet-meta")).toBeNull();
    expect(
      figure?.firstElementChild?.classList.contains("blog-tweet-stage")
    ).toBe(true);
    expect(figure?.lastElementChild?.tagName).toBe("FIGCAPTION");
    expect(
      figure?.lastElementChild?.classList.contains("blog-tweet-attribution")
    ).toBe(true);

    const quote = container.querySelector("blockquote.blog-tweet-body");
    expect(quote?.getAttribute("lang")).toBe("en");
    expect(quote?.getAttribute("dir")).toBe("auto");
    expect(quote?.getAttribute("cite")).toBe(
      "https://x.com/minpeter/status/2111849585652203525"
    );

    const link = screen.getByRole("link", { name: SELF_COLOPHON_RE });
    expect(link.getAttribute("href")).toBe(
      "https://x.com/minpeter/status/2111849585652203525"
    );
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link.getAttribute("target")).toBe("_blank");

    const time = container.querySelector("time");
    expect(time?.getAttribute("datetime")).toBe("2026-10-18T15:59:12Z");
    expect(time?.textContent).toBe("26. 10. 19.");

    const media = container.querySelector(".blog-tweet-media");
    expect(media?.getAttribute("data-media-count")).toBe("1");
    expect(media?.getAttribute("data-media-aspect")).toBe("portrait");
  });

  it("auto-guards landscape media against rail compression and places note after media", () => {
    const { container } = renderWithIntl(
      <Tweet
        date="2026-10-18T15:59:12Z"
        handle="minpeter"
        id="2111849585652203525"
        lang="en"
        media={[
          {
            alt: "Wide desktop collage",
            height: 942,
            src: "/assets/tweets/example/wide.png",
            width: 1704,
          },
        ]}
        mediaLayout="rail"
        note="Captured after verifying all four overlays."
      >
        <p>Wide collage should never be crushed into a 9rem side rail.</p>
      </Tweet>
    );

    const figure = container.querySelector("figure.blog-tweet");
    expect(figure?.getAttribute("data-tweet-layout")).toBe("stack");
    expect(figure?.getAttribute("data-tweet-aspect")).toBe("landscape");

    const stage = container.querySelector(".blog-tweet-stage");
    expect(stage?.lastElementChild?.classList.contains("blog-tweet-note")).toBe(
      true
    );
  });

  it("canonicalizes twitter.com URLs and shows full name for external authors", () => {
    renderWithIntl(
      <Tweet
        author="Dmitriy Chuta"
        date="2025-03-27T18:00:00Z"
        lang="en"
        url="https://mobile.twitter.com/dmitriychuta/status/1905164221727621197?s=20"
      >
        <p>Liquidware launch note.</p>
      </Tweet>
    );

    const link = screen.getByRole("link", { name: EXTERNAL_COLOPHON_RE });
    expect(link.getAttribute("href")).toBe(
      "https://x.com/dmitriychuta/status/1905164221727621197"
    );
  });

  it("separates bare status stamp from honest archiveUrl link on deleted tweets", () => {
    const { container, rerender } = renderWithIntl(
      <Tweet
        date="2026-11-10T03:00:00Z"
        handle="BlueSnyaiper"
        id="2135691862912672032"
        status="deleted"
      >
        <p>Deleted original tweet excerpt.</p>
      </Tweet>
    );

    expect(screen.queryByRole("link")).toBeNull();
    expect(
      container.querySelector(".blog-tweet-status-stamp")?.textContent
    ).toBe("원문 삭제됨");

    rerender(
      <NextIntlClientProvider
        locale="ko"
        messages={
          ko as unknown as ComponentProps<
            typeof NextIntlClientProvider
          >["messages"]
        }
      >
        <Tweet
          archiveUrl="https://web.archive.org/web/2026/https://x.com/BlueSnyaiper/status/2135691862912672032"
          date="2026-11-10T03:00:00Z"
          handle="BlueSnyaiper"
          id="2135691862912672032"
          status="deleted"
        >
          <p>Deleted original tweet excerpt.</p>
        </Tweet>
      </NextIntlClientProvider>
    );

    const archiveLink = screen.getByRole("link", { name: ARCHIVE_LINK_RE });
    expect(archiveLink.getAttribute("href")).toBe(
      "https://web.archive.org/web/2026/https://x.com/BlueSnyaiper/status/2135691862912672032"
    );
    expect(archiveLink.getAttribute("rel")).toBe(
      "external noopener noreferrer"
    );
    expect(archiveLink.textContent).not.toContain("(X)");
    expect(archiveLink.textContent).not.toContain("원문 삭제됨");
    expect(
      container
        .querySelector("blockquote.blog-tweet-body")
        ?.getAttribute("cite")
    ).toBe("https://x.com/BlueSnyaiper/status/2135691862912672032");
  });

  it("rejects unsafe javascript: URLs and falls back to stack when quoted is present", () => {
    const { container } = renderWithIntl(
      <Tweet
        archiveUrl="javascript:alert(1)"
        handle="minpeter"
        media={[
          {
            alt: "Setup photo",
            height: 1600,
            src: "/assets/tweets/2111849585652203525/setup.webp",
            width: 1200,
          },
        ]}
        mediaLayout="rail"
        quoted={{
          author: "minpeter",
          date: "2026-10-18T15:59:12Z",
          handle: "minpeter",
          id: "2111849585652203525",
          lang: "en",
          text: "✅ Camera\n✅ Mirror",
        }}
        replyTo="@gakonst"
        status="live"
        url="javascript:alert(1)"
      >
        <p>it works!</p>
      </Tweet>
    );

    const figure = container.querySelector("figure.blog-tweet");
    expect(figure?.getAttribute("data-tweet-layout")).toBe("stack");
    expect(container.querySelector(".blog-tweet-reply")?.textContent).toContain(
      "@gakonst"
    );

    const links = screen.getAllByRole("link");
    for (const anchor of links) {
      expect(anchor.getAttribute("href")?.startsWith("https://")).toBe(true);
    }
  });

  it("registers Tweet and PullRequest in createBlogMdxComponents", () => {
    const components = createBlogMdxComponents();

    const MdxTweet = components.Tweet;
    const MdxPullRequest = components.PullRequest;
    renderWithIntl(
      <div>
        <MdxTweet
          handle="minpeter"
          labels={{
            archived: "Archived",
            deleted: "Deleted",
            onX: "(on X)",
            replyingTo: "Replying to",
            unavailable: "Unavailable",
          }}
          status="deleted"
        >
          <p>Archived excerpt</p>
        </MdxTweet>
        <MdxPullRequest
          additions={12}
          deletions={4}
          labels={{ onGitHub: "(on GitHub)" }}
          number={42}
          repo="minpeter/minpeter.v2"
          status="merged"
          title="Example MDX PullRequest"
        />
      </div>
    );

    expect(screen.getByText("Deleted")).toBeTruthy();
    expect(screen.getByText("Example MDX PullRequest")).toBeTruthy();
  });
});

describe("MDX PullRequest", () => {
  it("parses GitHub PR URL, formats diff stats with Unicode minus, and keeps landscape full-width stack", () => {
    const { container } = renderWithIntl(
      <PullRequest
        additions={624}
        date="2026-12-03T00:00:00Z"
        deletions={134}
        lang="en"
        media={[
          {
            alt: "Four searchable overlays QA collage",
            height: 942,
            src: "/assets/pr/omarchy-overlays.png",
            width: 1704,
          },
        ]}
        status="open"
        title="Let input methods type into clipboard, emoji, app grid, and image picker search"
        url="https://github.com/omacom/omarchy/pull/21430"
      >
        <p>
          Expose <code>effectiveText</code> so Fcitx5 filters live.
        </p>
        <ul>
          <li>Clipboard and emoji search</li>
          <li>35 IME engines verified</li>
        </ul>
      </PullRequest>
    );

    const figure = container.querySelector("figure.blog-tweet");
    expect(figure?.getAttribute("data-cite-kind")).toBe("pr");
    expect(figure?.getAttribute("data-tweet-status")).toBe("open");
    expect(figure?.getAttribute("data-tweet-layout")).toBe("stack");
    expect(figure?.getAttribute("data-tweet-aspect")).toBe("landscape");
    expect(figure?.lastElementChild?.tagName).toBe("FIGCAPTION");

    expect(container.querySelector(".blog-tweet-title")?.textContent).toContain(
      "Let input methods type into clipboard"
    );
    expect(
      container.querySelector("blockquote.blog-tweet-body--with-title ul")
    ).not.toBeNull();

    const link = screen.getByRole("link", { name: PR_OPEN_LINK_RE });
    expect(link.getAttribute("href")).toBe(
      "https://github.com/omacom/omarchy/pull/21430"
    );
  });

  it("keeps closed unmerged PRs clickable and auto-rails tall mobile screenshots", () => {
    const { container } = renderWithIntl(
      <div>
        <PullRequest
          additions={343}
          date="2026-07-29T00:00:00Z"
          deletions={5}
          lang="ko"
          number={3781}
          repo="atuinsh/atuin"
          status="closed"
          title="feat(search): add Dubeolsik layout fallback"
        >
          <p>두벌식 폴백 검색 토론 후 미머지 클로즈.</p>
        </PullRequest>

        <PullRequest
          additions={6354}
          date="2026-12-27T00:00:00Z"
          deletions={40}
          lang="en"
          media={[
            {
              alt: "GYUL mobile store page",
              height: 844,
              src: "/assets/pr/gyul-mobile.png",
              width: 390,
            },
          ]}
          number={200}
          repo="minpeter/minpeter.v2"
          status="merged"
          title="feat(store): integrate GYUL into /store"
        />
      </div>
    );

    const closedLink = screen.getByRole("link", { name: PR_CLOSED_LINK_RE });
    expect(closedLink.getAttribute("href")).toBe(
      "https://github.com/atuinsh/atuin/pull/3781"
    );

    const mergedLink = screen.getByRole("link", { name: PR_MERGED_LINK_RE });
    expect(mergedLink.getAttribute("href")).toBe(
      "https://github.com/minpeter/minpeter.v2/pull/200"
    );

    const figures = container.querySelectorAll("figure.blog-tweet");
    expect(figures[1]?.getAttribute("data-tweet-aspect")).toBe("tall-portrait");
    expect(figures[1]?.getAttribute("data-tweet-layout")).toBe("rail");
    expect(figures[1]?.querySelector("blockquote")).toBeNull();
  });

  it("rejects unsafe PR URLs and falls back to static colophon when repo/number absent", () => {
    const { container } = renderWithIntl(
      <PullRequest
        changedFiles={3}
        status="open"
        title="Untrusted link guard"
        url="javascript:alert(1)"
      />
    );

    expect(screen.queryByRole("link")).toBeNull();
    expect(container.querySelector(".blog-tweet-pr-stats")?.textContent).toBe(
      "3 files"
    );
  });
});
