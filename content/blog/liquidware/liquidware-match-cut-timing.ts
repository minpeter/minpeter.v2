import type { LiquidwareQuote } from "./liquidware-match-cut.data";

/* The numbers behind the reel: how long each capture is held, how the display
   is followed, and the continuous camera push-in that ties every hard cut. */

export const clamp = (value: number, low: number, high: number) =>
  Math.min(Math.max(value, low), high);

/* -------------------------------------------------------------------------- */
/* Rhythm and camera                                                          */
/* -------------------------------------------------------------------------- */

/** First entry: the opening capture glides into the word as the marker sweeps. */
export const DIVE_MS = 850;
/** Subsequent loop passes catch the match-on-action punch-zoom from the finale. */
export const CATCH_MS = 283;
/** Match-on-action punch back into the word before looping to frame 1. */
export const PUNCH_MS = 240;
/** Finale landing: a held breath, the marker sweep, and a beat before pullback. */
const TAME_MS = 60;
const DRAW_MS = 260;
const LAND_MS = TAME_MS + DRAW_MS + TAME_MS;
/** How long the landed blog frame stays pulled back cleanly before looping again. */
export const REST_HOLD_MS = 1850;

/**
 * Holds are counted in refreshes of a 60 Hz display. Every beat stays locked
 * to display vsync on 60/120/144 Hz panels via measured refresh intervals.
 */
const REFRESH_MS = 1000 / 60;

/** Escalating editorial cadence from 2024 into the 2026 surge. */
const LEAD = [17, 15, 13, 12, 11, 10, 9, 8, 8, 7, 7];
/** Crisp 10 cuts/sec climax — electric yet every artifact still registers. */
const PEAK = 6;
/** Two beats of braking right before the hero blog landing. */
const BRAKE = [7, 11];

/** Narrative accents held slightly longer wherever they appear in the sequence. */
const HELD: Readonly<Record<string, number | undefined>> = {
  // The phrase itself mutates: "liquid software".
  "gakonst-2026": 22,
  // The sole 2025 essay bridge, in bold editorial serif.
  "katoshi-2025": 20,
};

/** Up to here the cuts move at high kinetic tempo. */
const RAPID = 8;
/** Cap tilt during fast cuts so the locked word never shears across frames. */
const LEVEL = 8;
const LEVEL_TILT = 0.9;

/** Subtle continuous push-in underneath all cuts without cropping card context. */
const PUSH = 0.14;
/** Rostrum micro-tilt softens as the timeline converges toward the essay. */
const LOOSEST_TILT = 1.1;

interface Shot {
  /** Camera scale factor at the start and end of this shot. */
  readonly from: number;
  readonly hold: number;
  /** High-tempo beat. */
  readonly isRapid: boolean;
  /** First cut immediately after a held narrative accent. */
  readonly isShift: boolean;
  readonly tilt: number;
  readonly to: number;
}

function planBeats(quotes: readonly LiquidwareQuote[]): readonly number[] {
  const run = quotes.slice(1, -1);
  const free = run.filter(({ id }) => HELD[id] === undefined).length;
  const brakeAt = free - BRAKE.length;
  let place = -1;
  return run.map(({ id }) => {
    const held = HELD[id];
    if (held !== undefined) {
      return held;
    }
    place += 1;
    return (place < brakeAt ? LEAD[place] : BRAKE[place - brakeAt]) ?? PEAK;
  });
}

/**
 * One continuous push-in runs underneath every hard cut. Each shot resumes
 * where the previous left off, then lands cleanly on the blog frame before
 * pulling back, holding, and punching smoothly back into frame 0.
 */
export function planShots(quotes: readonly LiquidwareQuote[]): readonly Shot[] {
  const run = planBeats(quotes);
  const length = run.reduce((sum, beats) => sum + beats, 0);
  let elapsed = 0;
  const shots = [LEAD[0] ?? PEAK, ...run].map((beats, index) => {
    const from = 1 + (PUSH * elapsed) / length;
    elapsed += index === 0 ? 0 : beats;
    const loose =
      (quotes[index]?.tiltDeg ?? 0) *
      LOOSEST_TILT *
      (1 - index / (quotes.length - 1));
    const limit = beats <= LEVEL ? LEVEL_TILT : Number.POSITIVE_INFINITY;
    return {
      from,
      hold: index === 0 ? CATCH_MS : beats * REFRESH_MS,
      isRapid: beats <= RAPID,
      isShift: HELD[quotes[index - 1]?.id ?? ""] !== undefined,
      tilt: clamp(loose, -limit, limit),
      to: 1 + (PUSH * elapsed) / length,
    };
  });
  return [
    ...shots,
    {
      from: 1 + PUSH,
      hold: LAND_MS,
      isRapid: false,
      isShift: false,
      tilt: 0,
      to: 1,
    },
  ];
}

/* -------------------------------------------------------------------------- */
/* Clock                                                                      */
/* -------------------------------------------------------------------------- */

/** Refreshes outside of this are stalls or rounded timestamps. */
const SHORTEST_REFRESH_MS = 4;
const LONGEST_REFRESH_MS = 20;
/** A backgrounded tab wakes up to at most this much elapsed time. */
const LONGEST_STEP_MS = 100;

export interface ReelClock {
  /** Previous rAF timestamp, or null right after start/resume. */
  last: number | null;
  /** Elapsed time on the current capture/phase. */
  spent: number;
  /** Interval between the previous two refreshes. */
  step: number;
}

/**
 * Runs on every display refresh. Returns true on the refresh closest to `hold`,
 * adapting to measured 60/120/144 Hz intervals without early-cut drift.
 */
export function tick(clock: ReelClock, now: number, hold: number): boolean {
  const step = clock.last === null ? 0 : now - clock.last;
  const refresh = clamp(
    Math.min(step, clock.step),
    SHORTEST_REFRESH_MS,
    LONGEST_REFRESH_MS
  );
  clock.last = now;
  clock.step = step;
  clock.spent += clamp(step, 0, LONGEST_STEP_MS);
  const late = clock.spent - hold;
  if (late < -refresh / 2) {
    return false;
  }
  clock.spent = late > refresh ? 0 : late;
  return true;
}
