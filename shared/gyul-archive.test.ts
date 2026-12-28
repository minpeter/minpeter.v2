import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  formatShortSha256,
  GYUL_EDITIONS,
  getDefaultGyulSpin,
  getGyulEdition,
  gyulTurntableToSpin,
  normalizeGyulEditionParam,
} from "./gyul-archive";

describe("gyul-archive", () => {
  it("loads verified 1-of-1 editions with backing public assets and Cycles turntables", () => {
    expect(GYUL_EDITIONS.length).toBeGreaterThan(0);

    const edition088 = getGyulEdition("088");
    expect(edition088).toBeDefined();
    expect(edition088?.code).toBe("GYL-088");
    expect(edition088?.seed).toBe(1130);
    expect(edition088?.turntable?.lighter.frameCount).toBe(12);
    expect(edition088?.turntable?.sleeve.frameCount).toBe(12);

    for (const edition of GYUL_EDITIONS) {
      for (const assetPath of Object.values(edition.assets)) {
        const diskPath = path.join(process.cwd(), "public", assetPath);
        expect(existsSync(diskPath), `Missing ${assetPath}`).toBe(true);
      }

      const views = edition.turntable
        ? [edition.turntable.lighter, edition.turntable.sleeve]
        : [];
      for (const view of views) {
        const spin = gyulTurntableToSpin(view);
        expect(spin.width).toBe(1024);
        expect(spin.height).toBe(1536);
        expect(spin.frameSources).toHaveLength(view.frameCount);
        for (const source of view.frameSources) {
          const [cleanPath] = source.split("?");
          const diskPath = path.join(process.cwd(), "public", cleanPath);
          expect(existsSync(diskPath), `Missing ${cleanPath}`).toBe(true);
        }
      }
    }

    const defaultSpin = getDefaultGyulSpin("lighter");
    expect(defaultSpin.frameCount).toBe(12);
    expect(defaultSpin.width).toBe(1024);
    expect(defaultSpin.height).toBe(1536);
  });

  it("normalizes shorthand edition identifiers into zero-padded canonical IDs", () => {
    expect(normalizeGyulEditionParam("088")).toBe("088");
    expect(normalizeGyulEditionParam("88")).toBe("088");
    expect(normalizeGyulEditionParam("#88")).toBe("088");
    expect(normalizeGyulEditionParam("GYL-088")).toBe("088");
    expect(normalizeGyulEditionParam("gy-88")).toBe("088");
    expect(normalizeGyulEditionParam(" 001 ")).toBe("001");
    expect(normalizeGyulEditionParam("1024")).toBe("1024");
  });

  it("rejects invalid edition lookups", () => {
    expect(normalizeGyulEditionParam("")).toBeNull();
    expect(normalizeGyulEditionParam("0")).toBeNull();
    expect(normalizeGyulEditionParam("abc")).toBeNull();
    expect(normalizeGyulEditionParam("../etc")).toBeNull();
  });

  it("abbreviates SHA-256 fingerprints cleanly", () => {
    const hash =
      "5c09e6c964da75ac8bbd88086f79f65e609402597ecde84f65469dc5c500b68d";
    expect(formatShortSha256(hash)).toBe("5c09e6c9…00b68d");
  });
});
