import { LIQUIDWARE_QUOTES as QUOTES } from "./liquidware-match-cut.data";
import type { ReelState } from "./liquidware-match-cut-riffle";
import { attachRiffle } from "./liquidware-match-cut-riffle";
import type { ReelClock } from "./liquidware-match-cut-timing";
import {
  CATCH_MS,
  DIVE_MS,
  PUNCH_MS,
  planShots,
  REST_HOLD_MS,
  tick,
} from "./liquidware-match-cut-timing";

/* Infinite-looping documentary match-cut player. All cuts, camera transitions,
   and press/drag riffle updates stay completely outside React. */

export const SHOTS = planShots(QUOTES);
export const LAST = QUOTES.length - 1;

/** How much of the stage must be visible to run the loop automatically. */
const WATCHED = 0.3;

interface Move {
  readonly duration: number;
  readonly easing: string;
}

/** Match-on-action punch-zoom back into the locked word before wrapping to 0. */
const PUNCH: Move = {
  duration: PUNCH_MS,
  easing: "cubic-bezier(0.55, 0, 0.9, 0.5)",
};
/** Smooth pullback to inspect a paused capture. */
const PULL: Move = { duration: 480, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" };
/** Finale pullback onto the full blog page before the resting breath. */
const FINALE: Move = {
  duration: 680,
  easing: "cubic-bezier(0.22, 1, 0.36, 1)",
};
/** Grabbing a paused capture to riffle glides straight back onto the word. */
const GRAB: Move = { duration: 150, easing: "cubic-bezier(0.23, 1, 0.32, 1)" };

/**
 * Active shot phase:
 * - `dive`: opening entry glide into page 0 + highlighter sweep
 * - `cut`: standard hard match-cut (pages 1..17)
 * - `land`: hero landing on page 18 + felt-tip highlighter sweep
 * - `rest`: smooth pullback & crisp hold on page 18 before looping
 * - `punch`: match-on-action accelerate-in before cutting mid-motion to page 0
 * - `catch`: page 0 catches the punch momentum seamlessly into the next cycle
 */
type Entry = "catch" | "cut" | "dive" | "land" | "punch" | "rest";

const STEPS: Readonly<Record<string, number | undefined>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
};

export interface Player {
  readonly detach: () => void;
  /** To be called once all 19 captures are mounted. */
  readonly refresh: () => void;
}

const nextOf = (page: number) => (page + 1) % QUOTES.length;

