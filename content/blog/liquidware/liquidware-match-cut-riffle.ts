import { clamp } from "./liquidware-match-cut-timing";

/* Press to catch the page under your finger, drag to riffle through the rest.
   All of it stays outside React: a drag only ever touches the page on stage. */

/** Travel that turns a press into a drag, and travel from page to page. */
const THRESHOLD_PX = 6;
const PAGE_PX = 26;

/** A flick: how fast it has to be, how it dies down, how far it may carry. */
const FLICK_PX_PER_MS = 0.11;
const FRICTION_MS = 110;
const FURTHEST_PAGES = 3;
/** Coasting ends once the last page has turned and only creeping is left. */
const ARRIVED = 0.15;

/** One jittery sample is not a flick, and neither is a finger that rested. */
const SMOOTHING_MS = 24;
const RESTED_MS = 80;

/** Between two pages the sheet leans by up to half of this. */
const LEAN_DEG = 1.2;
/** Past either end the page follows the finger ever more reluctantly. */
const STIFFNESS = 0.015;
const SPRING_BACK: KeyframeAnimationOptions = {
  duration: 360,
  easing: "cubic-bezier(0.34, 1.56, 0.64, 1)",
};

export type ReelState = "held" | "paused" | "playing";

/** What a drag needs to know about the reel, and what it may ask of it. */
export interface Reel {
  /** Cut to another page; `speed` in px/ms. */
  readonly flip: (index: number, speed: number) => void;
  /** Stop time without moving the camera. */
  readonly freeze: () => void;
  readonly index: () => number;
  readonly last: number;
  readonly play: () => void;
  /** Undo `freeze`. */
  readonly resume: () => void;
  readonly sheet: () => Element | null;
  readonly state: () => ReelState;
  /** Settle on the page that is on stage. */
  readonly stop: () => void;
}

interface Press {
  readonly id: number;
  isDrag: boolean;
  /** Page under the finger when the drag began, and where that was. */
  origin: number;
  /** Smoothed velocity in px/ms. */
  speed: number;
  readonly state: ReelState;
  /** Latest sample. */
  time: number;
  x: number;
  zero: number;
}

