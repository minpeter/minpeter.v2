"use client";

import { Button } from "@ui-sdk/react/button";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import styles from "./gyul-warranty-card-3d.module.css";

export type WarrantyCardSide = "front" | "back";

export interface GyulWarrantyCard3DCopy {
  backAlt: string;
  backLabel: string;
  frontAlt: string;
  frontLabel: string;
  hint: string;
  stageLabel: string;
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const media = window.matchMedia(REDUCED_MOTION_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getReducedMotion() {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function softClamp(value: number, limit: number) {
  if (Math.abs(value) <= limit) {
    return value;
  }
  const excess = Math.abs(value) - limit;
  return Math.sign(value) * (limit + Math.tanh(excess / 18) * 12);
}

function sideFromHalfTurns(halfTurns: number): WarrantyCardSide {
  return Math.abs(halfTurns % 2) === 1 ? "back" : "front";
}

function wrapSignedAngle(deg: number) {
  return ((((deg + 180) % 360) + 360) % 360) - 180;
}

type SpringMode = "drag" | "hover" | "settle";

interface SpringConfig {
  damping: number;
  stiffness: number;
}

const SPRING_CONFIGS: Record<SpringMode, SpringConfig> = {
  drag: { damping: 38, stiffness: 460 },
  hover: { damping: 24, stiffness: 210 },
  settle: { damping: 19.5, stiffness: 165 },
};

interface AxisState {
  pos: number;
  target: number;
  vel: number;
}

interface MotionState {
  lastFrameTime: number;
  lift: AxisState;
  mode: SpringMode;
  pitch: AxisState;
  pointerActive: boolean;
  pointerX: number;
  pointerY: number;
  rafId: number;
  scale: AxisState;
  yaw: AxisState;
}

interface DragSession {
  basePitch: number;
  baseYaw: number;
  lastMoveTime: number;
  lastPitch: number;
  lastYaw: number;
  moved: boolean;
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  velPitch: number;
  velYaw: number;
}

interface HoverPointer {
  active: boolean;
  nx: number;
  ny: number;
}

function createMotionState(
  initialPitch: number,
  initialYaw: number
): MotionState {
  return {
    lastFrameTime: 0,
    lift: { pos: 0, target: 0, vel: 0 },
    mode: "settle",
    pitch: { pos: initialPitch, target: initialPitch, vel: 0 },
    pointerActive: false,
    pointerX: 0,
    pointerY: 0,
    rafId: 0,
    scale: { pos: 1, target: 1, vel: 0 },
    yaw: { pos: initialYaw, target: initialYaw, vel: 0 },
  };
}

function stepAxis(axis: AxisState, dt: number, config: SpringConfig): boolean {
  const force = (axis.target - axis.pos) * config.stiffness;
  axis.vel = (axis.vel + force * dt) * Math.exp(-config.damping * dt);
  axis.pos += axis.vel * dt;

  if (Math.abs(axis.target - axis.pos) < 0.015 && Math.abs(axis.vel) < 0.04) {
    axis.pos = axis.target;
    axis.vel = 0;
    return true;
  }
  return false;
}

function stepMotion(motion: MotionState, rawDtSeconds: number): boolean {
  const config = SPRING_CONFIGS[motion.mode];
  const clampedDt = clamp(rawDtSeconds, 0.001, 0.034);
  const steps = clampedDt > 0.018 ? 2 : 1;
  const subDt = clampedDt / steps;

  let settled = false;
  for (let i = 0; i < steps; i += 1) {
    const yawDone = stepAxis(motion.yaw, subDt, config);
    const pitchDone = stepAxis(motion.pitch, subDt, config);
    const liftDone = stepAxis(motion.lift, subDt, SPRING_CONFIGS.hover);
    const scaleDone = stepAxis(motion.scale, subDt, SPRING_CONFIGS.hover);
    settled = yawDone && pitchDone && liftDone && scaleDone;
  }
  return settled;
}

function writeStagePose(
  stage: HTMLDivElement,
  motion: MotionState,
  motionReduced: boolean
) {
  const pitch = motion.pitch.pos;
  const yaw = motion.yaw.pos;
  const rad = (yaw * Math.PI) / 180;
  const sinTurn = Math.abs(Math.sin(rad));
  const cosTurn = Math.abs(Math.cos(rad));

  const zArc = motionReduced ? 0 : sinTurn * 24;
  const lift = motion.lift.pos - (motionReduced ? 0 : sinTurn * 6);
  const elevation = Math.max(0, zArc - lift);

  const frontAngle = wrapSignedAngle(yaw);
  const backAngle = wrapSignedAngle(yaw - 180);
  const ptrInfluence = motion.pointerActive ? 20 : 0;

  const frontSheenX = clamp(
    50 - frontAngle * 0.95 + motion.pointerX * ptrInfluence,
    4,
    96
  );
  const frontSheenY = clamp(
    26 + pitch * 1.3 + motion.pointerY * ptrInfluence,
    4,
    96
  );
  const backSheenX = clamp(
    50 - backAngle * 0.95 + motion.pointerX * ptrInfluence,
    4,
    96
  );
  const backSheenY = clamp(
    26 + pitch * 1.3 + motion.pointerY * ptrInfluence,
    4,
    96
  );

  const sheenAlpha =
    0.07 + (motion.pointerActive ? 0.045 : 0) + sinTurn * 0.035;
  const edgeLight = sinTurn ** 0.85;
  const shadowScale = 0.24 + 0.76 * cosTurn;
  const shadowX = -Math.sin(rad) * 16;
  const shadowY = clamp(elevation * 0.3, 0, 12);
  const shadowAlpha = clamp(0.55 - elevation * 0.008, 0.24, 0.62);

  stage.style.setProperty("--rx", `${pitch.toFixed(2)}deg`);
  stage.style.setProperty("--ry", `${yaw.toFixed(2)}deg`);
  stage.style.setProperty("--tz", `${zArc.toFixed(2)}px`);
  stage.style.setProperty("--lift", `${lift.toFixed(2)}px`);
  stage.style.setProperty("--card-scale", motion.scale.pos.toFixed(4));
  stage.style.setProperty("--front-sheen-x", `${frontSheenX.toFixed(1)}%`);
  stage.style.setProperty("--front-sheen-y", `${frontSheenY.toFixed(1)}%`);
  stage.style.setProperty("--back-sheen-x", `${backSheenX.toFixed(1)}%`);
  stage.style.setProperty("--back-sheen-y", `${backSheenY.toFixed(1)}%`);
  stage.style.setProperty("--sheen-alpha", sheenAlpha.toFixed(3));
  stage.style.setProperty("--edge-light", edgeLight.toFixed(3));
  stage.style.setProperty("--shadow-x", `${shadowX.toFixed(2)}px`);
  stage.style.setProperty("--shadow-y", `${shadowY.toFixed(2)}px`);
  stage.style.setProperty("--shadow-scale", shadowScale.toFixed(3));
  stage.style.setProperty("--shadow-alpha", shadowAlpha.toFixed(3));
}

function snapMotionImmediate(motion: MotionState) {
  motion.yaw.pos = motion.yaw.target;
  motion.yaw.vel = 0;
  motion.pitch.pos = motion.pitch.target;
  motion.pitch.vel = 0;
  motion.lift.pos = motion.lift.target;
  motion.lift.vel = 0;
  motion.scale.pos = motion.scale.target;
  motion.scale.vel = 0;
}

function readPointerNorm(
  slot: HTMLDivElement,
  clientX: number,
  clientY: number
) {
  const rect = slot.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return { nx: 0, ny: 0, valid: false };
  }
  return {
    nx: clamp((clientX - rect.left) / rect.width - 0.5, -0.5, 0.5),
    ny: clamp((clientY - rect.top) / rect.height - 0.5, -0.5, 0.5),
    valid: true,
  };
}

function computeRestAngles(
  targetSide: WarrantyCardSide,
  motionReduced: boolean,
  hasManualOffset: boolean
) {
  if (motionReduced || hasManualOffset) {
    return { restPitch: 0, restYaw: 0 };
  }
  return {
    restPitch: 4,
    restYaw: targetSide === "front" ? -6 : 6,
  };
}

function resolvePostPointerHover(
  slot: HTMLDivElement,
  event: PointerEvent
): HoverPointer {
  if (event.pointerType !== "mouse") {
    return { active: false, nx: 0, ny: 0 };
  }
  const norm = readPointerNorm(slot, event.clientX, event.clientY);
  const inside =
    norm.valid && Math.abs(norm.nx) < 0.5 && Math.abs(norm.ny) < 0.5;
  return inside
    ? { active: true, nx: norm.nx, ny: norm.ny }
    : { active: false, nx: 0, ny: 0 };
}

function applyDragMovePose(
  stage: HTMLDivElement,
  slot: HTMLDivElement,
  drag: DragSession,
  motion: MotionState,
  event: PointerEvent
): WarrantyCardSide | null {
  if (!drag.moved) {
    if (
      Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) <= 5
    ) {
      return null;
    }
    drag.moved = true;
    stage.dataset.dragging = "";
    try {
      slot.setPointerCapture?.(event.pointerId);
    } catch {
      // Synthetic or ended pointers may reject capture.
    }
  }

  const dx = event.clientX - drag.startX;
  const dy = event.clientY - drag.startY;
  const rect = slot.getBoundingClientRect();
  const refWidth = rect.width > 80 ? rect.width : 360;
  const nextYaw = drag.baseYaw + dx * (210 / refWidth);
  const nextPitch = softClamp(drag.basePitch - dy * 0.28, 28);

  const now = performance.now();
  const dtSeconds = Math.max(0.004, (now - drag.lastMoveTime) / 1000);
  drag.velYaw =
    drag.velYaw * 0.35 + ((nextYaw - drag.lastYaw) / dtSeconds) * 0.65;
  drag.velPitch =
    drag.velPitch * 0.35 + ((nextPitch - drag.lastPitch) / dtSeconds) * 0.65;
  drag.lastYaw = nextYaw;
  drag.lastPitch = nextPitch;
  drag.lastMoveTime = now;

  const norm = readPointerNorm(slot, event.clientX, event.clientY);
  motion.mode = "drag";
  motion.pointerActive = norm.valid;
  motion.pointerX = norm.nx;
  motion.pointerY = norm.ny;
  motion.yaw.target = nextYaw;
  motion.pitch.target = nextPitch;
  motion.lift.target = -4;
  motion.scale.target = 1.02;

  return sideFromHalfTurns(Math.round(nextYaw / 180));
}

function computeSnapHalfTurns(drag: DragSession, motionReduced: boolean) {
  if (motionReduced) {
    return {
      nearestHalfTurn: Math.round(drag.lastYaw / 180),
      releaseVelPitch: 0,
      releaseVelYaw: 0,
    };
  }
  const idleMs = performance.now() - drag.lastMoveTime;
  const freshness = idleMs >= 70 ? 0 : 1 - idleMs / 70;
  const releaseVelYaw = clamp(drag.velYaw * freshness, -1400, 1400);
  const releaseVelPitch = clamp(drag.velPitch * freshness, -600, 600);
  const projectedDelta = clamp(releaseVelYaw * 0.16, -240, 240);
  return {
    nearestHalfTurn: Math.round((drag.lastYaw + projectedDelta) / 180),
    releaseVelPitch,
    releaseVelYaw,
  };
}

function releaseSlotCapture(slot: HTMLDivElement, pointerId: number) {
  try {
    if (slot.hasPointerCapture?.(pointerId)) {
      slot.releasePointerCapture(pointerId);
    }
  } catch {
    // Ignore release errors for ended pointers.
  }
}

const KEY_YAW_STEP: Record<string, number | undefined> = {
  ArrowLeft: -30,
  ArrowRight: 30,
};

const KEY_PITCH_STEP: Record<string, number | undefined> = {
  ArrowDown: -10,
  ArrowUp: 10,
};

export function GyulWarrantyCard3D({
  backSrc,
  copy,
  frontSrc,
}: {
  backSrc: string;
  copy: GyulWarrantyCard3DCopy;
  frontSrc: string;
}) {
  const [side, setSide] = useState<WarrantyCardSide>("front");
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    () => false
  );