export function attachPlayer(
  figure: HTMLElement,
  stage: HTMLElement,
  { isStill }: { readonly isStill: boolean }
): Player {
  const clock: ReelClock = { last: null, spent: 0, step: 0 };
  let state: ReelState = isStill ? "paused" : "playing";
  let page = isStill ? LAST : 0;
  let entry: Entry = isStill ? "cut" : "dive";
  let hold = DIVE_MS;
  let visible = 0;
  let request = 0;
  let move: Animation | undefined;

  const allFrames = () => [
    ...stage.querySelectorAll<HTMLElement>("[data-frame]"),
  ];
  const sheetOnStage = () =>
    stage.querySelector("[data-active] > [data-sheet]");

  /* ---- Camera ------------------------------------------------------------ */

  const pose = () => {
    const sheet = sheetOnStage();
    return sheet ? getComputedStyle(sheet).transform : "none";
  };

  /** Smoothly animates the active sheet from its current computed matrix. */
  const glide = (from: string, { duration, easing }: Move) => {
    move?.cancel();
    if (!isStill) {
      move = sheetOnStage()?.animate([{ transform: from }, {}], {
        duration,
        easing,
      });
    }
  };

  /** Swaps the visible capture without React re-renders. */
  const show = (next: number, how: Entry) => {
    if (next !== page) {
      move?.cancel();
    }
    page = next;
    entry = how;
    for (const [index, frame] of allFrames().entries()) {
      if (index === next) {
        frame.dataset.active = how;
      } else {
        delete frame.dataset.active;
      }
      frame.toggleAttribute("data-next", index === nextOf(next));
    }
  };

  /* ---- State ------------------------------------------------------------- */

  const sync = () => {
    const isOnScreen = visible > 0 && !document.hidden;
    const isRunning =
      state === "playing" &&
      isOnScreen &&
      visible >= WATCHED &&
      allFrames().length === QUOTES.length;
    figure.dataset.state =
      state === "playing" && !isRunning ? "waiting" : state;
    cancelAnimationFrame(request);
    clock.last = null;
    if (isRunning) {
      request = requestAnimationFrame(onRefresh);
    }
  };

  const enter = (next: ReelState) => {
    state = next;
    sync();
  };

  const stop = () => {
    const from = pose();
    if (entry === "punch" || entry === "rest" || entry === "land") {
      show(page, "cut");
    }
    enter("paused");
    glide(from, PULL);
  };

  const play = () => {
    if (isStill) {
      return;
    }
    const from = pose();
    show(page, "punch");
    hold = PUNCH_MS;
    clock.spent = 0;
    enter("playing");
    glide(from, PUNCH);
  };

  const step = (delta: number) => {
    const next = (page + delta + QUOTES.length) % QUOTES.length;
    show(next, "cut");
    if (state !== "paused") {
      stop();
    }
  };

  const freeze = () => {
    const from = state === "paused" || entry === "rest" ? pose() : null;
    if (from) {
      show(page, "cut");
    }
    enter("held");
    if (from) {
      glide(from, GRAB);
    }
  };

  /** Advances the infinite loop through landing -> rest -> punch -> catch. */
  const advance = () => {
    if (entry === "land") {
      const from = pose();
      show(LAST, "rest");
      hold = REST_HOLD_MS;
      glide(from, FINALE);
      return;
    }
    if (entry === "rest") {
      const from = pose();
      show(LAST, "punch");
      hold = PUNCH_MS;
      glide(from, PUNCH);
      return;
    }
    const next = nextOf(page);
    if (entry === "punch") {
      show(next, "catch");
      hold = next === 0 ? CATCH_MS : (SHOTS[next]?.hold ?? CATCH_MS);
      return;
    }
    const how: Entry = next === LAST ? "land" : "cut";
    show(next, how);
    hold = SHOTS[next]?.hold ?? 0;
  };

  function onRefresh(now: number) {
    request = requestAnimationFrame(onRefresh);
    if (tick(clock, now, hold)) {
      advance();
    }
  }

  /* ---- Viewport & input -------------------------------------------------- */

  const presence = new IntersectionObserver(
    (entries) => {
      visible = entries.at(-1)?.intersectionRatio ?? 0;
      sync();
    },
    { threshold: [0, WATCHED] }
  );

  const onKeyDown = (event: KeyboardEvent) => {
    const isModified =
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
    if (isModified) {
      return;
    }
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (state === "paused") {
        play();
      } else {
        stop();
      }
      return;
    }
    const delta = STEPS[event.key];
    if (delta) {
      event.preventDefault();
      step(delta);
    }
  };

  const detachRiffle = attachRiffle(
    stage,
    {
      flip: (next) => {
        show(next, "cut");
      },
      freeze,
      index: () => page,
      last: LAST,
      play,
      resume: () => enter("playing"),
      sheet: sheetOnStage,
      state: () => state,
      stop,
    },
    { isStill }
  );

  presence.observe(stage);
  stage.addEventListener("keydown", onKeyDown);
  document.addEventListener("visibilitychange", sync);
  show(page, entry);
  enter(state);

  return {
    detach: () => {
      detachRiffle();
      presence.disconnect();
      stage.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", sync);
      cancelAnimationFrame(request);
      move?.cancel();
    },
    refresh: () => {
      show(page, entry);
      sync();
    },
  };
}