export function attachRiffle(
  stage: HTMLElement,
  reel: Reel,
  { isStill }: { readonly isStill: boolean }
): () => void {
  let press: Press | null = null;
  let position = 0;
  let coasting = 0;
  let lean: Animation | null = null;
  let tilt = 0;
  let shift = 0;

  /**
   * The lean lives in one paused animation on the page itself. No custom
   * property for a thousand nodes to inherit, and no `style` attribute, which
   * the site's `:has([style*=…])` rules would have to look at again.
   */
  const leanBy = (degrees: number, px: number) => {
    tilt = degrees;
    shift = px;
    const sheet = reel.sheet();
    if (isStill || !sheet) {
      return;
    }
    const pose = { rotate: `${degrees}deg`, translate: `${px}px` };
    const effect = lean?.effect;
    if (effect instanceof KeyframeEffect && effect.target === sheet) {
      effect.setKeyframes([pose, pose]);
      return;
    }
    lean?.cancel();
    lean = sheet.animate([pose, pose], { duration: 1, fill: "both" });
    lean.pause();
  };

  const springBack = () => {
    lean?.cancel();
    lean = null;
    if (!isStill && (tilt || shift)) {
      reel
        .sheet()
        ?.animate(
          [{ rotate: `${tilt}deg`, translate: `${shift}px` }, {}],
          SPRING_BACK
        );
    }
    tilt = 0;
    shift = 0;
  };

  const turnTo = (next: number, speed: number) => {
    position = next;
    const page = clamp(Math.round(next), 0, reel.last);
    if (page !== reel.index()) {
      reel.flip(page, speed);
    }
    const past = (next - clamp(next, 0, reel.last)) * PAGE_PX;
    leanBy(
      clamp(next - page, -0.5, 0.5) * LEAN_DEG,
      past / (1 + Math.abs(past) * STIFFNESS)
    );
  };

  const settle = () => {
    springBack();
    reel.stop();
  };

  const coast = (speed: number) => {
    const reach = clamp(
      Math.abs(speed * FRICTION_MS) / PAGE_PX,
      1,
      FURTHEST_PAGES
    );
    const goal = clamp(
      Math.round(position + reach * Math.sign(speed)),
      0,
      reel.last
    );
    // Launched at exactly the speed that friction spends on the way to a page.
    let velocity = (goal - position) / FRICTION_MS;
    let last = performance.now();
    const onRefresh = (now: number) => {
      // Somebody pressed a button in the meantime: that is the last word.
      if (reel.state() !== "held") {
        springBack();
        return;
      }
      const elapsed = clamp(now - last, 0, 100);
      last = now;
      const kept = Math.exp(-elapsed / FRICTION_MS);
      const travelled = velocity * FRICTION_MS * (1 - kept);
      velocity *= kept;
      turnTo(position + travelled, Math.abs(velocity * PAGE_PX));
      if (Math.abs(goal - position) < ARRIVED) {
        settle();
        return;
      }
      coasting = requestAnimationFrame(onRefresh);
    };
    coasting = requestAnimationFrame(onRefresh);
  };

  const sample = (event: PointerEvent, held: Press) => {
    const elapsed = event.timeStamp - held.time;
    if (elapsed > 0) {
      const latest = (event.clientX - held.x) / elapsed;
      const weight = 1 - Math.exp(-elapsed / SMOOTHING_MS);
      held.speed += (latest - held.speed) * weight;
      held.time = event.timeStamp;
      held.x = event.clientX;
    }
  };

  const onDown = (event: PointerEvent) => {
    // One finger at a time; the others are somebody holding the phone.
    if (press || event.button !== 0) {
      return;
    }
    cancelAnimationFrame(coasting);
    stage.setPointerCapture(event.pointerId);
    stage.dataset.pressed = "";
    press = {
      id: event.pointerId,
      isDrag: false,
      origin: reel.index(),
      speed: 0,
      state: reel.state(),
      time: event.timeStamp,
      x: event.clientX,
      zero: event.clientX,
    };
    if (press.state === "playing") {
      reel.freeze();
    }
  };

  const onMove = (event: PointerEvent) => {
    if (event.pointerId !== press?.id) {
      return;
    }
    // Several samples per frame on fast panels: all of them count for speed.
    const samples = event.getCoalescedEvents?.() ?? [];
    for (const step of samples.length > 0 ? samples : [event]) {
      sample(step, press);
    }
    if (!press.isDrag) {
      if (Math.abs(event.clientX - press.zero) < THRESHOLD_PX) {
        return;
      }
      press.isDrag = true;
      press.zero = event.clientX;
      if (press.state === "paused") {
        reel.freeze();
      }
    }
    turnTo(
      press.origin + (event.clientX - press.zero) / PAGE_PX,
      Math.abs(press.speed)
    );
  };

  const letGo = (event: PointerEvent): Press | null => {
    if (event.pointerId !== press?.id) {
      return null;
    }
    const released = press;
    press = null;
    delete stage.dataset.pressed;
    return released;
  };

  const onUp = (event: PointerEvent) => {
    const released = letGo(event);
    if (!released) {
      return;
    }
    if (released.isDrag) {
      const isFlick =
        Math.abs(released.speed) > FLICK_PX_PER_MS &&
        event.timeStamp - released.time < RESTED_MS;
      if (isFlick) {
        coast(released.speed);
      } else {
        settle();
      }
    } else if (released.state === "paused") {
      reel.play();
    } else {
      settle();
    }
  };

  const onCancel = (event: PointerEvent) => {
    const released = letGo(event);
    if (released?.state === "playing" && !released.isDrag) {
      // The browser took the touch to scroll the page: nothing was meant by it.
      reel.resume();
    } else if (released && reel.state() !== "paused") {
      settle();
    }
  };

  stage.addEventListener("pointerdown", onDown);
  stage.addEventListener("pointermove", onMove);
  stage.addEventListener("pointerup", onUp);
  stage.addEventListener("pointercancel", onCancel);
  return () => {
    cancelAnimationFrame(coasting);
    lean?.cancel();
    stage.removeEventListener("pointerdown", onDown);
    stage.removeEventListener("pointermove", onMove);
    stage.removeEventListener("pointerup", onUp);
    stage.removeEventListener("pointercancel", onCancel);
  };
}