  const stageRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const halfTurnsRef = useRef(0);
  const yawOffsetRef = useRef(0);
  const pitchOffsetRef = useRef(0);
  const hoverRef = useRef<HoverPointer>({ active: false, nx: 0, ny: 0 });
  const dragRef = useRef<DragSession | null>(null);
  const motionRef = useRef<MotionState>(createMotionState(4, -6));

  const scheduleSpring = useCallback(() => {
    const stage = stageRef.current;
    const motion = motionRef.current;
    if (!stage) {
      return;
    }

    if (reducedMotion) {
      if (motion.rafId) {
        cancelAnimationFrame(motion.rafId);
        motion.rafId = 0;
      }
      snapMotionImmediate(motion);
      writeStagePose(stage, motion, true);
      return;
    }

    if (motion.rafId) {
      return;
    }

    motion.lastFrameTime = performance.now();
    const tick = () => {
      const currentStage = stageRef.current;
      if (!currentStage) {
        motion.rafId = 0;
        return;
      }
      const now = performance.now();
      const dt = (now - motion.lastFrameTime) / 1000;
      motion.lastFrameTime = now;

      const settled = stepMotion(motion, dt);
      writeStagePose(currentStage, motion, false);

      if (settled) {
        motion.rafId = 0;
      } else {
        motion.rafId = requestAnimationFrame(tick);
      }
    };

    motion.rafId = requestAnimationFrame(tick);
  }, [reducedMotion]);

