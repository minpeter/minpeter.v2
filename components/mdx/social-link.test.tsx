// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { createBlogMdxComponents } from "@/app/[locale]/blog/[...slug]/mdx-components";

import { Mention, parseSocialUrl, SocialLink, XLink } from "./social-link";

const MARTEN_X_RE = /@marten_maxxx\s*\(X\)/u;
const MINPETER_ON_X_RE = /@minpeter\s*\(on X\)/u;
const THREAD_ON_X_RE = /thread\s*\(on X\)/u;
const ORIGINAL_X_RE = /원글\s*\(X\)/u;
const MINPETER_X_RE = /@minpeter\s*\(X\)/u;
const GAKONST_X_RE = /@gakonst\s*\(X\)/u;
const MINPETER_GH_RE = /@minpeter\s*\(GitHub\)/u;
const MINPETER_LI_RE = /minpeter\s*\(LinkedIn\)/u;
const WOONGGI_LI_RE = /Woonggi Min\s*\(on LinkedIn\)/u;
const MINPETER_THREADS_RE = /@minpeter\s*\(Threads\)/u;
const PR_GH_RE = /PR #16890\s*\(GitHub\)/u;
const THREADS_POST_RE = /스레드\s*\(Threads\)/u;
const LINKEDIN_POST_RE = /링크드인 글\s*\(LinkedIn\)/u;

afterEach(() => {
  cleanup();
});

describe("parseSocialUrl", () => {
  it("parses X, GitHub, LinkedIn, and Threads URLs accurately", () => {
    expect(parseSocialUrl("https://x.com/marten_maxxx")).toEqual({
      handle: "marten_maxxx",
      href: "https://x.com/marten_maxxx",
      kind: "profile",
      platform: "x",
    });

    expect(
      parseSocialUrl(
        "https://www.x.com/marten_maxxx/status/2135395547121176906?s=20"
      )
    ).toEqual({
      handle: "marten_maxxx",
      href: "https://www.x.com/marten_maxxx/status/2135395547121176906?s=20",
      kind: "status",
      platform: "x",
      statusId: "2135395547121176906",
    });

    expect(
      parseSocialUrl(
        "https://mobile.twitter.com/minpeter/statuses/2082179288586227712"
      )
    ).toEqual({
      handle: "minpeter",
      href: "https://mobile.twitter.com/minpeter/statuses/2082179288586227712",
      kind: "status",
      platform: "x",
      statusId: "2082179288586227712",
    });

    expect(
      parseSocialUrl("https://x.com/i/web/status/2136164341858922655")
    ).toEqual({
      href: "https://x.com/i/web/status/2136164341858922655",
      kind: "status",
      platform: "x",
      statusId: "2136164341858922655",
    });

    expect(parseSocialUrl("https://github.com/aarnphm")).toEqual({
      handle: "aarnphm",
      href: "https://github.com/aarnphm",
      kind: "profile",
      platform: "github",
    });

    expect(
      parseSocialUrl("https://github.com/vllm-project/vllm/pull/16890")
    ).toEqual({
      handle: "vllm-project",
      href: "https://github.com/vllm-project/vllm/pull/16890",
      kind: "repo",
      platform: "github",
    });

    expect(parseSocialUrl("https://github.com/topics/ai")).toEqual({
      href: "https://github.com/topics/ai",
      kind: "other",
      platform: "github",
    });

    expect(parseSocialUrl("https://kr.linkedin.com/in/minpeter/")).toEqual({
      handle: "minpeter",
      href: "https://kr.linkedin.com/in/minpeter/",
      kind: "profile",
      platform: "linkedin",
    });

    expect(parseSocialUrl("https://www.linkedin.com/company/openai")).toEqual({
      handle: "openai",
      href: "https://www.linkedin.com/company/openai",
      kind: "profile",
      platform: "linkedin",
    });

    expect(
      parseSocialUrl("https://www.linkedin.com/posts/minpeter_example-123")
    ).toEqual({
      href: "https://www.linkedin.com/posts/minpeter_example-123",
      kind: "post",
      platform: "linkedin",
    });

    expect(parseSocialUrl("https://www.threads.com/@minpeter")).toEqual({
      handle: "minpeter",
      href: "https://www.threads.com/@minpeter",
      kind: "profile",
      platform: "threads",
    });

    expect(
      parseSocialUrl("https://www.threads.net/@minpeter/post/C8abc123")
    ).toEqual({
      handle: "minpeter",
      href: "https://www.threads.net/@minpeter/post/C8abc123",
      kind: "post",
      platform: "threads",
      statusId: "C8abc123",
    });
  });

  it("rejects unsupported hosts, lookalike domains, relative paths, and non-HTTP schemes", () => {
    expect(parseSocialUrl("https://netflix.com/title/123")).toBeNull();
    expect(parseSocialUrl("https://x.com.evil.example/minpeter")).toBeNull();
    expect(parseSocialUrl("https://notgithub.com/minpeter")).toBeNull();
    expect(
      parseSocialUrl("https://raw.githubusercontent.com/minpeter/repo/main/a")
    ).toBeNull();
    expect(parseSocialUrl("https://evil.linkedin.com/in/minpeter")).toBeNull();
    expect(
      parseSocialUrl("https://threads.com.evil.example/@minpeter")
    ).toBeNull();
    expect(parseSocialUrl("/blog/liquidware")).toBeNull();
    expect(parseSocialUrl("#section")).toBeNull();
    expect(parseSocialUrl("mailto:test@example.com")).toBeNull();
    expect(parseSocialUrl("javascript:alert(1)")).toBeNull();
    expect(parseSocialUrl("")).toBeNull();
    expect(parseSocialUrl()).toBeNull();
  });
});

