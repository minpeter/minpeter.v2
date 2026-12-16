"use client";

import { Button } from "@ui-sdk/react/button";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { Link } from "@/shared/i18n/navigation";

import styles from "./business-card-3d.module.css";
import type { HoloRenderer, NormalizedRect } from "./business-card-holo-gl";
import {
  createHoloRenderer,
  SIGNATURE_EYES_PATH,
  SIGNATURE_OUTER_PATH,
} from "./business-card-holo-gl";

export type CardSide = "front" | "back";

export interface BusinessCardCopy {
  focus: string;
  linksLabel: string;
  location: string;
  primaryName: string;
  role: string;
  secondaryName: string;
  sectionLabel: string;
  stageLabel: string;
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const DEFAULT_BRAND_RECT: NormalizedRect = [0.11, 0.4, 0.115, 0.182];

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

function sideFromHalfTurns(halfTurns: number): CardSide {
  return Math.abs(halfTurns % 2) === 1 ? "back" : "front";
}

function wrapSignedAngle(deg: number) {
  return ((((deg + 180) % 360) + 360) % 360) - 180;
}

function computeRestAngles(
  targetSide: CardSide,
  motionReduced: boolean,
  hasManualOffset: boolean
) {
  if (motionReduced || hasManualOffset) {
    return { restPitch: 0, restYaw: 0 };
  }
  return {
    restPitch: 5,
    restYaw: targetSide === "front" ? -8 : 8,
  };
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

function readLocalRectInFace(
  el: HTMLElement | null,
  face: HTMLElement | null,
  fallback: NormalizedRect
): NormalizedRect {
  if (!(el && face)) {
    return fallback;
  }
  const faceW = face.clientWidth;
  const faceH = face.clientHeight;
  if (faceW <= 0 || faceH <= 0 || el.offsetWidth <= 0 || el.offsetHeight <= 0) {
    return fallback;
  }
  let x = 0;
  let y = 0;
  let curr: HTMLElement | null = el;
  while (curr && curr !== face) {
    x += curr.offsetLeft;
    y += curr.offsetTop;
    curr = curr.offsetParent instanceof HTMLElement ? curr.offsetParent : null;
  }
  return [
    x / faceW,
    y / faceH,
    el.offsetWidth / faceW,
    el.offsetHeight / faceH,
  ];
}

function syncMetalFallbackVars(
  stage: HTMLDivElement,
  frontAngle: number,
  pitch: number
) {
  const sweep = Math.sin(((frontAngle * 1.6 - pitch * 1.1) * Math.PI) / 180);
  const light1 = Math.round(clamp(91 + sweep * 7, 78, 98));
  const light2 = Math.round(clamp(62 - sweep * 14, 42, 78));
  const light3 = Math.round(clamp(88 - sweep * 6, 74, 96));

  stage.style.setProperty("--foil-stop-1", `hsl(214 18% ${light1}%)`);
  stage.style.setProperty("--foil-stop-2", `hsl(216 14% ${light2}%)`);
  stage.style.setProperty("--foil-stop-3", `hsl(212 20% ${light3}%)`);
}

function writeStagePose(
  stage: HTMLDivElement,
  motion: MotionState,
  frontHolo: HoloRenderer | null,
  brandRect: NormalizedRect,
  motionReduced: boolean
) {
  const pitch = motion.pitch.pos;
  const yaw = motion.yaw.pos;
  const rad = (yaw * Math.PI) / 180;
  const sinTurn = Math.abs(Math.sin(rad));
  const cosTurn = Math.abs(Math.cos(rad));

  const zArc = motionReduced ? 0 : sinTurn * 20;
  const lift = motion.lift.pos - (motionReduced ? 0 : sinTurn * 5);
  const elevation = Math.max(0, zArc - lift);

  const frontAngle = wrapSignedAngle(yaw);
  const backAngle = wrapSignedAngle(yaw - 180);
  const ptrInfluence = motion.pointerActive ? 18 : 0;

  const frontSheenX = clamp(
    50 - frontAngle * 0.9 + motion.pointerX * ptrInfluence,
    4,
    96
  );
  const frontSheenY = clamp(
    28 + pitch * 1.3 + motion.pointerY * ptrInfluence,
    4,
    96
  );
  const backSheenX = clamp(
    50 - backAngle * 0.9 + motion.pointerX * ptrInfluence,
    4,
    96
  );
  const backSheenY = clamp(
    28 + pitch * 1.3 + motion.pointerY * ptrInfluence,
    4,
    96
  );

  const glintPos = clamp(50 - frontAngle * 1.35 + pitch * 0.4, -30, 130);
  const backGlintPos = clamp(50 - backAngle * 1.35 + pitch * 0.4, -30, 130);
  const glintAlpha = 0.015 + sinTurn * 0.03 + (motion.pointerActive ? 0.01 : 0);
  const sheenAlpha =
    0.055 + (motion.pointerActive ? 0.025 : 0) + sinTurn * 0.02;
  const edgeLight = sinTurn ** 0.85;

  const shadowScale = 0.22 + 0.78 * cosTurn;
  const shadowX = -Math.sin(rad) * 14;
  const shadowY = clamp(elevation * 0.32, 0, 10);
  const shadowAlpha = clamp(0.25 - elevation * 0.0042, 0.11, 0.28);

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
  stage.style.setProperty("--glint-pos", `${glintPos.toFixed(1)}%`);
  stage.style.setProperty("--back-glint-pos", `${backGlintPos.toFixed(1)}%`);
  stage.style.setProperty("--glint-alpha", glintAlpha.toFixed(3));
  stage.style.setProperty("--edge-light", edgeLight.toFixed(3));
  stage.style.setProperty("--shadow-x", `${shadowX.toFixed(2)}px`);
  stage.style.setProperty("--shadow-y", `${shadowY.toFixed(2)}px`);
  stage.style.setProperty("--shadow-scale", shadowScale.toFixed(3));
  stage.style.setProperty("--shadow-alpha", shadowAlpha.toFixed(3));

  syncMetalFallbackVars(stage, frontAngle, pitch);

  if (frontHolo && Math.abs(frontAngle) <= 96) {
    frontHolo.render({
      brandRect,
      pitchRad: (pitch * Math.PI) / 180,
      pointerActive: motion.pointerActive,
      pointerX: motion.pointerX,
      pointerY: motion.pointerY,
      yawRad: (frontAngle * Math.PI) / 180,
    });
  }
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

function SignatureMark({
  className,
  gradientId,
}: {
  className?: string;
  gradientId: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      viewBox="0 0 118 104"
    >
      <defs>
        <linearGradient id={gradientId} x1="0%" x2="100%" y1="0%" y2="100%">
          <stop offset="0%" style={{ stopColor: "var(--foil-stop-1)" }} />
          <stop offset="48%" style={{ stopColor: "var(--foil-stop-2)" }} />
          <stop offset="100%" style={{ stopColor: "var(--foil-stop-3)" }} />
        </linearGradient>
      </defs>
      <path
        clipRule="evenodd"
        d={`${SIGNATURE_OUTER_PATH} ${SIGNATURE_EYES_PATH}`}
        fill={`url(#${gradientId})`}
        fillRule="evenodd"
      />
    </svg>
  );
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
  startedOnLink: boolean;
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

function trackDragSample(
  drag: DragSession,
  slot: HTMLDivElement,
  event: PointerEvent
) {
  const dx = event.clientX - drag.startX;
  const dy = event.clientY - drag.startY;
  const rect = slot.getBoundingClientRect();
  const referenceWidth = rect.width > 80 ? rect.width : 320;
  const degPerPx = 210 / referenceWidth;

  const nextYaw = drag.baseYaw + dx * degPerPx;
  const nextPitch = softClamp(drag.basePitch - dy * 0.3, 30);

  const now = performance.now();
  const dtSeconds = Math.max(0.004, (now - drag.lastMoveTime) / 1000);
  const instVelYaw = (nextYaw - drag.lastYaw) / dtSeconds;
  const instVelPitch = (nextPitch - drag.lastPitch) / dtSeconds;

  drag.velYaw = drag.velYaw * 0.35 + instVelYaw * 0.65;
  drag.velPitch = drag.velPitch * 0.35 + instVelPitch * 0.65;
  drag.lastYaw = nextYaw;
  drag.lastPitch = nextPitch;
  drag.lastMoveTime = now;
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
): CardSide | null {
  if (!drag.moved) {
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.hypot(dx, dy) <= 5) {
      return null;
    }
    drag.moved = true;
    stage.dataset.dragging = "";
    try {
      slot.setPointerCapture?.(event.pointerId);
    } catch {
      // Synthetic pointer events or ended pointers may reject capture.
    }
  }

  trackDragSample(drag, slot, event);
  const norm = readPointerNorm(slot, event.clientX, event.clientY);
  motion.mode = "drag";
  motion.pointerActive = norm.valid;
  motion.pointerX = norm.nx;
  motion.pointerY = norm.ny;
  motion.yaw.target = drag.lastYaw;
  motion.pitch.target = drag.lastPitch;
  motion.lift.target = -4;
  motion.scale.target = 1.022;

  return sideFromHalfTurns(Math.round(drag.lastYaw / 180));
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
  const nearestHalfTurn = Math.round((drag.lastYaw + projectedDelta) / 180);

  return { nearestHalfTurn, releaseVelPitch, releaseVelYaw };
}

const KEY_YAW_STEP: Record<string, number | undefined> = {
  ArrowLeft: -30,
  ArrowRight: 30,
};

const KEY_PITCH_STEP: Record<string, number | undefined> = {
  ArrowDown: -10,
  ArrowUp: 10,
};

export function BusinessCard3D({ copy }: { copy: BusinessCardCopy }) {
  const [side, setSide] = useState<CardSide>("front");
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    () => false
  );
  const svgId = useId();

  const stageRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const frontFaceRef = useRef<HTMLDivElement>(null);
  const frontCanvasRef = useRef<HTMLCanvasElement>(null);
  const brandMarkSlotRef = useRef<HTMLSpanElement>(null);
  const frontHoloRef = useRef<HoloRenderer | null>(null);
  const brandRectRef = useRef<NormalizedRect>(DEFAULT_BRAND_RECT);
  const halfTurnsRef = useRef(0);
  const yawOffsetRef = useRef(0);
  const pitchOffsetRef = useRef(0);
  const hoverRef = useRef<HoverPointer>({ active: false, nx: 0, ny: 0 });
  const dragRef = useRef<DragSession | null>(null);
  const motionRef = useRef<MotionState>(createMotionState(5, -8));
  const dragEndTimestampRef = useRef(-1000);

  useEffect(() => {
    const stage = stageRef.current;
    const slot = slotRef.current;
    const frontFace = frontFaceRef.current;
    const frontCanvas = frontCanvasRef.current;
    if (!(stage && slot && frontFace && frontCanvas)) {
      return;
    }

    const syncRects = () => {
      brandRectRef.current = readLocalRectInFace(
        brandMarkSlotRef.current,
        frontFaceRef.current,
        DEFAULT_BRAND_RECT
      );
    };

    const mountHolo = () => {
      frontHoloRef.current?.dispose();
      const nextHolo = createHoloRenderer(frontCanvas);
      frontHoloRef.current = nextHolo;
      if (nextHolo) {
        stage.dataset.webgl = "ready";
      } else {
        delete stage.dataset.webgl;
      }
    };

    const onContextLost = (event: Event) => {
      event.preventDefault();
      frontHoloRef.current?.dispose();
      frontHoloRef.current = null;
      delete stage.dataset.webgl;
    };

    const onContextRestored = () => {
      syncRects();
      mountHolo();
      writeStagePose(
        stage,
        motionRef.current,
        frontHoloRef.current,
        brandRectRef.current,
        getReducedMotion()
      );
    };

    syncRects();
    mountHolo();
    frontCanvas.addEventListener("webglcontextlost", onContextLost);
    frontCanvas.addEventListener("webglcontextrestored", onContextRestored);
    writeStagePose(
      stage,
      motionRef.current,
      frontHoloRef.current,
      brandRectRef.current,
      getReducedMotion()
    );

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        syncRects();
        if (stageRef.current) {
          writeStagePose(
            stageRef.current,
            motionRef.current,
            frontHoloRef.current,
            brandRectRef.current,
            getReducedMotion()
          );
        }
      });
      resizeObserver.observe(slot);
    }

    return () => {
      frontCanvas.removeEventListener("webglcontextlost", onContextLost);
      frontCanvas.removeEventListener(
        "webglcontextrestored",
        onContextRestored
      );
      resizeObserver?.disconnect();
      frontHoloRef.current?.dispose();
      frontHoloRef.current = null;
      delete stage.dataset.webgl;
    };
  }, []);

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
      writeStagePose(
        stage,
        motion,
        frontHoloRef.current,
        brandRectRef.current,
        true
      );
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
      writeStagePose(
        currentStage,
        motion,
        frontHoloRef.current,
        brandRectRef.current,
        false
      );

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
          baseHalfTurns * 180 + yawOffsetRef.current + hover.nx * 28;
        motion.pitch.target = pitchOffsetRef.current - hover.ny * 20;
        motion.lift.target = -3;
        motion.scale.target = 1.016;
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
    writeStagePose(
      stage,
      motion,
      frontHoloRef.current,
      brandRectRef.current,
      reducedMotion
    );

    return () => {
      if (motion.rafId) {
        cancelAnimationFrame(motion.rafId);
        motion.rafId = 0;
      }
    };
  }, [reducedMotion]);

  const flipCard = useCallback(() => {
    const currentHalfTurn = Math.round(
      (halfTurnsRef.current * 180 + yawOffsetRef.current) / 180
    );
    halfTurnsRef.current = currentHalfTurn + 1;
    yawOffsetRef.current = 0;
    pitchOffsetRef.current = 0;
    const nextSide = sideFromHalfTurns(halfTurnsRef.current);
    setSide(nextSide);

    if (!reducedMotion) {
      motionRef.current.lift.vel = -95;
    }
    aimToCurrentTarget("settle");
  }, [aimToCurrentTarget, reducedMotion]);

  useEffect(() => {
    const stage = stageRef.current;
    const slot = slotRef.current;
    if (!(stage && slot)) {
      return;
    }

    const onClickCapture = (event: MouseEvent) => {
      if (performance.now() - dragEndTimestampRef.current > 250) {
        return;
      }
      dragEndTimestampRef.current = -1000;
      event.preventDefault();
      event.stopPropagation();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) {
        return;
      }

      const startedOnLink =
        event.target instanceof Element && Boolean(event.target.closest("a"));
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
        startedOnLink,
        startX: event.clientX,
        startY: event.clientY,
        velPitch: 0,
        velYaw: 0,
      };

      if (!(startedOnLink || reducedMotion)) {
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
          scheduleSpring();
          setSide((prev) => (prev === liveSide ? prev : liveSide));
        }
        return;
      }

      if (event.pointerType === "mouse" && !reducedMotion) {
        const norm = readPointerNorm(slot, event.clientX, event.clientY);
        if (norm.valid) {
          hoverRef.current = { active: true, nx: norm.nx, ny: norm.ny };
          aimToCurrentTarget("hover");
        }
      }
    };

    const finishPointer = (event: PointerEvent, cancelled: boolean) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) {
        return;
      }

      dragRef.current = null;
      delete stage.dataset.dragging;
      if (slot.hasPointerCapture?.(event.pointerId)) {
        slot.releasePointerCapture(event.pointerId);
      }
      hoverRef.current = resolvePostPointerHover(slot, event);

      if (cancelled || !drag.moved) {
        aimToCurrentTarget();
        return;
      }

      dragEndTimestampRef.current = performance.now();
      const { nearestHalfTurn, releaseVelPitch, releaseVelYaw } =
        computeSnapHalfTurns(drag, reducedMotion);

      halfTurnsRef.current = nearestHalfTurn;
      yawOffsetRef.current = 0;
      pitchOffsetRef.current = 0;
      motionRef.current.yaw.vel = releaseVelYaw;
      motionRef.current.pitch.vel = releaseVelPitch;

      setSide(sideFromHalfTurns(nearestHalfTurn));
      aimToCurrentTarget("settle");
    };

    const onPointerUp = (event: PointerEvent) => finishPointer(event, false);
    const onPointerCancel = (event: PointerEvent) => finishPointer(event, true);
    const onPointerLeave = (event: PointerEvent) => {
      if (dragRef.current || event.pointerType !== "mouse") {
        return;
      }
      hoverRef.current = { active: false, nx: 0, ny: 0 };
      aimToCurrentTarget("settle");
    };

    slot.addEventListener("click", onClickCapture, true);
    slot.addEventListener("pointerdown", onPointerDown);
    slot.addEventListener("pointermove", onPointerMove);
    slot.addEventListener("pointerup", onPointerUp);
    slot.addEventListener("pointercancel", onPointerCancel);
    slot.addEventListener("pointerleave", onPointerLeave);

    return () => {
      slot.removeEventListener("click", onClickCapture, true);
      slot.removeEventListener("pointerdown", onPointerDown);
      slot.removeEventListener("pointermove", onPointerMove);
      slot.removeEventListener("pointerup", onPointerUp);
      slot.removeEventListener("pointercancel", onPointerCancel);
      slot.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [aimToCurrentTarget, reducedMotion, scheduleSpring]);

  const handleKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLElement>) => {
      const yawStep = KEY_YAW_STEP[event.key];
      if (yawStep !== undefined) {
        event.preventDefault();
        yawOffsetRef.current += yawStep;
        const totalYaw = halfTurnsRef.current * 180 + yawOffsetRef.current;
        setSide(sideFromHalfTurns(Math.round(totalYaw / 180)));
        aimToCurrentTarget("settle");
        return;
      }

      const pitchStep = KEY_PITCH_STEP[event.key];
      if (pitchStep !== undefined) {
        event.preventDefault();
        pitchOffsetRef.current = clamp(
          pitchOffsetRef.current + pitchStep,
          -30,
          30
        );
        aimToCurrentTarget("settle");
        return;
      }

      if (event.key === "Home" || event.key === "Escape") {
        event.preventDefault();
        halfTurnsRef.current = 0;
        yawOffsetRef.current = 0;
        pitchOffsetRef.current = 0;
        setSide("front");
        aimToCurrentTarget("settle");
      }
    },
    [aimToCurrentTarget]
  );

  return (
    <section
      aria-label={copy.sectionLabel}
      className={styles.wrapper}
      data-testid="resume-business-card"
    >
      <div
        className={styles.stage}
        data-side={side}
        data-testid="resume-card-stage"
        ref={stageRef}
      >
        <div
          className={styles.cardSlot}
          data-testid="resume-card-slot"
          ref={slotRef}
        >
          <Button
            aria-label={copy.stageLabel}
            className={styles.stagePad}
            data-testid="resume-card-control"
            onClick={flipCard}
            onKeyDown={handleKeyDown}
          />

          <div aria-hidden="true" className={styles.shadow} />

          <div className={styles.cardBody} data-testid="resume-card-body">
            <div
              aria-hidden="true"
              className={`${styles.lamina} ${styles.laminaFrontOuter}`}
            />
            <div
              aria-hidden="true"
              className={`${styles.lamina} ${styles.laminaFrontMid}`}
            />
            <div
              aria-hidden="true"
              className={`${styles.lamina} ${styles.laminaFrontInner}`}
            />
            <div
              aria-hidden="true"
              className={`${styles.lamina} ${styles.laminaBackInner}`}
            />
            <div
              aria-hidden="true"
              className={`${styles.lamina} ${styles.laminaBackMid}`}
            />
            <div
              aria-hidden="true"
              className={`${styles.lamina} ${styles.laminaBackOuter}`}
            />

            <div
              className={`${styles.face} ${styles.faceFront}`}
              data-active={side === "front" ? "" : undefined}
              data-testid="resume-card-front"
              inert={side !== "front"}
              ref={frontFaceRef}
            >
              <canvas
                className={styles.metalCanvas}
                data-testid="resume-holo-front"
                inert
                ref={frontCanvasRef}
              />

              <div className={styles.frontLayout}>
                <div className={styles.emblemZone}>
                  <span
                    aria-hidden="true"
                    className={styles.brandMark}
                    ref={brandMarkSlotRef}
                  >
                    <SignatureMark
                      className={styles.brandMarkSvg}
                      gradientId={`${svgId}-brand`}
                    />
                  </span>
                </div>

                <div className={styles.frontColumn}>
                  <div className={styles.identityGroup}>
                    <div className={styles.nameRow}>
                      <p className={styles.primaryName}>{copy.primaryName}</p>
                      <span className={styles.secondaryName}>
                        {copy.secondaryName}
                      </span>
                    </div>
                    <p className={styles.roleText}>{copy.role}</p>
                  </div>

                  <div className={styles.coordsGroup}>
                    <span className={styles.coordPrimary}>minpeter.com</span>
                    <span className={styles.coordSecondary}>@minpeter</span>
                  </div>
                </div>
              </div>
            </div>

            <div
              className={`${styles.face} ${styles.faceBack}`}
              data-active={side === "back" ? "" : undefined}
              data-testid="resume-card-back"
              inert={side !== "back"}
            >
              <div className={styles.backHeader}>
                <span className={styles.locationStamp}>{copy.location}</span>
                <span className={styles.focusStamp}>{copy.focus}</span>
              </div>

              <nav aria-label={copy.linksLabel} className={styles.linksList}>
                <a
                  className={styles.cardLink}
                  href="https://github.com/minpeter"
                  rel="noreferrer"
                  target="_blank"
                >
                  <span className={styles.linkLabel}>GitHub</span>
                  <span className={styles.linkValue}>github.com/minpeter</span>
                </a>
                <a
                  className={styles.cardLink}
                  href="https://linkedin.com/in/minpeter/"
                  rel="noreferrer"
                  target="_blank"
                >
                  <span className={styles.linkLabel}>LinkedIn</span>
                  <span className={styles.linkValue}>
                    linkedin.com/in/minpeter
                  </span>
                </a>
                <a
                  className={styles.cardLink}
                  href="https://x.com/minpeter"
                  rel="noreferrer"
                  target="_blank"
                >
                  <span className={styles.linkLabel}>X</span>
                  <span className={styles.linkValue}>x.com/minpeter</span>
                </a>
                <Link className={styles.cardLink} href="/products">
                  <span className={styles.linkLabel}>PETERMADE</span>
                  <span className={styles.linkValue}>
                    minpeter.com/products
                  </span>
                </Link>
              </nav>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