  const aimToCurrentTarget = useCallback(
    (mode?: SpringMode) => {
      const motion = motionRef.current;
      const hover = hoverRef.current;
      const baseHalfTurns = halfTurnsRef.current;
      const targetSide = sideFromHalfTurns(baseHalfTurns);

      if (hover.active && !reducedMotion) {
        motion.mode = mode ?? "hover";
        motion.pointerActive = true;
        motion.pointerX = hover.nx;
        motion.pointerY = hover.ny;
        motion.yaw.target =
          baseHalfTurns * 180 + yawOffsetRef.current + hover.nx * 26;
        motion.pitch.target = pitchOffsetRef.current - hover.ny * 18;
        motion.lift.target = -3;
        motion.scale.target = 1.014;
      } else {
        const hasManualOffset =
          yawOffsetRef.current !== 0 || pitchOffsetRef.current !== 0;
        const { restPitch, restYaw } = computeRestAngles(
          targetSide,
          reducedMotion,
          hasManualOffset
        );
        motion.mode = mode ?? "settle";
        motion.pointerActive = false;
        motion.pointerX = 0;
        motion.pointerY = 0;
        motion.yaw.target =
          baseHalfTurns * 180 + yawOffsetRef.current + restYaw;
        motion.pitch.target = pitchOffsetRef.current + restPitch;
        motion.lift.target = 0;
        motion.scale.target = 1;
      }

      scheduleSpring();
    },
    [reducedMotion, scheduleSpring]
  );

