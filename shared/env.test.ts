import { afterEach, describe, expect, it, vi } from "vitest";

const ENVIRONMENT_KEYS = [
  "NEXT_PUBLIC_GA_MEASUREMENT_ID",
  "NEXT_PUBLIC_VERCEL_ENV",
  "NODE_ENV",
  "PORT",
  "PUBLIC_BASE_URL",
  "SKIP_ENV_VALIDATION",
  "VERCEL_ENV",
  "VERCEL_URL",
] as const;

type EnvironmentOverrides = Readonly<
  Partial<Record<(typeof ENVIRONMENT_KEYS)[number], string>>
>;

function loadEnvironment(overrides: EnvironmentOverrides = {}) {
  vi.resetModules();
  vi.unstubAllEnvs();

  for (const key of ENVIRONMENT_KEYS) {
    vi.stubEnv(key, undefined);
  }
  vi.stubEnv("NODE_ENV", "test");

  for (const [key, value] of Object.entries(overrides)) {
    vi.stubEnv(key, value);
  }

  return import("./env");
}

describe("environment configuration", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("prefers PUBLIC_BASE_URL over environment-derived URLs", async () => {
    const { getBaseUrl } = await loadEnvironment({
      PUBLIC_BASE_URL: "https://preview.example.com",
      VERCEL_ENV: "production",
    });

    expect(getBaseUrl()).toBe("https://preview.example.com");
  });

  it("uses the canonical production URL", async () => {
    const { getBaseUrl } = await loadEnvironment({
      VERCEL_ENV: "production",
    });

    expect(getBaseUrl()).toBe("https://minpeter.com");
  });

  it("uses VERCEL_URL for preview deployments", async () => {
    const { getBaseUrl } = await loadEnvironment({
      VERCEL_ENV: "preview",
      VERCEL_URL: "branch.example.vercel.app",
    });

    expect(getBaseUrl()).toBe("https://branch.example.vercel.app");
  });

  it("falls back to NEXT_PUBLIC_VERCEL_ENV", async () => {
    const { getBaseUrl } = await loadEnvironment({
      NEXT_PUBLIC_VERCEL_ENV: "production",
    });

    expect(getBaseUrl()).toBe("https://minpeter.com");
  });

  it("uses the parsed PORT for the local URL", async () => {
    const { getBaseUrl } = await loadEnvironment({ PORT: "4173" });

    expect(getBaseUrl()).toBe("http://localhost:4173");
  });

  it("treats empty optional values as undefined", async () => {
    const { env, getBaseUrl } = await loadEnvironment({
      NEXT_PUBLIC_GA_MEASUREMENT_ID: "",
      NEXT_PUBLIC_VERCEL_ENV: "",
      PUBLIC_BASE_URL: "",
      VERCEL_ENV: "",
      VERCEL_URL: "",
    });

    expect(env.NEXT_PUBLIC_GA_MEASUREMENT_ID).toBeUndefined();
    expect(env.NEXT_PUBLIC_VERCEL_ENV).toBeUndefined();
    expect(env.PUBLIC_BASE_URL).toBeUndefined();
    expect(env.VERCEL_ENV).toBeUndefined();
    expect(env.VERCEL_URL).toBeUndefined();
    expect(getBaseUrl()).toBe("http://localhost:3000");
  });

  it("accepts a valid GA4 measurement ID", async () => {
    const { env } = await loadEnvironment({
      NEXT_PUBLIC_GA_MEASUREMENT_ID: "G-PM2026ABCD",
    });

    expect(env.NEXT_PUBLIC_GA_MEASUREMENT_ID).toBe("G-PM2026ABCD");
  });

  it.each(["UA-123456-1", "g-lowercase", "G-123-456", "G-"])(
    "rejects invalid GA4 measurement ID %s",
    async (invalidId) => {
      await expect(
        loadEnvironment({ NEXT_PUBLIC_GA_MEASUREMENT_ID: invalidId })
      ).rejects.toThrow();
    }
  );

  it("returns the GA4 measurement ID only for Vercel production builds", async () => {
    const { getGaMeasurementId } = await loadEnvironment({
      NEXT_PUBLIC_GA_MEASUREMENT_ID: "G-PM2026ABCD",
      NODE_ENV: "production",
      VERCEL_ENV: "production",
    });

    expect(getGaMeasurementId()).toBe("G-PM2026ABCD");
  });

  it("omits the GA4 measurement ID on preview, local, and non-production builds", async () => {
    const preview = await loadEnvironment({
      NEXT_PUBLIC_GA_MEASUREMENT_ID: "G-PM2026ABCD",
      NODE_ENV: "production",
      VERCEL_ENV: "preview",
    });
    expect(preview.getGaMeasurementId()).toBeUndefined();

    const localProd = await loadEnvironment({
      NEXT_PUBLIC_GA_MEASUREMENT_ID: "G-PM2026ABCD",
      NODE_ENV: "production",
    });
    expect(localProd.getGaMeasurementId()).toBeUndefined();

    const dev = await loadEnvironment({
      NEXT_PUBLIC_GA_MEASUREMENT_ID: "G-PM2026ABCD",
      NODE_ENV: "development",
      VERCEL_ENV: "production",
    });
    expect(dev.getGaMeasurementId()).toBeUndefined();

    const unset = await loadEnvironment({
      NODE_ENV: "production",
      VERCEL_ENV: "production",
    });
    expect(unset.getGaMeasurementId()).toBeUndefined();
  });

  it("rejects invalid values when validation is enabled", async () => {
    await expect(
      loadEnvironment({ PUBLIC_BASE_URL: "not a URL" })
    ).rejects.toThrow();
  });

  it("allows invalid values when validation is skipped", async () => {
    const { env } = await loadEnvironment({
      PUBLIC_BASE_URL: "not a URL",
      SKIP_ENV_VALIDATION: "true",
    });

    expect(env.PUBLIC_BASE_URL).toBe("not a URL");
  });
});
