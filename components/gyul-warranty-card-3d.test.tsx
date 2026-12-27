// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GyulWarrantyCard3D } from "./gyul-warranty-card-3d";

const COPY = {
  backAlt: "GYUL #088 back",
  backLabel: "Back / 360° Unwrap",
  frontAlt: "GYUL #088 front",
  frontLabel: "Front / Archive Mark",
  hint: "Drag or tap to flip",
  stageLabel: "Flip GYUL #088 warranty card",
};

describe("GyulWarrantyCard3D", () => {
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

  it("starts on front and flips between front and back via toggle buttons and keyboard", () => {
    render(
      <GyulWarrantyCard3D
        backSrc="/assets/gyul/editions/088/back.webp"
        copy={COPY}
        frontSrc="/assets/gyul/editions/088/front.webp"
      />
    );

    const stage = screen.getByTestId("gyul-warranty-card-3d");
    const frontBtn = screen.getByTestId("gyul-card-front-btn");
    const backBtn = screen.getByTestId("gyul-card-back-btn");

    expect(stage.dataset.side).toBe("front");
    expect(frontBtn.getAttribute("aria-pressed")).toBe("true");
    expect(backBtn.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(backBtn);
    expect(stage.dataset.side).toBe("back");
    expect(backBtn.getAttribute("aria-pressed")).toBe("true");

    const stageButton = screen.getByRole("button", { name: COPY.stageLabel });
    fireEvent.keyDown(stageButton, { key: "Enter" });
    expect(stage.dataset.side).toBe("front");
  });
});