  useEffect(() => {
    const stage = stageRef.current;
    const motion = motionRef.current;
    if (!stage) {
      return;
    }
    const currentSide = sideFromHalfTurns(halfTurnsRef.current);
    const hasManualOffset =
      yawOffsetRef.current !== 0 || pitchOffsetRef.current !== 0;
    const { restPitch, restYaw } = computeRestAngles(
      currentSide,
      reducedMotion,
      hasManualOffset
    );
    motion.yaw.target =
      halfTurnsRef.current * 180 + yawOffsetRef.current + restYaw;
    motion.pitch.target = pitchOffsetRef.current + restPitch;
    motion.lift.target = 0;
    motion.scale.target = 1;
    snapMotionImmediate(motion);
    writeStagePose(stage, motion, reducedMotion);

    return () => {
      if (motion.rafId) {
        cancelAnimationFrame(motion.rafId);
        motion.rafId = 0;
      }
    };
  }, [reducedMotion]);

  const flipToSide = useCallback(
    (targetSide: WarrantyCardSide) => {
      const currentSide = sideFromHalfTurns(halfTurnsRef.current);
      if (currentSide === targetSide) {
        yawOffsetRef.current = 0;
        pitchOffsetRef.current = 0;
        aimToCurrentTarget("settle");
        return;
      }
      halfTurnsRef.current += 1;
      yawOffsetRef.current = 0;
      pitchOffsetRef.current = 0;
      setSide(targetSide);
      if (!reducedMotion) {
        motionRef.current.lift.vel = -85;
      }
      aimToCurrentTarget("settle");
    },
    [aimToCurrentTarget, reducedMotion]
  );

