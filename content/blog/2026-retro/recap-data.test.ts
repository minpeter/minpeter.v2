import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { EVENT_STATS, EVENTS } from "@/shared/events";

import {
  CHAPTERS,
  DAILY_CONTRIBUTIONS,
  dayOfYear,
  LONGEST_TRIP_KM,
  PHONE_SCREENS,
  STAGE_POSTERS,
  TRIPS,
  UPSTREAM_REPOS,
  WEEKLY_COMMANDS,
  YEAR_LEDGER,
} from "./recap-data";

const sum = (values: readonly number[]) =>
  values.reduce((total, value) => total + value, 0);

describe("2026 story data", () => {
  it("tells the chapters in the order they happened", () => {
    const days = CHAPTERS.map((chapter) => dayOfYear(chapter.date));
    expect(days).toEqual([...days].sort((a, b) => a - b));
    expect(new Set(days).size).toBe(days.length);
  });

  it("matches the counts quoted in the copy", () => {
    expect(sum(UPSTREAM_REPOS.map((repo) => repo.merged))).toBe(82);
    expect(UPSTREAM_REPOS).toHaveLength(27);
    expect(sum(WEEKLY_COMMANDS)).toBe(4773);
    expect(WEEKLY_COMMANDS.at(-1)).toBe(15);
    expect(TRIPS.filter((trip) => trip.move)).toHaveLength(3);
    expect(Math.max(...TRIPS.map((trip) => trip.km ?? 0))).toBe(
      LONGEST_TRIP_KM
    );
  });

  it("carries the real shape of the year", () => {
    expect(DAILY_CONTRIBUTIONS).toHaveLength(dayOfYear("2026-12-25") + 1);
    expect(sum(DAILY_CONTRIBUTIONS)).toBe(17_643);
    expect(DAILY_CONTRIBUTIONS.filter((count) => count > 0)).toHaveLength(331);
    expect(DAILY_CONTRIBUTIONS[dayOfYear("2026-01-31")]).toBe(0);
    expect(DAILY_CONTRIBUTIONS.indexOf(Math.max(...DAILY_CONTRIBUTIONS))).toBe(
      dayOfYear("2026-11-09")
    );

    const streak = DAILY_CONTRIBUTIONS.slice(
      dayOfYear("2026-07-19"),
      dayOfYear("2026-09-12") + 1
    );
    expect(streak).toHaveLength(56);
    expect(Math.min(...streak)).toBeGreaterThan(0);
  });

  it("sizes posters from the same head counts as the events page", () => {
    expect(STAGE_POSTERS).toHaveLength(6);
    for (const poster of STAGE_POSTERS) {
      const event = EVENTS.find((item) => item.slug === poster.slug);
      expect(event?.attendees).toBe(poster.attendees);
      expect(
        existsSync(
          path.join(process.cwd(), `public/assets/events/${poster.slug}.webp`)
        )
      ).toBe(true);
    }

    const hostedRow = YEAR_LEDGER.find((row) => row.label === "직접 연 행사");
    expect(hostedRow?.value).toBe(String(EVENT_STATS.totalHosted));
  });

  it("ships every phone screen it names", () => {
    for (const screen of PHONE_SCREENS) {
      const file = `public/assets/blog/2026-retro/openmobbin-${screen.slug}.webp`;
      expect(existsSync(path.join(process.cwd(), file))).toBe(true);
    }
  });
});
