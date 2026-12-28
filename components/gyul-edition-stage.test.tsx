// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getDefaultGyulSpin } from "@/shared/gyul-archive";

import { GyulEditionStage } from "./gyul-edition-stage";

const COPY = {
  backAlt: "GYUL #088 back",
  backLabel: "Back / 360° Unwrap",
  cardHint: "Drag or tap to flip",
  frontAlt: "GYUL #088 front",
  frontLabel: "Front / Archive Mark",
  modeLabel: "Inspect mode",
  modes: {
    card: "Warranty Card",
    object: "360° Object",
  },
  objectHint: "Drag to rotate",
  spinLighter: "GYUL with lighter 360°",
  spinSleeve: "GYUL sleeve 360°",
  stageLabel: "Flip GYUL #088 warranty card",
  viewLabel: "View",
  views: {
    lighter: "With lighter",
    sleeve: "Sleeve only",
  },
};

describe("GyulEditionStage", () => {
  beforeEach(() => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        addEventListener: vi.fn(),
        addListener: vi.fn(),
        dispatchEvent: vi.fn(),
        matches: true,
        media: query,
        onchange: null,
        removeEventListener: vi.fn(),
        removeListener: vi.fn(),
      })),
      writable: true,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("toggles between 360° Cycles object turntable (lighter/sleeve) and 3D warranty card", () => {
    const turntable = {
      lighter: getDefaultGyulSpin("lighter"),
      sleeve: getDefaultGyulSpin("sleeve"),
    };

    render(
      <NuqsTestingAdapter>
        <GyulEditionStage
          backSrc="/assets/gyul/editions/088/back.webp"
          copy={COPY}
          frontSrc="/assets/gyul/editions/088/front.webp"
          turntable={turntable}
        />
      </NuqsTestingAdapter>
    );

    const stage = screen.getByTestId("gyul-edition-stage");
    expect(stage.dataset.mode).toBe("object");
    expect(stage.dataset.view).toBe("lighter");
    expect(screen.getByTestId("product-spin")).toBeTruthy();

    fireEvent.click(screen.getByRole("radio", { name: COPY.views.sleeve }));
    expect(stage.dataset.view).toBe("sleeve");

    fireEvent.click(screen.getByRole("radio", { name: COPY.modes.card }));
    expect(stage.dataset.mode).toBe("card");
    expect(screen.getByTestId("gyul-warranty-card-3d")).toBeTruthy();
  });
});