describe("SocialLink, Mention, and XLink", () => {
  it("renders a quiet inline social link with decorative icon and accessible label", () => {
    render(
      <XLink href="https://x.com/marten_maxxx/status/2135395547121176906">
        <code>@marten_maxxx</code>
      </XLink>
    );

    const link = screen.getByRole("link", { name: MARTEN_X_RE });
    expect(link.getAttribute("href")).toBe(
      "https://x.com/marten_maxxx/status/2135395547121176906"
    );
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link.hasAttribute("data-social-link")).toBe(true);
    expect(link.hasAttribute("data-social-compact")).toBe(true);
    expect(link.getAttribute("data-social-platform")).toBe("x");
    expect(link.getAttribute("data-social-kind")).toBe("status");
    expect(link.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(link.querySelector(".sr-only")?.textContent).toBe(" (X)");
  });

  it("supports Mention shorthand props across X, GitHub, LinkedIn, and Threads", () => {
    const { container } = render(
      <>
        <Mention x="@gakonst" />
        <Mention github="minpeter" />
        <Mention linkedin="in/minpeter" />
        <Mention linkedin="minpeter" srLabels={{ linkedin: "(on LinkedIn)" }}>
          Woonggi Min
        </Mention>
        <Mention threads="@minpeter" />
        <Mention />
      </>
    );

    const xLink = screen.getByRole("link", { name: GAKONST_X_RE });
    expect(xLink.getAttribute("href")).toBe("https://x.com/gakonst");
    expect(xLink.getAttribute("data-social-platform")).toBe("x");
    expect(xLink.getAttribute("data-social-kind")).toBe("profile");

    const githubLink = screen.getByRole("link", { name: MINPETER_GH_RE });
    expect(githubLink.getAttribute("href")).toBe("https://github.com/minpeter");
    expect(githubLink.getAttribute("data-social-platform")).toBe("github");
    expect(githubLink.getAttribute("data-social-kind")).toBe("profile");

    const linkedinHandleLink = screen.getByRole("link", {
      name: MINPETER_LI_RE,
    });
    expect(linkedinHandleLink.getAttribute("href")).toBe(
      "https://www.linkedin.com/in/minpeter"
    );
    expect(linkedinHandleLink.getAttribute("data-social-platform")).toBe(
      "linkedin"
    );

    const linkedinNameLink = screen.getByRole("link", {
      name: WOONGGI_LI_RE,
    });
    expect(linkedinNameLink.getAttribute("href")).toBe(
      "https://www.linkedin.com/in/minpeter"
    );

    const threadsLink = screen.getByRole("link", { name: MINPETER_THREADS_RE });
    expect(threadsLink.getAttribute("href")).toBe(
      "https://www.threads.com/@minpeter"
    );
    expect(threadsLink.getAttribute("data-social-platform")).toBe("threads");
    expect(threadsLink.getAttribute("data-social-kind")).toBe("profile");

    expect(container.querySelectorAll("a")).toHaveLength(5);
  });

  it("supports XLink handle and status shorthand props and returns null when empty", () => {
    const { container } = render(
      <>
        <XLink handle="@minpeter" srLabel="(on X)" />
        <XLink handle="minpeter" srLabel="(on X)" status="2136164341858922655">
          thread
        </XLink>
        <XLink />
      </>
    );

    const profileLink = screen.getByRole("link", { name: MINPETER_ON_X_RE });
    expect(profileLink.getAttribute("href")).toBe("https://x.com/minpeter");
    expect(profileLink.getAttribute("data-social-kind")).toBe("profile");

    const statusLink = screen.getByRole("link", { name: THREAD_ON_X_RE });
    expect(statusLink.getAttribute("href")).toBe(
      "https://x.com/minpeter/status/2136164341858922655"
    );
    expect(statusLink.getAttribute("data-social-kind")).toBe("status");

    expect(container.querySelectorAll("a")).toHaveLength(2);
  });

  it("marks short handles as compact while allowing long quotes and raw URLs to wrap", () => {
    render(
      <>
        <SocialLink href="https://x.com/fortysevenfx/status/1772492722269512153">
          <code>@fortysevenfx</code>
        </SocialLink>
        <SocialLink href="https://github.com/openai/openai-python/blob/main/README.md">
          https://github.com/openai/openai-python/blob/main/README.md
        </SocialLink>
        <SocialLink href="https://x.com/marten_maxxx/status/2136118357321830689">
          내 디자인을 타이포그래피, 색상, UI 요소까지 그대로 베껴 놓고 내 원본
          글 아래에서 복제품을 홍보하다니 염치가 없다
        </SocialLink>
      </>
    );

    const [shortLink, rawGithubUrl, longQuoteLink] =
      screen.getAllByRole("link");
    expect(shortLink.hasAttribute("data-social-compact")).toBe(true);
    expect(rawGithubUrl.hasAttribute("data-social-compact")).toBe(false);
    expect(longQuoteLink.hasAttribute("data-social-compact")).toBe(false);
  });
});

