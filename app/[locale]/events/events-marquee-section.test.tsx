// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { describe, expect, it, vi } from "vitest";

import { EVENTS } from "@/shared/events";
import ko from "@/shared/i18n/ko.json";

import type * as marqueeCanvasModule from "./events-marquee-canvas";
import { EventsMarqueeSection } from "./events-marquee-section";

vi.mock(
  import("./events-marquee-canvas"),
  () =>
    ({
      EventsMarqueeCanvas: () => <div data-testid="mock-marquee-canvas" />,
    }) as unknown as Partial<typeof marqueeCanvasModule>
);

const LUMA_LINK_NAME = /^Luma/u;
const ARCHIVE_LINK_NAME = /^아카이브/u;
const STARTER_KIT_LINK_NAME = /^pss-mgba/u;
const FIELD_NOTE_LINK_NAME = /^현장 취재/u;

function renderStage(searchParams?: string) {
  return render(
    <NuqsTestingAdapter searchParams={searchParams}>
      <NextIntlClientProvider locale="ko" messages={ko}>
        <EventsMarqueeSection events={EVENTS} header={<nav>Nav</nav>} />
      </NextIntlClientProvider>
    </NuqsTestingAdapter>
  );
}

describe("app/[locale]/events/events-marquee-section.tsx", () => {
  it("renders the focused event readout, links, and 10-tick scrubber without a vertical list", () => {
    renderStage();

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Omarchy Seoul Meetup 001"
    );
    expect(screen.queryByTestId("events-index-drawer")).toBeNull();

    const scrubber = screen.getByTestId("events-scrubber");
    const ticks = scrubber.querySelectorAll('[role="radio"]');
    expect(ticks).toHaveLength(10);
    expect(
      screen
        .getByTestId("events-tick-omarchy-seoul-meetup-001")
        .getAttribute("aria-checked")
    ).toBe("true");

    const lumaLink = screen.getByRole("link", { name: LUMA_LINK_NAME });
    expect(lumaLink.getAttribute("href")).toBe("https://luma.com/e6b115nm");
    expect(lumaLink.getAttribute("target")).toBe("_blank");

    const archiveLink = screen.getByRole("link", { name: ARCHIVE_LINK_NAME });
    expect(archiveLink.getAttribute("href")).toBe(
      "https://omarchyarchive.com/posts/minpeter-omarchy-seoul-meetup-001"
    );
  });

  it("switches the focused event via the tick scrubber and exposes event-specific links", () => {
    renderStage();

    fireEvent.click(screen.getByTestId("events-tick-pokemon-trainer-harness"));

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "최고의 포켓몬 트레이너는 어떤 하네스인가?"
    );
    expect(
      screen
        .getByRole("link", { name: STARTER_KIT_LINK_NAME })
        .getAttribute("href")
    ).toBe("https://github.com/minpeter/pss-mgba");
    expect(
      screen
        .getByRole("link", { name: FIELD_NOTE_LINK_NAME })
        .getAttribute("href")
    ).toBe("https://frontiernote.com/field-notes/first-map");
  });

  it("opens the optional index drawer and filters events by role", () => {
    renderStage();

    fireEvent.click(screen.getByTestId("events-index-toggle"));
    expect(screen.getByTestId("events-index-drawer")).toBeDefined();
    expect(screen.getAllByTestId("event-item")).toHaveLength(10);

    fireEvent.click(screen.getByTestId("events-filter-speaker"));
    expect(screen.getAllByTestId("event-item")).toHaveLength(2);
    expect(
      screen.getByTestId("events-scrubber").querySelectorAll('[role="radio"]')
    ).toHaveLength(2);

    fireEvent.click(screen.getByTestId("events-filter-created"));
    expect(screen.getAllByTestId("event-item")).toHaveLength(3);
  });

  it("hydrates role filter and event deep-link from URL query params", () => {
    renderStage("?role=speaker");

    expect(
      screen.getByTestId("events-scrubber").querySelectorAll('[role="radio"]')
    ).toHaveLength(2);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Ralphthon × ULW Wrapup"
    );
  });

  it("supports ?event= deep-links, prev/next stepper buttons, and keyboard arrows", () => {
    renderStage("?event=omocon-seoul-hashed");

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "OmOCon Seoul with Hashed"
    );
    expect(screen.getByText("07 / 10")).toBeDefined();

    fireEvent.click(screen.getByTestId("events-next"));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Ralphthon × ULW Wrapup"
    );
    expect(screen.getByText("08 / 10")).toBeDefined();

    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "OmOCon Seoul with Hashed"
    );

    // Browser modifier shortcuts must not be hijacked
    fireEvent.keyDown(window, { altKey: true, key: "ArrowRight" });
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    fireEvent.keyDown(window, { ctrlKey: true, key: "j" });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "OmOCon Seoul with Hashed"
    );
  });

  it("renders a static fallback poster and hides the play toggle when WebGL is unavailable", async () => {
    renderStage();

    // jsdom lacks WebGL, so the client probe switches directly to the fallback poster without loading Three.js
    const poster = await screen.findByRole("img", {
      name: "Omarchy Seoul Meetup 001",
    });
    expect(poster).toBeDefined();
    expect(screen.queryByTestId("events-play-toggle")).toBeNull();
  });
});
