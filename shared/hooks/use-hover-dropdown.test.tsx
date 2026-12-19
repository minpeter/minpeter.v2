// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useHoverDropdown } from "./use-hover-dropdown";

const noop = () => null;

function mouseEvent<T extends HTMLElement>(): ReactPointerEvent<T> {
  return { pointerType: "mouse" } as ReactPointerEvent<T>;
}

describe("desktop dropdown interactions", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: (query: string): MediaQueryList => ({
        addEventListener: noop,
        addListener: noop,
        dispatchEvent: () => true,
        matches: false,
        media: query,
        onchange: null,
        removeEventListener: noop,
        removeListener: noop,
      }),
    });
    Object.defineProperty(navigator, "maxTouchPoints", {
      configurable: true,
      value: 0,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("opens from the dropdown trigger on desktop", () => {
    const { result } = renderHook(() => useHoverDropdown());

    act(() => result.current.handleOpenChange(true));

    expect(result.current.isOpen).toBeTruthy();
  });

  it("closes after leaving the safe triangle to outside instead of stranding open", () => {
    const { result } = renderHook(() =>
      useHoverDropdown({ closeDelay: 100, openDelay: 50 })
    );

    const trigger = document.createElement("button");
    trigger.getBoundingClientRect = () => new DOMRect(100, 0, 40, 20);
    const content = document.createElement("div");
    content.getBoundingClientRect = () => new DOMRect(60, 40, 120, 80);
    result.current.triggerRef.current = trigger;
    result.current.contentRef.current = content;

    act(() => {
      result.current.handleMouseEnter(mouseEvent());
      vi.advanceTimersByTime(50);
    });
    expect(result.current.isOpen).toBe(true);

    // Leave trigger and enter the safe triangle between trigger (120, 20) and content (40..200, 40).
    act(() => {
      result.current.handleMouseLeave(mouseEvent());
      document.dispatchEvent(
        new MouseEvent("mousemove", { clientX: 120, clientY: 30 })
      );
      vi.advanceTimersByTime(200);
    });
    expect(result.current.isOpen).toBe(true);

    // Move out of the safe triangle to completely outside.
    act(() => {
      document.dispatchEvent(
        new MouseEvent("mousemove", { clientX: 500, clientY: 500 })
      );
      vi.advanceTimersByTime(100);
    });
    expect(result.current.isOpen).toBe(false);
  });

  it("cancels a pending open timer when manually closed", () => {
    const { result } = renderHook(() =>
      useHoverDropdown({ closeDelay: 100, openDelay: 50 })
    );

    act(() => {
      result.current.handleMouseEnter(mouseEvent());
      vi.advanceTimersByTime(20);
      result.current.handleOpenChange(false);
      vi.advanceTimersByTime(100);
    });

    expect(result.current.isOpen).toBe(false);
  });

  it("clears previous close timers instead of letting orphaned timers close prematurely", () => {
    const { result } = renderHook(() =>
      useHoverDropdown({ closeDelay: 100, openDelay: 50 })
    );

    act(() => {
      result.current.handleOpenChange(true);
    });
    expect(result.current.isOpen).toBe(true);

    act(() => {
      result.current.handleMouseLeave(mouseEvent());
      vi.advanceTimersByTime(80);
      // Second leave replaces the close timer rather than leaking the first one.
      result.current.handleContentMouseLeave(mouseEvent());
      vi.advanceTimersByTime(30);
    });
    // First timer would have fired at 100ms; second timer still has 70ms left.
    expect(result.current.isOpen).toBe(true);

    act(() => {
      vi.advanceTimersByTime(70);
    });
    expect(result.current.isOpen).toBe(false);
  });
});
