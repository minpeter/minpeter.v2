import { describe, expect, it, vi } from "vitest";

import {
  getCachedPostsForLocale,
  getLocalizedPost,
  getLocalizedPosts,
} from "./source";

vi.mock("next/cache", () => ({
  cacheLife: vi.fn(),
}));

vi.mock("fumadocs-mdx/macro", () => ({
  defineDocs: () => ({
    toFumadocsSource: () => ({
      files: [
        {
          data: {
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
          path: "visible-post/index.mdx",
          type: "page",
        },
        {
          data: {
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
          path: "hidden-guide/index.mdx",
          type: "page",
        },
        {
          data: {
            description: "Visible English post summary",
            draft: false,
            hidden: false,
            info: {
              fullPath: "content/blog/visible-post/index.en.mdx",
              path: "visible-post/index.en.mdx",
            },
            lang: ["en"],
            machine_translated: false,
            published: new Date("2026-12-01T00:00:00Z"),
            title: "Visible English Post",
          },
          path: "visible-post/index.en.mdx",
          type: "page",
        },
        {
          data: {
            description: "Hidden English guide summary",
            draft: false,
            hidden: true,
            info: {
              fullPath: "content/blog/hidden-guide/index.en.mdx",
              path: "hidden-guide/index.en.mdx",
            },
            lang: ["en"],
            machine_translated: false,
            published: new Date("2026-12-02T00:00:00Z"),
            title: "Hidden English Guide",
          },
          path: "hidden-guide/index.en.mdx",
          type: "page",
        },
      ],
    }),
  }),
}));

describe("hidden blog posts", () => {
  it("excludes hidden posts from getCachedPostsForLocale for default and non-default locales", async () => {
    const koPosts = await getCachedPostsForLocale("ko");
    const enPosts = await getCachedPostsForLocale("en");

    expect(koPosts.map((post) => post.url)).toStrictEqual([
      "/blog/visible-post",
    ]);
    expect(enPosts.map((post) => post.url)).toStrictEqual([
      "/en/blog/visible-post",
    ]);
  });

  it("keeps hidden posts in direct-URL and sitemap/localized route lookups", () => {
    const post = getLocalizedPost(["hidden-guide"], "ko");
    const koLocalized = getLocalizedPosts("ko");

    expect(post?.url).toBe("/blog/hidden-guide");
    expect(post?.data.hidden).toBe(true);
    expect(koLocalized.map((item) => item.url)).toContain("/blog/hidden-guide");
  });
});
