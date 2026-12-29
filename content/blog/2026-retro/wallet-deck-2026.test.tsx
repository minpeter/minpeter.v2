// @vitest-environment jsdom
import { existsSync } from "node:fs";
import path from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { computeRailCardPose } from "./wallet-deck-3d";
import { WalletDeck2026 } from "./wallet-deck-2026";
import { getPassesForGroup, WALLET_PASSES_2026 } from "./wallet-deck-data";

const PUBLIC_DIR = path.resolve(process.cwd(), "public");
const LEADING_SLASHES_RE = /^\/+/u;

describe("WalletDeck2026", () => {
  afterEach(() => {
    cleanup();
  });

  it("includes all 24 passes across flights (10), passes (9), and cards (5) with verified textures on disk", () => {
    expect(WALLET_PASSES_2026).toHaveLength(24);
    expect(getPassesForGroup("flights")).toHaveLength(10);
    expect(getPassesForGroup("passes")).toHaveLength(9);
    expect(getPassesForGroup("cards")).toHaveLength(5);

    for (const pass of WALLET_PASSES_2026) {
      const diskPath = path.join(
        PUBLIC_DIR,
        pass.textureSrc.replace(LEADING_SLASHES_RE, "")
      );
      expect(existsSync(diskPath), `Missing texture ${pass.textureSrc}`).toBe(
        true
      );
    }
  });

  it("opens on flights with ICN -> SFO Air Premia YP111 active by default and switches groups cleanly", () => {
    render(<WalletDeck2026 />);

    const root = screen.getByTestId("wallet-deck-2026");
    expect(root.getAttribute("data-group")).toBe("flights");
    expect(
      screen
        .getByTestId("wallet-pass-airpremia-icn-sfo-mar27")
        .getAttribute("data-active")
    ).toBe("true");
    expect(screen.getByTestId("wallet-ledger").textContent).toContain(
      "ICN → SFO · Air Premia YP111"
    );

    // Switch to Event & Genius Bar passes (9)
    fireEvent.click(screen.getByTestId("wallet-tab-passes"));
    expect(root.getAttribute("data-group")).toBe("passes");
    expect(
      screen
        .getByTestId("wallet-pass-luma-openclaw-mar14")
        .getAttribute("data-active")
    ).toBe("true");
    expect(screen.getByTestId("wallet-ledger").textContent).toContain(
      "OpenClaw Builder Meetup in Seoul"
    );

    // Switch to Keys & Transit cards (5)
    fireEvent.click(screen.getByTestId("wallet-tab-cards"));
    expect(root.getAttribute("data-group")).toBe("cards");
    expect(
      screen.getByTestId("wallet-pass-homekey-yvy").getAttribute("data-active")
    ).toBe("true");
    expect(screen.getByTestId("wallet-ledger").textContent).toContain(
      "YVY · Apple Home Key"
    );
  });

  it("supports direct pass selection, arrow buttons, and keyboard arrows while ignoring modifier chords", () => {
    render(<WalletDeck2026 />);

    // Click Jeju Air return pass in the flights stack
    const jejuPass = screen.getByTestId("wallet-pass-jejuair-cju-gmp-feb25");
    fireEvent.click(jejuPass);
    expect(jejuPass.getAttribute("data-active")).toBe("true");
    expect(screen.getByTestId("wallet-ledger").textContent).toContain(
      "Jeju Air 7C138"
    );

    // ArrowRight advances to next flight
    fireEvent.keyDown(jejuPass, { key: "ArrowRight" });
    expect(
      screen
        .getByTestId("wallet-pass-asiana-gmp-cju-mar23")
        .getAttribute("data-active")
    ).toBe("true");

    // Modifier chords must not hijack navigation
    fireEvent.keyDown(screen.getByTestId("wallet-pass-asiana-gmp-cju-mar23"), {
      key: "ArrowRight",
      metaKey: true,
    });
    expect(
      screen
        .getByTestId("wallet-pass-asiana-gmp-cju-mar23")
        .getAttribute("data-active")
    ).toBe("true");

    // Header prev button steps back to Jeju Air
    fireEvent.click(screen.getByRole("button", { name: "이전 패스" }));
    expect(
      screen
        .getByTestId("wallet-pass-jejuair-cju-gmp-feb25")
        .getAttribute("data-active")
    ).toBe("true");
  });

  it("exposes semantic tablist roles, roving tabIndex, Home/End, and 1/2/3 group shortcuts", () => {
    render(<WalletDeck2026 />);
    const root = screen.getByTestId("wallet-deck-2026");

    const tablist = screen.getByRole("tablist");
    expect(tablist).toBeTruthy();
    const flightsTab = screen.getByTestId("wallet-tab-flights");
    const passesTab = screen.getByTestId("wallet-tab-passes");
    const cardsTab = screen.getByTestId("wallet-tab-cards");
    expect(flightsTab.getAttribute("role")).toBe("tab");
    expect(flightsTab.getAttribute("aria-selected")).toBe("true");
    expect(flightsTab.getAttribute("tabindex")).toBe("0");
    expect(passesTab.getAttribute("tabindex")).toBe("-1");

    // 2/3/1 shortcuts switch groups cleanly
    fireEvent.keyDown(root, { key: "3" });
    expect(root.getAttribute("data-group")).toBe("cards");
    expect(cardsTab.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(root, { key: "1" });
    expect(root.getAttribute("data-group")).toBe("flights");

    // Roving tabIndex + Home/End on pass buttons
    const flights = getPassesForGroup("flights");
    const activeHero = screen.getByTestId(
      "wallet-pass-airpremia-icn-sfo-mar27"
    );
    expect(activeHero.getAttribute("tabindex")).toBe("0");
    fireEvent.keyDown(activeHero, { key: "Home" });
    const firstFlight = screen.getByTestId(`wallet-pass-${flights[0].id}`);
    expect(firstFlight.getAttribute("data-active")).toBe("true");
    expect(firstFlight.getAttribute("tabindex")).toBe("0");

    fireEvent.keyDown(firstFlight, { key: "End" });
    const lastPass = flights.at(-1);
    expect(lastPass).toBeDefined();
    const lastFlight = screen.getByTestId(`wallet-pass-${lastPass?.id}`);
    expect(lastFlight.getAttribute("data-active")).toBe("true");
  });

  it("keeps rail cards centered, strictly ordered, hover-lifted without hero clipping, and bounded on mobile", () => {
    for (const count of [5, 9, 10]) {
      const testIndices = [0, Math.floor(count / 2), count - 1];
      for (const activeIndex of testIndices) {
        // Desktop horizontal rail invariants
        const desktopPoses = Array.from({ length: count }, (_, index) =>
          computeRailCardPose({
            activeIndex,
            compact: false,
            count,
            flipped: false,
            heroPitchOffset: 0,
            heroYawOffset: 0,
            index,
            isHovered: false,
          })
        );

        // Entire rail span is horizontally centered around x = 0 even at edge selections
        expect(
          Math.abs(desktopPoses[0].x + desktopPoses[count - 1].x)
        ).toBeLessThan(1e-6);

        // Strict left-to-right monotonic X order with zero NaN
        for (const pose of desktopPoses) {
          expect(Number.isFinite(pose.x)).toBe(true);
          expect(Number.isFinite(pose.z)).toBe(true);
        }
        for (let i = 1; i < count; i += 1) {
          expect(desktopPoses[i].x).toBeGreaterThan(desktopPoses[i - 1].x);
        }

        // Hero sits cleanly in front of every side card (including hovered side cards)
        const hero = desktopPoses[activeIndex];
        for (let i = 0; i < count; i += 1) {
          if (i === activeIndex) {
            continue;
          }
          const hovered = computeRailCardPose({
            activeIndex,
            compact: false,
            count,
            flipped: false,
            heroPitchOffset: 0,
            heroYawOffset: 0,
            index: i,
            isHovered: true,
          });
          expect(hovered.y).toBeGreaterThan(desktopPoses[i].y);
          expect(hovered.z).toBeGreaterThan(desktopPoses[i].z);
          expect(hero.z).toBeGreaterThan(hovered.z + 0.5);
        }

        // Flip rotates hero by exact PI radians
        const flippedHero = computeRailCardPose({
          activeIndex,
          compact: false,
          count,
          flipped: true,
          heroPitchOffset: 0,
          heroYawOffset: 0,
          index: activeIndex,
          isHovered: false,
        });
        expect(Math.abs(flippedHero.rotY - hero.rotY - Math.PI)).toBeLessThan(
          1e-6
        );

        // Compact mobile rail fits cleanly inside viewport bounds at EVERY activeIndex (0..count-1)
        const mobilePoses = Array.from({ length: count }, (_, index) =>
          computeRailCardPose({
            activeIndex,
            compact: true,
            count,
            flipped: false,
            heroPitchOffset: 0,
            heroYawOffset: 0,
            index,
            isHovered: false,
          })
        );
        const mobileHero = mobilePoses[activeIndex];
        expect(mobileHero.x).toBe(0);
        for (let i = 0; i < count; i += 1) {
          if (i === activeIndex) {
            continue;
          }
          expect(Math.abs(mobilePoses[i].x)).toBeLessThanOrEqual(1.1);
          expect(mobileHero.y).toBeGreaterThan(mobilePoses[i].y + 1.2);
          expect(mobileHero.z).toBeGreaterThan(mobilePoses[i].z + 0.6);
        }
      }
    }
  });
});