  const flipCard = useCallback(() => {
    const nextSide =
      sideFromHalfTurns(halfTurnsRef.current) === "front" ? "back" : "front";
    flipToSide(nextSide);
  }, [flipToSide]);

  const handleSelectFront = useCallback(() => {
    flipToSide("front");
  }, [flipToSide]);

  const handleSelectBack = useCallback(() => {
    flipToSide("back");
  }, [flipToSide]);

  useEffect(() => {
    const stage = stageRef.current;
    const slot = slotRef.current;
    if (!(stage && slot)) {
      return;
    }

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) {
        return;
      }
      const motion = motionRef.current;
      dragRef.current = {
        basePitch: motion.pitch.pos,
        baseYaw: motion.yaw.pos,
        lastMoveTime: performance.now(),
        lastPitch: motion.pitch.pos,
        lastYaw: motion.yaw.pos,
        moved: false,
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        startX: event.clientX,
        startY: event.clientY,
        velPitch: 0,
        velYaw: 0,
      };
      if (!reducedMotion) {
        const norm = readPointerNorm(slot, event.clientX, event.clientY);
        motion.mode = "hover";
        motion.scale.target = 0.986;
        motion.lift.target = 1.5;
        if (norm.valid) {
          motion.pitch.target = motion.pitch.pos - norm.ny * 5;
          motion.yaw.target = motion.yaw.pos + norm.nx * 6;
        }
        scheduleSpring();
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (drag && drag.pointerId === event.pointerId) {
        const liveSide = applyDragMovePose(
          stage,
          slot,
          drag,
          motionRef.current,
          event
        );
        if (liveSide) {
          setSide(liveSide);
          scheduleSpring();
        }
        return;
      }

      if (event.pointerType !== "mouse" || reducedMotion) {
        return;
      }
      const norm = readPointerNorm(slot, event.clientX, event.clientY);
      if (norm.valid) {
        hoverRef.current = { active: true, nx: norm.nx, ny: norm.ny };
        aimToCurrentTarget("hover");
      }
    };

    const finishDrag = (event: PointerEvent, cancelled: boolean) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) {
        return;
      }
      dragRef.current = null;
      delete stage.dataset.dragging;
      releaseSlotCapture(slot, event.pointerId);
      hoverRef.current = resolvePostPointerHover(slot, event);

      if (cancelled) {
        aimToCurrentTarget("settle");
        return;
      }
      if (!drag.moved) {
        flipCard();
        return;
      }

