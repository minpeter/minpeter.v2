import { instant } from "@next/playwright";
import { expect, test as it, test } from "@playwright/test";

/**
 * Soft-nav instant() guards. Run against a production build with
 * EXPOSE_TESTING_API=1 (see instant-nav.rig.md). Public site — no auth.
 */

test.describe("instant soft-nav: home → blog", () => {
  it("blog list shell commits under instant()", async ({ page }) => {
    await page.goto("/");
    const trigger = page.getByTestId("home-link-blog");
    await expect(trigger).toBeVisible({ timeout: 20_000 });

    await instant(page, async () => {
      await trigger.click();
      await expect(page.getByTestId("blog-list-shell")).toBeVisible();
    });
  });
});

test.describe("instant soft-nav: blog → post", () => {
  it("blog post shell commits under instant()", async ({ page }) => {
    await page.goto("/blog");
    // Prefer an in-app post link (external_url posts open a new origin).
    const trigger = page.locator('a[data-testid="blog-post-link"]').first();
    await expect(trigger).toBeVisible({ timeout: 20_000 });

    await instant(page, async () => {
      await trigger.click();
      await expect(page.getByTestId("blog-post-shell")).toBeVisible();
    });
  });
});

test.describe("instant soft-nav: show → tech-stack-ball", () => {
  it("showcase shell commits under instant()", async ({ page }) => {
    await page.goto("/show");
    const trigger = page
      .locator('a[href*="/show/tech-stack-ball"]')
      .or(page.getByTestId("showcase-link-techStack"))
      .first();
    await expect(trigger).toBeVisible({ timeout: 20_000 });

    await instant(page, async () => {
      await trigger.click();
      await expect(page.getByTestId("showcase-detail-shell")).toBeVisible();
    });
  });
});

test.describe("instant soft-nav: home → recent post", () => {
  it("recent post content commits under instant()", async ({ page }) => {
    await page.goto("/");
    const trigger = page.locator('a[data-testid="home-post-link"]').first();
    await expect(trigger).toBeVisible({ timeout: 20_000 });

    await instant(page, async () => {
      await trigger.click();
      await expect(page.getByTestId("blog-post-content")).toBeVisible();
    });
  });
});

test.describe("instant soft-nav: products → detail", () => {
  it("product detail commits under instant()", async ({ page }) => {
    await page.goto("/products");
    const trigger = page.getByTestId("product-link-maru60");
    await expect(trigger).toBeVisible({ timeout: 20_000 });

    await instant(page, async () => {
      await trigger.click();
      await expect(page.getByTestId("product-detail")).toBeVisible();
    });
  });
});

test.describe("instant soft-nav: home → events", () => {
  it("events shell commits under instant()", async ({ page }) => {
    await page.goto("/");
    const trigger = page.getByTestId("home-link-events");
    await expect(trigger).toBeVisible({ timeout: 20_000 });

    await instant(page, async () => {
      await trigger.click();
      await expect(page.getByTestId("events-page")).toBeVisible();
    });
  });
});
