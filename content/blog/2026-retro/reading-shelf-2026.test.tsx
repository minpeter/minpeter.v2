// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it } from "vitest";

import { ReadingShelf2026 } from "./reading-shelf-2026";
import { READING_SHELF_2026 } from "./reading-shelf-data";

function renderShelf() {
  return render(
    <NextIntlClientProvider locale="ko" messages={{}}>
      <ReadingShelf2026 />
    </NextIntlClientProvider>
  );
}

describe("ReadingShelf2026", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders all 7 books including Dune Vol 1 with Night Pharmacy opened by default", () => {
    renderShelf();
    expect(READING_SHELF_2026.some((b) => b.id === "dune-1")).toBe(true);
    expect(READING_SHELF_2026.some((b) => b.id === "pride-prejudice")).toBe(
      false
    );
    expect(
      screen.getByTestId("shelf-book-night-pharmacy").getAttribute("data-open")
    ).toBe("true");
    for (const book of READING_SHELF_2026) {
      expect(screen.getByTestId(`shelf-book-${book.id}`)).toBeTruthy();
    }
    expect(screen.getByTestId("shelf-ledger").textContent).toContain(
      "어둔 밤을 지키는 야간약국"
    );
    expect(screen.queryByTestId("shelf-inspect-btn")).toBeNull();
    expect(screen.queryByTestId("shelf-inspect-view")).toBeNull();
  });

  it("switches active book to Dune Vol 1 on click and stays in shelf mode on second click", () => {
    renderShelf();
    const duneSlot = screen.getByTestId("shelf-book-dune-1");

    fireEvent.click(duneSlot);
    expect(duneSlot.getAttribute("data-open")).toBe("true");
    expect(screen.getByTestId("shelf-ledger").textContent).toContain(
      "듄 신장판 1"
    );

    // Clicking the already-open book stays on the shelf (no inspect drawer/modal)
    fireEvent.click(duneSlot);
    expect(duneSlot.getAttribute("data-open")).toBe("true");
    expect(screen.getByTestId("shelf-row")).toBeTruthy();
    expect(screen.queryByTestId("shelf-inspect-view")).toBeNull();
  });

  it("supports keyboard and header arrow navigation while ignoring modifier chords", () => {
    renderShelf();
    const pharmacySlot = screen.getByTestId("shelf-book-night-pharmacy");

    fireEvent.keyDown(pharmacySlot, { key: "ArrowRight" });
    expect(
      screen.getByTestId("shelf-book-toemarok-1").getAttribute("data-open")
    ).toBe("true");

    // Modifier chords must not hijack browser navigation
    fireEvent.keyDown(screen.getByTestId("shelf-book-toemarok-1"), {
      key: "ArrowRight",
      metaKey: true,
    });
    expect(
      screen.getByTestId("shelf-book-toemarok-1").getAttribute("data-open")
    ).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "이전 책" }));
    expect(
      screen.getByTestId("shelf-book-night-pharmacy").getAttribute("data-open")
    ).toBe("true");
  });
});