      const { nearestHalfTurn, releaseVelPitch, releaseVelYaw } =
        computeSnapHalfTurns(drag, reducedMotion);
      halfTurnsRef.current = nearestHalfTurn;
      yawOffsetRef.current = 0;
      pitchOffsetRef.current = 0;
      setSide(sideFromHalfTurns(nearestHalfTurn));
      if (!reducedMotion) {
        motionRef.current.yaw.vel = releaseVelYaw * 0.45;
        motionRef.current.pitch.vel = releaseVelPitch * 0.35;
      }
      aimToCurrentTarget("settle");
    };

    const onPointerUp = (event: PointerEvent) => finishDrag(event, false);
    const onPointerCancel = (event: PointerEvent) => finishDrag(event, true);
    const onPointerLeave = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || dragRef.current) {
        return;
      }
      hoverRef.current = { active: false, nx: 0, ny: 0 };
      aimToCurrentTarget("settle");
    };

    slot.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    slot.addEventListener("pointerleave", onPointerLeave);

    return () => {
      slot.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      slot.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [aimToCurrentTarget, flipCard, reducedMotion, scheduleSpring]);

  const onStageKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        flipCard();
        return;
      }

      const yawDelta = KEY_YAW_STEP[event.key];
      if (yawDelta !== undefined) {
        event.preventDefault();
        yawOffsetRef.current += yawDelta;
        const totalYaw = halfTurnsRef.current * 180 + yawOffsetRef.current;
        setSide(sideFromHalfTurns(Math.round(totalYaw / 180)));
        aimToCurrentTarget("settle");
        return;
      }

      const pitchDelta = KEY_PITCH_STEP[event.key];
      if (pitchDelta !== undefined) {
        event.preventDefault();
        pitchOffsetRef.current = clamp(
          pitchOffsetRef.current + pitchDelta,
          -24,
          24
        );
        aimToCurrentTarget("settle");
      }
    },
    [aimToCurrentTarget, flipCard]
  );

  return (
    <div
      className={styles.stage}
      data-side={side}
      data-testid="gyul-warranty-card-3d"
      ref={stageRef}
    >
      <div className={styles.cardSlot} ref={slotRef}>
        <button
          aria-label={copy.stageLabel}
          aria-pressed={side === "back"}
          className={styles.stagePad}
          onKeyDown={onStageKeyDown}
          type="button"
        />
        <div aria-hidden="true" className={styles.shadow} />
        <div className={styles.cardBody}>
          <div
            aria-hidden="true"
            className={`${styles.lamina} ${styles.laminaOuterFront}`}
          />
          <div
            aria-hidden="true"
            className={`${styles.lamina} ${styles.laminaInnerFront}`}
          />
          <div
            aria-hidden="true"
            className={`${styles.lamina} ${styles.laminaInnerBack}`}
          />
          <div
            aria-hidden="true"
            className={`${styles.lamina} ${styles.laminaOuterBack}`}
          />

          <div
            aria-hidden={side !== "front"}
            className={`${styles.face} ${styles.frontFace}`}
          >
            {/* biome-ignore lint/performance/noImgElement: Direct static WebP inside a 3D perspective stage avoids Next image wrapper transforms. */}
            <img
              alt={copy.frontAlt}
              className={styles.artwork}
              decoding="async"
              draggable={false}
              fetchPriority="high"
              height={1000}
              src={frontSrc}
              width={1000}
            />
            <div aria-hidden="true" className={styles.sheenFront} />
          </div>

          <div
            aria-hidden={side !== "back"}
            className={`${styles.face} ${styles.backFace}`}
          >
            {/* biome-ignore lint/performance/noImgElement: Direct static WebP inside a 3D perspective stage avoids Next image wrapper transforms. */}
            <img
              alt={copy.backAlt}
              className={styles.artwork}
              decoding="async"
              draggable={false}
              height={1000}
              src={backSrc}
              width={1000}
            />
            <div aria-hidden="true" className={styles.sheenBack} />
          </div>
        </div>
      </div>

      <div className={styles.controls}>
        <fieldset className={styles.sideToggle}>
          <Button
            aria-pressed={side === "front"}
            className="store-view-option store-label"
            data-selected={side === "front" ? "true" : undefined}
            data-testid="gyul-card-front-btn"
            onClick={handleSelectFront}
            type="button"
          >
            {copy.frontLabel}
          </Button>
          <Button
            aria-pressed={side === "back"}
            className="store-view-option store-label"
            data-selected={side === "back" ? "true" : undefined}
            data-testid="gyul-card-back-btn"
            onClick={handleSelectBack}
            type="button"
          >
            {copy.backLabel}
          </Button>
        </fieldset>
        <p className={`${styles.hint} store-label`}>{copy.hint}</p>
      </div>
    </div>
  );
}
