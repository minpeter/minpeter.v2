// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import RouteLoading from "../app/[locale]/products/[slug]/loading";
import ListLoading from "../app/[locale]/products/loading";
import { ProductCustomizerSkeleton } from "./product-customizer-skeleton";

afterEach(cleanup);

describe("product loading skeletons", () => {
  it("keeps real introduction and actions accessible while the preview suspends", () => {
    render(
      <ProductCustomizerSkeleton
        actions={<a href="#download">Download</a>}
        intro={<h1>MARU60 DIY KIT</h1>}
      />
    );
    expect(
      screen
        .getByRole("heading", { name: "MARU60 DIY KIT" })
        .closest('[aria-hidden="true"]')
    ).toBeNull();
    expect(
      screen
        .getByRole("link", { name: "Download" })
        .closest('[aria-hidden="true"]')
    ).toBeNull();
    const skeleton = screen.getByTestId("product-customizer-skeleton");
    expect(skeleton.getAttribute("aria-busy")).toBe("true");
    expect(skeleton.querySelectorAll(".store-custom-sidebar")).toHaveLength(1);
    expect(skeleton.querySelectorAll(".store-custom-visual")).toHaveLength(1);
    expect(skeleton.querySelectorAll(".store-media-stage")).toHaveLength(1);
    expect(skeleton.querySelectorAll(".store-custom-color")).toHaveLength(8);
    expect(skeleton.querySelectorAll(".store-custom-kit")).toHaveLength(6);
    expect(
      skeleton.querySelectorAll(".store-custom-details-placeholder")
    ).toHaveLength(1);
  });

  it("reserves the stage, selectors, CTA and collapsed specs row in route loading", () => {
    render(<RouteLoading />);
    const skeleton = screen.getByTestId("product-detail-skeleton");
    expect(skeleton.getAttribute("aria-busy")).toBe("true");
    expect(skeleton.querySelectorAll(".store-product-heading")).toHaveLength(1);
    expect(skeleton.querySelectorAll(".store-custom-visual")).toHaveLength(1);
    expect(skeleton.querySelectorAll(".store-media-stage")).toHaveLength(1);
    expect(skeleton.querySelectorAll(".store-custom-color")).toHaveLength(7);
    expect(
      skeleton.querySelectorAll(".store-custom-details-placeholder")
    ).toHaveLength(1);
    expect(
      skeleton.querySelectorAll(".store-actions .store-button[data-store-cta]")
    ).toHaveLength(1);
    expect(skeleton.querySelector(".store-media")).toBeNull();
    expect(skeleton.querySelector("input,button,a,summary")).toBeNull();
    expect(
      skeleton.querySelectorAll('[aria-hidden="true"]').length
    ).toBeGreaterThanOrEqual(2);
  });

  it("uses the catalog's portrait ratio and reserves its two caption lines", () => {
    render(<ListLoading />);
    const skeleton = screen.getByTestId("product-list-skeleton");
    expect(
      skeleton
        .querySelector('[data-slot="skeleton"]')
        ?.classList.contains("aspect-[2/3]")
    ).toBe(true);
    expect(skeleton.querySelectorAll(".store-card")).toHaveLength(2);
    expect(
      skeleton
        .querySelectorAll(".store-card")[0]
        ?.querySelectorAll(".store-card-caption > div")
    ).toHaveLength(2);
  });
});
