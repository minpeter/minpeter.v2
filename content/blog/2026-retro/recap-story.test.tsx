// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CHAPTERS } from "./recap-data";
import { RecapStory } from "./recap-story";

/** Reports the story as on screen as soon as it is observed. */
function createVisibleObserver(callback: IntersectionObserverCallback) {
  const observer = {
    disconnect: vi.fn<() => void>(),
    observe: () =>
      callback(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        observer as unknown as IntersectionObserver
      ),
  };
  return observer;
}

const currentChapter = () =>
  document
    .querySelector(".rs-plate[data-current]")
    ?.getAttribute("data-chapter");

const press = (key: string) =>
  fireEvent.keyDown(screen.getByTestId("recap-story"), { key });

describe("RecapStory", () => {
  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", createVisibleObserver);
    render(<RecapStory />);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("moves with the arrow keys and restarts with R", () => {
    expect(currentChapter()).toBe("wish");
    press("ArrowRight");
    press("ArrowRight");
    expect(currentChapter()).toBe("moves");
    press("ArrowLeft");
    expect(currentChapter()).toBe("upstream");
    press("r");
    expect(currentChapter()).toBe("wish");
  });

  it("advances when the chapter timer runs out", () => {
    const timer = document.querySelector(".rs-timer-fill");
    expect(timer).not.toBeNull();
    // jsdom has no unprefixed `animation` style, so React listens for this one.
    fireEvent(
      timer as Element,
      new Event("webkitAnimationEnd", { bubbles: true })
    );
    expect(currentChapter()).toBe("upstream");
  });

  it("pauses with Space, but leaves Space alone on ordinary buttons", () => {
    const story = screen.getByTestId("recap-story");
    expect(story.dataset.playing).toBe("true");
    press(" ");
    expect(story.dataset.playing).toBe("false");
    fireEvent.keyDown(screen.getByRole("button", { name: "본문 읽기" }), {
      key: " ",
    });
    expect(story.dataset.playing).toBe("false");
  });

  it("jumps from the index and from the progress bar", () => {
    fireEvent.click(screen.getByRole("button", { name: "목차" }));
    const nav = screen.getByRole("navigation", { name: "스토리 목차" });
    const rows = nav.querySelectorAll("button");
    expect(rows).toHaveLength(CHAPTERS.length);
    fireEvent.click(rows[8] as HTMLButtonElement);
    expect(currentChapter()).toBe("hired");

    const progress = screen.getByRole("group", { name: "스토리 진행" });
    const segments = progress.querySelectorAll("button");
    expect(segments).toHaveLength(CHAPTERS.length);
    fireEvent.click(segments[6] as HTMLButtonElement);
    expect(currentChapter()).toBe("boxes");
  });

  it("keeps hidden plates out of reach", () => {
    press("ArrowRight");
    const hidden = document.querySelectorAll(".rs-plate:not([data-current])");
    expect(hidden).toHaveLength(2);
    for (const plate of hidden) {
      expect(plate.hasAttribute("inert")).toBe(true);
    }
  });

  it("updates segment states and deck controls across chapters", () => {
    const story = screen.getByTestId("recap-story");
    const progress = screen.getByRole("group", { name: "스토리 진행" });
    const segments = progress.querySelectorAll<HTMLButtonElement>("button");

    expect(segments[0]?.dataset.state).toBe("current");
    expect(segments[1]?.dataset.state).toBe("future");

    fireEvent.click(screen.getByRole("button", { name: "일시정지" }));
    expect(story.dataset.playing).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "재생" }));
    expect(story.dataset.playing).toBe("true");

    const nextControls = screen.getAllByRole("button", { name: "다음 장" });
    const deckNext = nextControls.find(
      (btn) => btn.dataset.command === "next"
    ) as HTMLButtonElement;
    fireEvent.click(deckNext);
    expect(currentChapter()).toBe("upstream");
    expect(segments[0]?.dataset.state).toBe("past");
    expect(segments[1]?.dataset.state).toBe("current");
    expect(segments[2]?.dataset.state).toBe("future");

    fireEvent.click(segments[CHAPTERS.length - 1] as HTMLButtonElement);
    expect(currentChapter()).toBe("closing");
    expect(deckNext.disabled).toBe(true);
  });

  it("starts paused under prefers-reduced-motion and enables playback when Play is clicked", () => {
    cleanup();
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        addEventListener: vi.fn(),
        addListener: vi.fn(),
        dispatchEvent: vi.fn(),
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        onchange: null,
        removeEventListener: vi.fn(),
        removeListener: vi.fn(),
      }))
    );

    render(<RecapStory />);
    const story = screen.getByTestId("recap-story");
    expect(story.dataset.playing).toBe("false");
    expect(story.dataset.motion).toBeUndefined();

    const playBtn = screen.getByRole("button", { name: "재생" });
    fireEvent.click(playBtn);
    expect(story.dataset.motion).toBe("force");
    expect(story.dataset.playing).toBe("true");
  });

  it("renders a leader tick only on the narrow shell chart when the edge label clears a taller neighbor", () => {
    const progress = screen.getByRole("group", { name: "스토리 진행" });
    const segments = progress.querySelectorAll<HTMLButtonElement>("button");
    fireEvent.click(segments[4] as HTMLButtonElement);
    expect(currentChapter()).toBe("shell");

    const wide = document.querySelector(".rs-field-wide");
    const tall = document.querySelector(".rs-field-tall");
    expect(wide?.querySelectorAll(".rs-field-leader")).toHaveLength(0);
    expect(tall?.querySelectorAll(".rs-field-leader")).toHaveLength(1);
  });
});
