// @vitest-environment jsdom
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CAT_BOX_SPIN, CatBoxSpin } from "./cat-box-spin";

vi.mock("@/components/product-spin", () => ({
  ProductSpin: ({
    alt,
    onAngleChange,
    resetOnLeave,
    spin,
  }: {
    alt?: string;
    onAngleChange?: (degrees: number) => void;
    resetOnLeave?: boolean;
    spin: typeof CAT_BOX_SPIN;
  }) => {
    const handleTrigger = () => {
      onAngleChange?.(180);
    };

    return (
      <div
        aria-label={alt}
        aria-valuemax={spin.frameCount - 1}
        aria-valuemin={0}
        aria-valuenow={0}
        data-frame-count={spin.frameCount}
        data-reset-on-leave={String(resetOnLeave)}
        data-testid="product-spin"
        onClick={handleTrigger}
        onKeyDown={handleTrigger}
        role="slider"
        tabIndex={0}
      />
    );
  },
}));

const SPIN_DIR = resolve(
  process.cwd(),
  "public/assets/blog/2026-retro/cat-box-spin"
);

describe("CatBoxSpin", () => {
  afterEach(cleanup);
  it("ships all 48 progressive-tier WebP frames under public/assets", () => {
    expect(CAT_BOX_SPIN.basePath).toBe("/assets/blog/2026-retro/cat-box-spin");
    expect(CAT_BOX_SPIN.frameCount).toBe(48);
    expect(CAT_BOX_SPIN.frameCount % 12).toBe(0);
    expect(CAT_BOX_SPIN.frameCount % 24).toBe(0);

    for (let i = 1; i <= CAT_BOX_SPIN.frameCount; i += 1) {
      const file = resolve(SPIN_DIR, `${String(i).padStart(2, "0")}.webp`);
      expect(existsSync(file)).toBe(true);
    }
  });

  it("renders a persistent-angle 360-degree turntable and updates degree readout", () => {
    render(<CatBoxSpin />);
    const slider = screen.getByTestId("product-spin");
    expect(slider.getAttribute("data-frame-count")).toBe("48");
    expect(slider.getAttribute("data-reset-on-leave")).toBe("false");
    expect(screen.getByTestId("cat-box-spin-angle").textContent).toBe("0°");

    fireEvent.click(slider);
    expect(screen.getByTestId("cat-box-spin-angle").textContent).toBe("180°");
  });
});