describe("createBlogMdxComponents social link auto-enhancement", () => {
  it("enhances X, GitHub, LinkedIn, and Threads anchors while skipping non-social and image-only links", () => {
    const { a: Anchor } = createBlogMdxComponents({
      socialLinkLabels: {
        github: "(GitHub)",
        linkedin: "(LinkedIn)",
        threads: "(Threads)",
        x: "(X)",
      },
    });

    render(
      <div>
        <Anchor href="https://x.com/minpeter/status/2136164341858922655">
          원글
        </Anchor>
        <Anchor href="https://twitter.com/minpeter">@minpeter</Anchor>
        <Anchor href="https://github.com/vllm-project/vllm/pull/16890">
          PR #16890
        </Anchor>
        <Anchor href="https://www.linkedin.com/posts/minpeter_123">
          링크드인 글
        </Anchor>
        <Anchor href="https://www.threads.net/@minpeter/post/C8abc123">
          스레드
        </Anchor>
        <Anchor href="https://github.com/minpeter">
          {createElement("img", {
            alt: "badge",
            height: 20,
            src: "/badge.png",
            width: 20,
          })}
        </Anchor>
        <Anchor href="https://netflix.com/watch/1">Netflix</Anchor>
        <Anchor href="/blog">Blog</Anchor>
        <Anchor href="#top">Top</Anchor>
      </div>
    );

    const xPost = screen.getByRole("link", { name: ORIGINAL_X_RE });
    expect(xPost.getAttribute("data-social-platform")).toBe("x");
    expect(xPost.getAttribute("data-social-kind")).toBe("status");

    const twitterProfile = screen.getByRole("link", { name: MINPETER_X_RE });
    expect(twitterProfile.getAttribute("data-social-platform")).toBe("x");
    expect(twitterProfile.getAttribute("data-social-kind")).toBe("profile");

    const githubPr = screen.getByRole("link", { name: PR_GH_RE });
    expect(githubPr.getAttribute("data-social-platform")).toBe("github");
    expect(githubPr.getAttribute("data-social-kind")).toBe("repo");

    const linkedinPost = screen.getByRole("link", { name: LINKEDIN_POST_RE });
    expect(linkedinPost.getAttribute("data-social-platform")).toBe("linkedin");
    expect(linkedinPost.getAttribute("data-social-kind")).toBe("post");

    const threadsPost = screen.getByRole("link", { name: THREADS_POST_RE });
    expect(threadsPost.getAttribute("data-social-platform")).toBe("threads");
    expect(threadsPost.getAttribute("data-social-kind")).toBe("post");

    const imageOnlyLink = screen.getByRole("link", { name: "badge" });
    expect(imageOnlyLink.hasAttribute("data-social-link")).toBe(false);
    expect(imageOnlyLink.querySelector("svg")).toBeNull();

    const netflix = screen.getByRole("link", { name: "Netflix" });
    expect(netflix.hasAttribute("data-social-link")).toBe(false);
    expect(netflix.querySelector("svg")).toBeNull();

    const internal = screen.getByRole("link", { name: "Blog" });
    expect(internal.hasAttribute("data-social-link")).toBe(false);

    const anchor = screen.getByRole("link", { name: "Top" });
    expect(anchor.hasAttribute("data-social-link")).toBe(false);
  });
});
