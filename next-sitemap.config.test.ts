import { describe, expect, it, vi } from "vitest";

import sitemapConfig from "./next-sitemap.config.js";
import { defaultLocale, locales } from "./shared/i18n/locales.js";
import { routing } from "./shared/i18n/routing";

interface SitemapEntry {
  alternateRefs: { href: string; hreflang: string }[];
  changefreq: string;
  lastmod?: string;
  loc: string;
  priority: number;
}

const transform = (path: string) =>
  (sitemapConfig.transform as (config: object, path: string) => SitemapEntry)(
    {},
    path
  );

describe("next-sitemap.config.js", () => {
  it("excludes redirected store/product URLs and publishes localized Maru60 alternates", () => {
    for (const prefix of ["", "/ko", "/en", "/ja"]) {
      expect(transform(`${prefix}/products`)).toBeNull();
      expect(transform(`${prefix}/products/maru60`)).toBeNull();
      expect(transform(`${prefix}/products/rule60-hhkb-unibody`)).toBeNull();
      expect(transform(`${prefix}/store/rule60-hhkb-unibody`)).toBeNull();
      const entry = transform(`${prefix}/store/maru60`);
      expect(entry.loc).toBe(`${prefix === "/ko" ? "" : prefix}/store/maru60`);
      expect(entry.alternateRefs.map((item) => item.href)).toContain(
        "https://minpeter.com/store/maru60"
      );
    }
  });
  it("derives its locales from the same module as next-intl routing", () => {
    // The guard this file exists for: the sitemap used to re-declare the
    // locale list, so adding a locale silently produced a sitemap missing it.
    expect([...locales]).toStrictEqual([...routing.locales]);
    expect(defaultLocale).toBe(routing.defaultLocale);
  });

  it("strips the default-locale prefix", () => {
    expect(transform(`/${defaultLocale}/blog/post`).loc).toBe("/blog/post");
    expect(transform(`/${defaultLocale}`).loc).toBe("/");
  });

  it("keeps the prefix for non-default locales", () => {
    expect(transform("/en/blog/post").loc).toBe("/en/blog/post");
    expect(transform("/ja").loc).toBe("/ja");
  });

  it("emits one hreflang per locale plus x-default", () => {
    // Blog posts depend on the build manifest (covered below); use a page that
    // exists in every locale.
    const { alternateRefs } = transform("/en/show");

    expect(alternateRefs.map((ref) => ref.hreflang)).toStrictEqual([
      ...locales,
      "x-default",
    ]);
    expect(alternateRefs.at(-1)?.href).toBe("https://minpeter.com/show");
  });

  it("ranks every localized homepage as the top priority", () => {
    for (const locale of locales) {
      const path = locale === defaultLocale ? "/" : `/${locale}`;
      expect(transform(path).priority).toBe(1);
    }
  });

  it("ranks store and blog paths above other pages and provides store lastmod", () => {
    expect(transform("/store").priority).toBe(0.85);
    expect(transform("/en/store/maru60").priority).toBe(0.85);
    expect(transform("/store/skateboard-stand").lastmod).toBeDefined();
    expect(transform("/en/blog/post").priority).toBe(0.8);
    expect(transform("/en/show").priority).toBe(0.7);
  });

  it("drops unlisted hash routes for every locale", () => {
    const hash = "a".repeat(32);

    expect(transform(`/${hash}`)).toBeNull();
    for (const locale of locales) {
      expect(transform(`/${locale}/${hash}`)).toBeNull();
    }
  });

  it("drops prerendered OG image and RSS feed routes", () => {
    for (const path of [
      "/ko/opengraph-image",
      "/en/blog/opengraph-image",
      "/ja/show/the-load-balancer/opengraph-image",
      "/ko/blog/og/ai-sdk",
      "/en/og/not-found",
      "/ja/blog/rss.xml",
    ]) {
      expect(transform(path)).toBeNull();
    }
  });

  it("lists only prerendered editions of a blog post as alternates", async () => {
    const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = await import(
      "node:fs"
    );
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const dir = mkdtempSync(join(tmpdir(), "sitemap-"));
    mkdirSync(join(dir, ".next"));
    writeFileSync(
      join(dir, ".next/prerender-manifest.json"),
      JSON.stringify({
        routes: {
          "/en/blog/both": {},
          "/en/blog/no-korean": {},
          "/ja/blog/both": {},
          "/ja/blog/no-korean": {},
          "/ko/blog/both": {},
          "/ko/blog/ko-only": {},
        },
      })
    );
    const cwd = process.cwd();
    process.chdir(dir);
    try {
      vi.resetModules();
      const fresh = (await import("./next-sitemap.config.js")).default;
      const run = (path: string) =>
        (fresh.transform as (config: object, path: string) => SitemapEntry)(
          {},
          path
        );

      expect(
        run("/ko/blog/both").alternateRefs.map((ref) => ref.hreflang)
      ).toStrictEqual(["en", "ko", "ja", "x-default"]);
      expect(run("/ko/blog/ko-only").alternateRefs).toStrictEqual([]);
      // Two non-default editions still form an alternate set (no x-default).
      expect(
        run("/en/blog/no-korean").alternateRefs.map((ref) => ref.hreflang)
      ).toStrictEqual(["en", "ja"]);
      // Non-blog pages exist in every locale regardless of the manifest.
      expect(run("/ko/show").alternateRefs).toHaveLength(4);
      expect(run("/ko/show").lastmod).toBeUndefined();
    } finally {
      process.chdir(cwd);
      rmSync(dir, { force: true, recursive: true });
    }
  });

  it("derives blog post lastmod from MDX frontmatter instead of build time", async () => {
    const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = await import(
      "node:fs"
    );
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const dir = mkdtempSync(join(tmpdir(), "sitemap-lastmod-"));
    mkdirSync(join(dir, "content/blog/sample-post"), { recursive: true });
    mkdirSync(join(dir, "content/blog/(awa)/grouped-post"), {
      recursive: true,
    });
    writeFileSync(
      join(dir, "content/blog/sample-post/index.mdx"),
      "---\npublished: 2024-12-22 21:16:00\ntitle: Sample\n---\nBody\n"
    );
    writeFileSync(
      join(dir, "content/blog/(awa)/grouped-post/index.mdx"),
      "---\npublished: 2025-03-10 09:00:00\nlastModified: 2025-04-02 09:00:00\ntitle: Grouped\n---\nBody\n"
    );
    const cwd = process.cwd();
    process.chdir(dir);
    try {
      vi.resetModules();
      const fresh = (await import("./next-sitemap.config.js")).default;
      const run = (path: string) =>
        (fresh.transform as (config: object, path: string) => SitemapEntry)(
          { autoLastmod: true },
          path
        );

      expect(run("/ko/blog/sample-post").lastmod).toBe(
        "2024-12-22T12:16:00.000Z"
      );
      expect(run("/en/blog/sample-post").lastmod).toBe(
        "2024-12-22T12:16:00.000Z"
      );
      expect(run("/en/blog/grouped-post").lastmod).toBe(
        "2025-04-02T00:00:00.000Z"
      );
      expect(run("/en/resume").lastmod).toBeUndefined();
    } finally {
      process.chdir(cwd);
      rmSync(dir, { force: true, recursive: true });
    }
  });

  it("picks the later of Git commit date and frontmatter published date", async () => {
    const { execFileSync } = await import("node:child_process");
    const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = await import(
      "node:fs"
    );
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const dir = mkdtempSync(join(tmpdir(), "sitemap-git-lastmod-"));
    mkdirSync(join(dir, "content/blog/edited-later"), { recursive: true });
    mkdirSync(join(dir, "content/blog/backfilled"), { recursive: true });
    mkdirSync(join(dir, "content/blog/한글-슬러그"), { recursive: true });
    mkdirSync(join(dir, "content/blog/series/한글-하위"), { recursive: true });
    mkdirSync(join(dir, "content/blog/(outer)/(inner)/grouped-post"), {
      recursive: true,
    });
    writeFileSync(
      join(dir, "content/blog/edited-later/index.mdx"),
      "---\npublished: 2024-01-10 09:00:00\ntitle: Edited Later\n---\nBody\n"
    );
    writeFileSync(
      join(dir, "content/blog/backfilled/index.mdx"),
      "---\npublished: 2026-06-15 09:00:00\ntitle: Backfilled\n---\nBody\n"
    );
    writeFileSync(
      join(dir, "content/blog/한글-슬러그/index.mdx"),
      "---\npublished: 2024-02-01 09:00:00\ntitle: Hangul\n---\nBody\n"
    );
    writeFileSync(
      join(dir, "content/blog/series/한글-하위/index.mdx"),
      "---\npublished: 2024-03-01 09:00:00\ntitle: Nested Hangul\n---\nBody\n"
    );
    writeFileSync(
      join(dir, "content/blog/(outer)/(inner)/grouped-post/index.mdx"),
      "---\npublished: 2024-04-01 09:00:00\ntitle: Grouped Post\n---\nBody\n"
    );
    const gitEnv = {
      ...process.env,
      GIT_AUTHOR_DATE: "2025-05-01T12:00:00Z",
      GIT_AUTHOR_EMAIL: "test@example.com",
      GIT_AUTHOR_NAME: "Test",
      GIT_COMMITTER_DATE: "2025-05-01T12:00:00Z",
      GIT_COMMITTER_EMAIL: "test@example.com",
      GIT_COMMITTER_NAME: "Test",
    };
    execFileSync("git", ["init"], { cwd: dir, env: gitEnv, stdio: "ignore" });
    execFileSync("git", ["config", "core.quotePath", "true"], {
      cwd: dir,
      env: gitEnv,
      stdio: "ignore",
    });
    execFileSync("git", ["add", "."], {
      cwd: dir,
      env: gitEnv,
      stdio: "ignore",
    });
    execFileSync("git", ["commit", "-m", "initial"], {
      cwd: dir,
      env: gitEnv,
      stdio: "ignore",
    });

    const cwd = process.cwd();
    process.chdir(dir);
    try {
      vi.resetModules();
      const fresh = (await import("./next-sitemap.config.js")).default;
      const run = (path: string) =>
        (fresh.transform as (config: object, path: string) => SitemapEntry)(
          { autoLastmod: true },
          path
        );

      // Git commit (2025-05-01) is newer than published (2024-01-10 KST)
      expect(run("/ko/blog/edited-later").lastmod).toBe(
        "2025-05-01T12:00:00.000Z"
      );
      // Published (2026-06-15 KST = 00:00Z) is newer than Git commit (2025-05-01)
      expect(run("/ko/blog/backfilled").lastmod).toBe(
        "2026-06-15T00:00:00.000Z"
      );
      // Non-ASCII and percent-encoded slugs (including nested paths) match Git commit history even with core.quotePath=true
      expect(run(`/ko/blog/${encodeURIComponent("한글-슬러그")}`).lastmod).toBe(
        "2025-05-01T12:00:00.000Z"
      );
      expect(
        run(`/ko/blog/series/${encodeURIComponent("한글-하위")}`).lastmod
      ).toBe("2025-05-01T12:00:00.000Z");
      // Consecutive Fumadocs route-group folders ((outer)/(inner)) strip cleanly
      expect(run("/ko/blog/grouped-post").lastmod).toBe(
        "2025-05-01T12:00:00.000Z"
      );
      // %2F inside a single segment must stay encoded and never alias a nested post
      expect(
        run(`/ko/blog/series%2F${encodeURIComponent("한글-하위")}`).lastmod
      ).toBeUndefined();
    } finally {
      process.chdir(cwd);
      rmSync(dir, { force: true, recursive: true });
    }
  });

  it("ignores Git dates in shallow clones, where the boundary commit claims every file", async () => {
    const { execFileSync } = await import("node:child_process");
    const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = await import(
      "node:fs"
    );
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const root = mkdtempSync(join(tmpdir(), "sitemap-shallow-lastmod-"));
    const origin = join(root, "origin");
    const clone = join(root, "clone");
    mkdirSync(join(origin, "content/blog/old-post"), { recursive: true });
    writeFileSync(
      join(origin, "content/blog/old-post/index.mdx"),
      "---\npublished: 2024-01-10 09:00:00\ntitle: Old\n---\nBody\n"
    );
    const commit = (message: string, date: string) => {
      const env = {
        ...process.env,
        GIT_AUTHOR_DATE: date,
        GIT_AUTHOR_EMAIL: "test@example.com",
        GIT_AUTHOR_NAME: "Test",
        GIT_COMMITTER_DATE: date,
        GIT_COMMITTER_EMAIL: "test@example.com",
        GIT_COMMITTER_NAME: "Test",
      };
      execFileSync("git", ["add", "."], { cwd: origin, env, stdio: "ignore" });
      execFileSync("git", ["commit", "-m", message], {
        cwd: origin,
        env,
        stdio: "ignore",
      });
    };
    execFileSync("git", ["init"], { cwd: origin, stdio: "ignore" });
    commit("old post", "2024-01-10T00:00:00Z");
    writeFileSync(join(origin, "unrelated.txt"), "later\n");
    commit("unrelated", "2026-11-01T00:00:00Z");
    execFileSync(
      "git",
      ["clone", "--quiet", "--depth=1", `file://${origin}`, clone],
      { stdio: "ignore" }
    );

    const cwd = process.cwd();
    process.chdir(clone);
    try {
      vi.resetModules();
      const fresh = (await import("./next-sitemap.config.js")).default;
      const run = (path: string) =>
        (fresh.transform as (config: object, path: string) => SitemapEntry)(
          {},
          path
        );

      // A depth-1 clone reports old-post as added on 2026-11-01; frontmatter wins.
      expect(run("/ko/blog/old-post").lastmod).toBe("2024-01-10T00:00:00.000Z");
    } finally {
      process.chdir(cwd);
      rmSync(root, { force: true, recursive: true });
    }
  });
});
