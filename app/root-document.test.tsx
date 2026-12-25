import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RootDocument } from "./root-document";

const { getGaMeasurementIdMock, mockEnv } = vi.hoisted(() => ({
  getGaMeasurementIdMock: vi.fn<() => string | undefined>(),
  mockEnv: {
    NODE_ENV: "production" as "development" | "production" | "test",
    VERCEL_ENV: "production" as
      | "development"
      | "preview"
      | "production"
      | undefined,
  },
}));

vi.mock("@next/third-parties/google", () => ({
  GoogleAnalytics: ({ gaId }: { gaId: string }) => (
    <div data-ga-id={gaId} data-testid="ga-script" />
  ),
}));

vi.mock("@vercel/analytics/react", () => ({
  Analytics: () => null,
}));

vi.mock("@vercel/speed-insights/next", () => ({
  SpeedInsights: () => null,
}));

vi.mock("next/font/google", () => ({
  Geist: () => ({ variable: "font-geist" }),
  Geist_Mono: () => ({ variable: "font-geist-mono" }),
}));

vi.mock("nuqs/adapters/next", () => ({
  NuqsAdapter: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("react-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-dom")>();
  return {
    ...actual,
    preload: vi.fn(),
  };
});

vi.mock("@/components/ai-referral-tracker", () => ({
  AiReferralTracker: () => null,
}));

vi.mock("@/components/footer", () => ({
  default: () => <footer />,
}));

vi.mock("@/components/theme-favicon", () => ({
  ThemeFavicon: () => null,
}));

vi.mock("@/components/theme-provider", () => ({
  ThemeProvider: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("@/shared/env", () => ({
  env: mockEnv,
  getGaMeasurementId: () => getGaMeasurementIdMock(),
}));

describe("app/root-document.tsx", () => {
  afterEach(() => {
    getGaMeasurementIdMock.mockReset();
    mockEnv.NODE_ENV = "production";
    mockEnv.VERCEL_ENV = "production";
  });

  it("renders GoogleAnalytics with the configured production measurement ID", () => {
    getGaMeasurementIdMock.mockReturnValue("G-MINPETER01");

    const html = renderToStaticMarkup(
      <RootDocument lang="ko">
        <p>hello</p>
      </RootDocument>
    );

    expect(html).toContain('data-ga-id="G-MINPETER01"');
    expect(html).not.toContain("G-8L34G6HSJS");
  });

  it("omits GoogleAnalytics when no production measurement ID is active", () => {
    getGaMeasurementIdMock.mockReturnValue(undefined);
    mockEnv.VERCEL_ENV = "preview";

    const html = renderToStaticMarkup(
      <RootDocument lang="ko">
        <p>hello</p>
      </RootDocument>
    );

    expect(html).not.toContain("data-ga-id");
    expect(html).not.toContain("G-8L34G6HSJS");
  });
});
