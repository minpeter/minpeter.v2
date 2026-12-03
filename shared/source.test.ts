import { describe, expect, it, vi } from "vitest";

import { getCachedPostsForLocale, getLocalizedPost } from "./source";

vi.mock("next/cache", () => ({
  cacheLife: vi.fn(),
}));

vi.mock("fumadocs-mdx:collections/server", () => ({
  docs: [
    {
      description: "Visible post summary",
      draft: false,
      hidden: false,
      info: {
        fullPath: "content/blog/visible-post/index.mdx",
        path: "visible-post/index.mdx",
      },
      lang: ["ko"],
      machine_translated: false,
      published: new Date("2026-12-01T00:00:00Z"),
      title: "Visible Post",
    },
    {
      description: "Hidden AEO guide summary",
      draft: false,
      hidden: true,
      info: {
        fullPath: "content/blog/hidden-guide/index.mdx",
        path: "hidden-guide/index.mdx",
      },
      lang: ["ko"],
      machine_translated: false,
      published: new Date("2026-12-02T00:00:00Z"),
      title: "Hidden Guide",
    },
  ],
  meta: [],
}));

describe("hidden blog posts", () => {
  it("excludes hidden posts from getCachedPostsForLocale", async () => {
    const posts = await getCachedPostsForLocale("ko");

    expect(posts.map((post) => post.url)).toStrictEqual(["/blog/visible-post"]);
  });

  it("still resolves hidden posts via direct-URL lookup", () => {
    const post = getLocalizedPost(["hidden-guide"], "ko");

    expect(post?.url).toBe("/blog/hidden-guide");
    expect(post?.data.hidden).toBe(true);
  });
});
