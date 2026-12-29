"use client";

import type { KeyboardEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { LookdevMode, PickableOBB, SpringState } from "./lookdev-3d-core";
import {
  clientPointToNdc,
  collectSceneEnvMaterials,
  composeTransformMatrix,
  computeBudgetDpr,
  computeEffectiveAnisotropy,
  createSpringState,
  pickOBBIndex,
  readLookdevMode,
  resolveStableHoverIndex,
  snapSpring,
  stepSpringDHO,
  syncMaterialsEnv,
} from "./lookdev-3d-core";
import type { BookRig } from "./reading-shelf-3d-book";
import {
  buildSculptedBook,
  createSharedBookAssets,
  createStudioEnvironmentHandle,
  disposeObjectTree,
  disposeSharedBookAssets,
  MM_TO_WORLD,
  stepBookRibbonVerlet,
  syncShelfSlotAO,
  updateBookShadow,
  updateReceiptCurl,
} from "./reading-shelf-3d-book";
import type { ShelfBook } from "./reading-shelf-data";

const DEG_TO_RAD = Math.PI / 180;
const OPEN_ROT_Y = -78 * DEG_TO_RAD;
const HOVER_ROT_Y = -5 * DEG_TO_RAD;
const SHELF_GAP = 0.068;
const OPEN_EXTRA_PAD = 0.28;
const THEME_CROSSFADE_SEC = 0.22;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

interface HitBox {
  heightPct: number;
  leftPct: number;
  topPct: number;
  widthPct: number;
}

interface BookAnimState {
  mass: number;
  receiptY: SpringState;
  rotY: SpringState;
  x: SpringState;
  y: SpringState;
  z: SpringState;
}

interface BookTargetState {
  receiptY: number;
  rotY: number;
  x: number;
  y: number;
  z: number;
}

interface ShelfLighting {
  fill: THREE.DirectionalLight | null;
  hemi: THREE.HemisphereLight;
  key: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
  rimLeft: THREE.DirectionalLight | null;
}

function isDarkMode(): boolean {
  return (
    typeof document !== "undefined" &&
    document.documentElement.classList.contains("dark")
  );
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function configureRenderer(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  mode: LookdevMode
): THREE.WebGLRenderer | null {
  try {
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      canvas,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(computeBudgetDpr(width, height, mode));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping =
      mode === "furnace" ? THREE.NoToneMapping : THREE.NeutralToneMapping;
    renderer.toneMappingExposure = mode === "furnace" ? 1 : 1.04;
    return renderer;
  } catch {
    return null;
  }
}

function createShelfLighting(
  scene: THREE.Scene,
  mode: LookdevMode
): ShelfLighting {
  if (mode === "baseline") {
    const hemi = new THREE.HemisphereLight(0xff_fa_f2, 0xc8_c2_b8, 1.12);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xff_fa_f0, 1.38);
    key.position.set(-4.2, 5.4, 6.2);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xee_f4_ff, 0.56);
    fill.position.set(4.8, 2.6, 4.4);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xdf_e8_ff, 0.72);
    rim.position.set(3.2, 3.8, -4.6);
    scene.add(rim);
    const rimLeft = new THREE.DirectionalLight(0xe4_ec_ff, 0.36);
    rimLeft.position.set(-3.8, 2.9, -4.2);
    scene.add(rimLeft);
    return { fill, hemi, key, rim, rimLeft };
  }

  // Upgraded 3-light studio rig (soft fill & dual rims offloaded to 0ms HDR PMREM)
  const hemi = new THREE.HemisphereLight(0xff_fc_f6, 0x9c_96_8e, 0.36);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xff_fa_f0, 1.42);
  key.position.set(-4.2, 5.6, 6.4);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xdc_e7_ff, 0.85);
  rim.position.set(3.6, 3.8, -4.8);
  scene.add(rim);

  return { fill: null, hemi, key, rim, rimLeft: null };
}

function syncLightingThemeBlend(options: {
  darkBlend: number;
  envMaterials: readonly THREE.MeshStandardMaterial[];
  envTex: THREE.Texture;
  lights: ShelfLighting;
  mode: LookdevMode;
  scene: THREE.Scene;
}): void {
  const { darkBlend, envMaterials, envTex, lights, mode, scene } = options;

  if (mode === "furnace") {
    lights.hemi.intensity = 0;
    lights.key.intensity = 0;
    lights.rim.intensity = 0;
    syncMaterialsEnv(envMaterials, scene, envTex, 1, mode);
    return;
  }

  if (mode === "baseline") {
    lights.hemi.intensity = lerp(1.12, 1.18, darkBlend);
    lights.key.intensity = lerp(1.35, 1.48, darkBlend);
    if (lights.fill) {
      lights.fill.intensity = lerp(0.54, 0.68, darkBlend);
    }
    lights.rim.intensity = lerp(0.66, 1.18, darkBlend);
    if (lights.rimLeft) {
      lights.rimLeft.intensity = lerp(0.32, 0.96, darkBlend);
    }
    syncMaterialsEnv(
      envMaterials,
      scene,
      envTex,
      lerp(0.45, 0.68, darkBlend),
      "baseline"
    );
    return;
  }

  // Balanced diffuse hemisphere + HDR PMREM & slot AO sculpt covers without crushing blacks
  lights.hemi.intensity = lerp(0.64, 0.62, darkBlend);
  lights.key.intensity = lerp(1.4, 1.48, darkBlend);
  lights.rim.intensity = lerp(0.68, 1.18, darkBlend);
  syncMaterialsEnv(
    envMaterials,
    scene,
    envTex,
    lerp(0.96, 1.18, darkBlend),
    mode
  );
}

function computeShelfLayout(
  books: readonly ShelfBook[],
  activeIndex: number
): number[] {
  const slotWidths = books.map((book, idx) => {
    const t = book.thicknessMm * MM_TO_WORLD;
    const w = book.widthMm * MM_TO_WORLD;
    if (idx === activeIndex) {
      return w * 1.04 + t * 0.44 + OPEN_EXTRA_PAD;
    }
    return t;
  });

  const totalWidth =
    slotWidths.reduce((sum, v) => sum + v, 0) +
    SHELF_GAP * Math.max(0, books.length - 1);

  const centers: number[] = [];
  let cursor = -totalWidth * 0.5;
  for (const sw of slotWidths) {
    centers.push(cursor + sw * 0.5);
    cursor += sw + SHELF_GAP;
  }
  return centers;
}

function computeCameraDistForShelf(
  width: number,
  height: number,
  fovDeg: number,
  totalWorldWidth: number,
  totalWorldHeight: number
): number {
  const aspect = Math.max(0.5, width / Math.max(1, height));
  const halfFovRad = fovDeg * 0.5 * DEG_TO_RAD;
  const tanHalfV = Math.tan(halfFovRad);
  const tanHalfH = tanHalfV * aspect;

  const distH = (totalWorldHeight * 0.53) / tanHalfV;
  const distW = (totalWorldWidth * 0.53) / tanHalfH;

  if (width < 600) {
    return Math.max(distH, distW) + 0.58;
  }
  return Math.max(distH, distW) + 0.66;
}

function projectBookHitBoxFromMatrix(
  rig: BookRig,
  matrixWorld: THREE.Matrix4,
  camera: THREE.PerspectiveCamera,
  isOpen: boolean
): HitBox {
  const w = rig.width * 0.5;
  const t = rig.thickness * 0.5;
  const h = rig.height;
  const corners = [
    new THREE.Vector3(-t, 0, -w),
    new THREE.Vector3(t, 0, -w),
    new THREE.Vector3(-t, 0, w),
    new THREE.Vector3(t, 0, w),
    new THREE.Vector3(-t, h, -w),
    new THREE.Vector3(t, h, -w),
    new THREE.Vector3(-t, h, w),
    new THREE.Vector3(t, h, w),
  ];

  let minX = 1;
  let maxX = -1;
  let minY = 1;
  let maxY = -1;

  for (const pt of corners) {
    pt.applyMatrix4(matrixWorld);
    pt.project(camera);
    if (pt.x < minX) {
      minX = pt.x;
    }
    if (pt.x > maxX) {
      maxX = pt.x;
    }
    if (pt.y < minY) {
      minY = pt.y;
    }
    if (pt.y > maxY) {
      maxY = pt.y;
    }
  }

  const leftPct = (minX + 1) * 0.5 * 100;
  const rightPct = (maxX + 1) * 0.5 * 100;
  const topPct = (1 - maxY) * 0.5 * 100;
  const bottomPct = (1 - minY) * 0.5 * 100;
  const rawW = Math.max(isOpen ? 10 : 3.2, rightPct - leftPct);
  const rawH = Math.max(20, bottomPct - topPct);

  return {
    heightPct: Math.min(100, rawH),
    leftPct: Math.max(-20, Math.min(100, leftPct)),
    topPct: Math.max(0, Math.min(95, topPct)),
    widthPct: Math.min(100, rawW),
  };
}

function createShelfPickables(rigs: readonly BookRig[]): {
  livePickables: PickableOBB[];
  restPickables: PickableOBB[];
} {
  const livePickables: PickableOBB[] = [];
  const restPickables: PickableOBB[] = [];
  for (const rig of rigs) {
    const localBox = new THREE.Box3(
      new THREE.Vector3(-rig.thickness * 0.5, 0, -rig.width * 0.5),
      new THREE.Vector3(rig.thickness * 0.5, rig.height, rig.width * 0.5)
    );
    livePickables.push({ localBox, matrixWorld: rig.group.matrixWorld });
    restPickables.push({ localBox, matrixWorld: new THREE.Matrix4() });
  }
  return { livePickables, restPickables };
}

function syncShelfRestPickables(
  rigs: readonly BookRig[],
  restPickables: readonly PickableOBB[],
  books: readonly ShelfBook[],
  activeIndex: number
): void {
  const centers = computeShelfLayout(books, activeIndex);
  for (let i = 0; i < rigs.length; i += 1) {
    const target = getBookTargets(
      rigs[i],
      centers[i] ?? 0,
      i === activeIndex,
      false
    );
    composeTransformMatrix(
      {
        rotX: 0,
        rotY: target.rotY,
        rotZ: 0,
        scale: 1,
        x: target.x,
        y: target.y,
        z: target.z,
      },
      restPickables[i].matrixWorld
    );
  }
}

interface ShelfPointerBindings {
  activeRef: { current: number };
  bookCount: number;
  hoverRef: { current: number | null };
  onSelectRef: { current: (index: number) => void };
  pickAtPoint: (
    clientX: number,
    clientY: number,
    allowHoverLock: boolean
  ) => { liveHit: number | null; stableHover: number | null };
  pointerMovedSinceSelectRef: { current: boolean };
  pointerPosRef: { current: { x: number; y: number } | null };
  scheduleRender: () => void;
  setCursor: (cursor: "default" | "pointer") => void;
  wrap: HTMLDivElement;
}

interface ShelfTouchState {
  lastMoveTime: number;
  lastX: number;
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  swiping: boolean;
  velX: number;
}

function attachShelfPointerHandlers(b: ShelfPointerBindings): () => void {
  let downState: ShelfTouchState | null = null;

  const tryCapture = (pointerId: number) => {
    try {
      b.wrap.setPointerCapture(pointerId);
    } catch {
      // Synthetic pointer events may decline capture
    }
  };

  const tryRelease = (pointerId: number) => {
    if (!b.wrap.hasPointerCapture?.(pointerId)) {
      return;
    }
    try {
      b.wrap.releasePointerCapture(pointerId);
    } catch {
      // Ignore already released capture
    }
  };

  const onPointerMove = (event: PointerEvent) => {
    if (
      downState &&
      downState.pointerId === event.pointerId &&
      downState.pointerType !== "mouse"
    ) {
      const dx = event.clientX - downState.startX;
      const dy = event.clientY - downState.startY;
      if (!downState.swiping) {
        if (Math.hypot(dx, dy) < 10) {
          return;
        }
        if (Math.abs(dx) > Math.abs(dy) * 1.15) {
          downState.swiping = true;
          tryCapture(event.pointerId);
        } else {
          downState = null;
          return;
        }
      }
      const now = performance.now();
      const dtSec = Math.max(0.004, (now - downState.lastMoveTime) / 1000);
      const instVel = (event.clientX - downState.lastX) / dtSec;
      downState.velX = downState.velX * 0.35 + instVel * 0.65;
      downState.lastX = event.clientX;
      downState.lastMoveTime = now;
      return;
    }

    if (event.pointerType !== "mouse") {
      return;
    }
    const prev = b.pointerPosRef.current;
    if (
      prev === null ||
      Math.hypot(event.clientX - prev.x, event.clientY - prev.y) >= 1.5
    ) {
      b.pointerMovedSinceSelectRef.current = true;
    }
    b.pointerPosRef.current = { x: event.clientX, y: event.clientY };

    const { stableHover } = b.pickAtPoint(event.clientX, event.clientY, true);
    b.setCursor(stableHover === null ? "default" : "pointer");
    if (stableHover !== b.hoverRef.current) {
      b.hoverRef.current = stableHover;
      b.scheduleRender();
    }
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }
    downState = {
      lastMoveTime: performance.now(),
      lastX: event.clientX,
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      startX: event.clientX,
      startY: event.clientY,
      swiping: false,
      velX: 0,
    };
  };

  const commitShelfSwipe = (
    cur: NonNullable<typeof downState>,
    event: PointerEvent
  ) => {
    const dx = event.clientX - cur.startX;
    const idleMs = performance.now() - cur.lastMoveTime;
    const effVel = idleMs >= 80 ? 0 : cur.velX * (1 - idleMs / 80);
    const projected = dx + effVel * 0.12;
    if (Math.abs(projected) < 40) {
      return;
    }
    const step = projected < 0 ? 1 : -1;
    const nextIdx = clamp(b.activeRef.current + step, 0, b.bookCount - 1);
    if (nextIdx !== b.activeRef.current) {
      b.onSelectRef.current(nextIdx);
    }
  };

  const commitShelfTap = (
    cur: NonNullable<typeof downState>,
    event: PointerEvent
  ) => {
    const moved = Math.hypot(
      event.clientX - cur.startX,
      event.clientY - cur.startY
    );
    if (moved >= 10) {
      return;
    }
    const isMouse = event.pointerType === "mouse";
    const { liveHit, stableHover } = b.pickAtPoint(
      event.clientX,
      event.clientY,
      isMouse
    );
    const chosen = isMouse ? stableHover : liveHit;
    if (chosen !== null && chosen !== b.activeRef.current) {
      b.onSelectRef.current(chosen);
    }
  };

  const onPointerUp = (event: PointerEvent) => {
    if (!downState || downState.pointerId !== event.pointerId) {
      return;
    }
    const cur = downState;
    downState = null;
    tryRelease(event.pointerId);

    if (cur.swiping) {
      commitShelfSwipe(cur, event);
      return;
    }
    commitShelfTap(cur, event);
  };

  const onPointerCancel = (event: PointerEvent) => {
    if (downState && downState.pointerId === event.pointerId) {
      tryRelease(event.pointerId);
      downState = null;
    }
  };

  const onPointerLeave = () => {
    downState = null;
    b.pointerPosRef.current = null;
    b.setCursor("default");
    if (b.hoverRef.current !== null) {
      b.hoverRef.current = null;
      b.scheduleRender();
    }
  };

  b.wrap.addEventListener("pointermove", onPointerMove);
  b.wrap.addEventListener("pointerdown", onPointerDown);
  b.wrap.addEventListener("pointerup", onPointerUp);
  b.wrap.addEventListener("pointercancel", onPointerCancel);
  b.wrap.addEventListener("pointerleave", onPointerLeave);

  return () => {
    b.wrap.removeEventListener("pointermove", onPointerMove);
    b.wrap.removeEventListener("pointerdown", onPointerDown);
    b.wrap.removeEventListener("pointerup", onPointerUp);
    b.wrap.removeEventListener("pointercancel", onPointerCancel);
    b.wrap.removeEventListener("pointerleave", onPointerLeave);
  };
}

interface HitTargetButtonProps {
  book: ShelfBook;
  box: HitBox;
  index: number;
  isOpen: boolean;
  onFocusIndex: (index: number) => void;
  onHoverChange: (index: number | null) => void;
  onSelect: (index: number) => void;
  registerRef: (index: number, el: HTMLButtonElement | null) => void;
  total: number;
}

function ShelfHitButton({
  book,
  box,
  index,
  isOpen,
  onFocusIndex,
  onHoverChange,
  onSelect,
  registerRef,
  total,
}: HitTargetButtonProps) {
  const handleClick = useCallback(() => {
    onSelect(index);
  }, [index, onSelect]);

  const handleEnter = useCallback(() => {
    onHoverChange(index);
  }, [index, onHoverChange]);

  const handleLeave = useCallback(() => {
    onHoverChange(null);
  }, [onHoverChange]);

  const handleRef = useCallback(
    (el: HTMLButtonElement | null) => {
      registerRef(index, el);
    },
    [index, registerRef]
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        onFocusIndex((index - 1 + total) % total);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        onFocusIndex((index + 1) % total);
      } else if (event.key === "Home") {
        event.preventDefault();
        onFocusIndex(0);
      } else if (event.key === "End") {
        event.preventDefault();
        onFocusIndex(total - 1);
      }
    },
    [index, onFocusIndex, total]
  );

  return (
    <button
      aria-label={
        isOpen
          ? `${book.title} (${book.author}) — 현재 꺼낸 책`
          : `${book.title} (${book.author}) — 책장에서 꺼내기`
      }
      aria-pressed={isOpen}
      className="rs26-hit-btn"
      data-book-id={book.id}
      data-open={isOpen ? "true" : "false"}
      data-testid={`shelf-book-${book.id}`}
      onBlur={handleLeave}
      onClick={handleClick}
      onFocus={handleEnter}
      onKeyDown={handleKeyDown}
      ref={handleRef}
      style={{
        height: `${box.heightPct.toFixed(2)}%`,
        left: `${box.leftPct.toFixed(2)}%`,
        top: `${box.topPct.toFixed(2)}%`,
        width: `${box.widthPct.toFixed(2)}%`,
      }}
      tabIndex={isOpen ? 0 : -1}
      type="button"
    />
  );
}

export interface ReadingShelfStage3DProps {
  activeIndex: number;
  books: readonly ShelfBook[];
  onFallback: () => void;
  onFocusIndex: (index: number) => void;
  onSelect: (index: number) => void;
  registerSlotRef: (index: number, el: HTMLButtonElement | null) => void;
}

function defaultHitBoxes(
  books: readonly ShelfBook[],
  activeIndex: number
): HitBox[] {
  const weights = books.map((b, i) =>
    i === activeIndex ? b.widthMm * 0.95 : b.thicknessMm
  );
  const sum = weights.reduce((a, b) => a + b, 0);
  let acc = 12;
  const usable = 76;
  return weights.map((w) => {
    const pct = (w / sum) * usable;
    const box: HitBox = {
      heightPct: 78,
      leftPct: acc,
      topPct: 14,
      widthPct: pct,
    };
    acc += pct;
    return box;
  });
}

function getBookTargets(
  rig: BookRig,
  centerX: number,
  isOpen: boolean,
  isHovered: boolean
): BookTargetState {
  let y = 0;
  let z = 0;
  let rotY = 0;
  if (isOpen) {
    y = 0.02;
    z = 0.26;
    rotY = OPEN_ROT_Y;
  } else if (isHovered) {
    y = 0.032;
    z = 0.24;
    rotY = HOVER_ROT_Y;
  }
  return {
    receiptY: isOpen ? rig.height - 0.13 : rig.height - 0.42,
    rotY,
    x: centerX,
    y,
    z,
  };
}

function stepSingleBook(options: {
  dark: boolean;
  dt: number;
  isOpen: boolean;
  mode: LookdevMode;
  reduced: boolean;
  rig: BookRig;
  st: BookAnimState;
  target: BookTargetState;
}): number {
  const { dark, dt, isOpen, mode, reduced, rig, st, target } = options;
  let maxDelta: number;

  if (reduced) {
    maxDelta = Math.max(
      Math.abs(target.x - st.x.pos),
      Math.abs(target.y - st.y.pos),
      Math.abs(target.z - st.z.pos),
      Math.abs(target.rotY - st.rotY.pos),
      rig.receiptMesh ? Math.abs(target.receiptY - st.receiptY.pos) : 0
    );
    snapSpring(st.x, target.x);
    snapSpring(st.y, target.y);
    snapSpring(st.z, target.z);
    snapSpring(st.rotY, target.rotY);
    snapSpring(st.receiptY, target.receiptY);
  } else if (mode === "baseline") {
    const alpha = 1 - Math.exp(-11.5 * dt);
    maxDelta = Math.max(
      Math.abs(target.x - st.x.pos),
      Math.abs(target.y - st.y.pos),
      Math.abs(target.z - st.z.pos),
      Math.abs(target.rotY - st.rotY.pos),
      rig.receiptMesh ? Math.abs(target.receiptY - st.receiptY.pos) : 0
    );
    st.x.pos += (target.x - st.x.pos) * alpha;
    st.y.pos += (target.y - st.y.pos) * alpha;
    st.z.pos += (target.z - st.z.pos) * alpha;
    st.rotY.pos += (target.rotY - st.rotY.pos) * alpha;
    st.receiptY.pos += (target.receiptY - st.receiptY.pos) * alpha;
  } else {
    // Phased closed-form DHO springs with physical thickness mass inertia:
    // Pull forward in Z faster before ramping rotation so corners clear neighbors cleanly.
    const zResponse = isOpen ? 0.3 : 0.4;
    const rotResponse = isOpen ? 0.46 : 0.34;
    const prevVelX = st.x.vel;
    const prevVelRot = st.rotY.vel;

    const dx = stepSpringDHO(st.x, target.x, 0.4, 0.88, st.mass, dt);
    const dy = stepSpringDHO(st.y, target.y, 0.34, 0.84, st.mass, dt);
    const dz = stepSpringDHO(st.z, target.z, zResponse, 0.86, st.mass, dt);
    const dr = stepSpringDHO(
      st.rotY,
      target.rotY,
      rotResponse,
      0.86,
      st.mass,
      dt
    );
    const dRec = rig.receiptMesh
      ? stepSpringDHO(st.receiptY, target.receiptY, 0.44, 0.78, 0.75, dt)
      : 0;
    let ribbonDelta = 0;
    if (rig.ribbon) {
      const accelX = ((st.x.vel - prevVelX) / Math.max(0.004, dt)) * -0.18;
      const accelZ = ((st.rotY.vel - prevVelRot) / Math.max(0.004, dt)) * 0.08;
      ribbonDelta = stepBookRibbonVerlet(rig.ribbon, accelX, accelZ, dt) * 2.5;
    }
    maxDelta = Math.max(dx, dy, dz, dr, dRec, ribbonDelta);
  }

  rig.group.position.set(st.x.pos, st.y.pos, st.z.pos);
  rig.group.rotation.y = st.rotY.pos;

  if (rig.receiptMesh) {
    rig.receiptMesh.position.y = st.receiptY.pos;
    if (mode !== "baseline") {
      const openFrac = Math.max(
        0,
        Math.min(1, (st.receiptY.pos - (rig.height - 0.42)) / 0.29)
      );
      updateReceiptCurl(rig.receiptMesh, 0.25 + openFrac * 0.75);
    }
  }

  updateBookShadow({
    dark,
    mode,
    rig,
    rotY: st.rotY.pos,
    x: st.x.pos,
    y: st.y.pos,
    z: st.z.pos,
  });

  return maxDelta;
}

function createShelfBookRigs(options: {
  activeIndex: number;
  books: readonly ShelfBook[];
  disposedRef: { current: boolean };
  envTex: THREE.Texture;
  maxAniso: number;
  mode: LookdevMode;
  scene: THREE.Scene;
  scheduleRender: () => void;
  shared: ReturnType<typeof createSharedBookAssets>;
}): { animStates: BookAnimState[]; rigs: BookRig[] } {
  const {
    activeIndex,
    books,
    disposedRef,
    envTex,
    maxAniso,
    mode,
    scene,
    scheduleRender,
    shared,
  } = options;
  const centers = computeShelfLayout(books, activeIndex);
  const rigs: BookRig[] = [];
  const animStates: BookAnimState[] = [];

  for (let i = 0; i < books.length; i += 1) {
    const book = books[i];
    const rig = buildSculptedBook({
      book,
      disposedRef,
      envTex,
      maxAnisotropy: maxAniso,
      mode,
      onTextureReady: scheduleRender,
      shared,
    });
    const initial = getBookTargets(
      rig,
      centers[i] ?? 0,
      i === activeIndex,
      false
    );
    rig.group.position.set(initial.x, initial.y, initial.z);
    rig.group.rotation.y = initial.rotY;
    if (rig.receiptMesh) {
      rig.receiptMesh.position.y = initial.receiptY;
    }
    scene.add(rig.group);
    scene.add(rig.shadowMesh);
    rigs.push(rig);

    const mass = Math.max(0.85, Math.min(2.1, book.thicknessMm / 24));
    animStates.push({
      mass,
      receiptY: createSpringState(initial.receiptY),
      rotY: createSpringState(initial.rotY),
      x: createSpringState(initial.x),
      y: createSpringState(initial.y),
      z: createSpringState(initial.z),
    });
  }

  syncShelfSlotAO(rigs, mode);
  return { animStates, rigs };
}

function observeContainerResize(
  wrap: HTMLDivElement,
  disposedRef: { current: boolean },
  onSize: (w: number, h: number) => void
): ResizeObserver | null {
  if (typeof ResizeObserver === "undefined") {
    return null;
  }
  const ro = new ResizeObserver((entries) => {
    const [entry] = entries;
    if (!entry || disposedRef.current) {
      return;
    }
    onSize(
      Math.max(260, Math.round(entry.contentRect.width)),
      Math.max(240, Math.round(entry.contentRect.height))
    );
  });
  ro.observe(wrap);
  return ro;
}

function projectBookSurfaceClientPoint(options: {
  camera: THREE.PerspectiveCamera;
  rig: BookRig;
  surface: "spine" | "left" | "right" | "cover";
  wrap: HTMLDivElement;
}): { x: number; y: number } {
  const { camera, rig, surface, wrap } = options;
  const local = new THREE.Vector3(0, rig.height * 0.55, 0);
  if (surface === "spine") {
    local.z = rig.width * 0.5;
  } else if (surface === "left") {
    local.x = -rig.thickness * 0.5;
    local.z = 0;
  } else if (surface === "right" || surface === "cover") {
    local.x = rig.thickness * 0.5;
    local.z = 0;
  }
  rig.group.updateWorldMatrix(true, false);
  local.applyMatrix4(rig.group.matrixWorld).project(camera);
  const rect = wrap.getBoundingClientRect();
  return {
    x: rect.left + (local.x + 1) * 0.5 * rect.width,
    y: rect.top + (1 - local.y) * 0.5 * rect.height,
  };
}

export function ReadingShelfStage3D({
  activeIndex,
  books,
  onFallback,
  onFocusIndex,
  onSelect,
  registerSlotRef,
}: ReadingShelfStage3DProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(activeIndex);
  const onSelectRef = useRef(onSelect);
  const hoverRef = useRef<number | null>(null);
  const pointerPosRef = useRef<{ x: number; y: number } | null>(null);
  const pointerMovedSinceSelectRef = useRef<boolean>(true);
  const syncActiveRef = useRef<() => void>(() => undefined);
  const wakeRef = useRef<() => void>(() => undefined);
  const [hitBoxes, setHitBoxes] = useState<HitBox[]>(() =>
    defaultHitBoxes(books, activeIndex)
  );
  const [ledgeTopPct, setLedgeTopPct] = useState<number>(92);
  const [ready, setReady] = useState(false);
  const [lookdevMode, setLookdevMode] = useState<LookdevMode>("v2");
  const [shouldBoot, setShouldBoot] = useState(
    () => typeof IntersectionObserver === "undefined"
  );

  onSelectRef.current = onSelect;

  const handleHoverChange = useCallback((idx: number | null) => {
    hoverRef.current = idx;
    wakeRef.current();
  }, []);

  useEffect(() => {
    if (shouldBoot) {
      return;
    }
    const wrap = wrapRef.current;
    if (!wrap || typeof IntersectionObserver === "undefined") {
      setShouldBoot(true);
      return;
    }
    const bootObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldBoot(true);
          bootObserver.disconnect();
        }
      },
      { rootMargin: "900px 0px" }
    );
    bootObserver.observe(wrap);
    return () => bootObserver.disconnect();
  }, [shouldBoot]);

  useEffect(() => {
    activeRef.current = activeIndex;
    hoverRef.current = null;
    pointerMovedSinceSelectRef.current = false;
    syncActiveRef.current();
    wakeRef.current();
  }, [activeIndex]);

  useEffect(() => {
    if (!shouldBoot) {
      return;
    }
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!(wrap && canvas)) {
      return;
    }

    const mode = readLookdevMode();
    setLookdevMode(mode);

    const rect = wrap.getBoundingClientRect();
    const initW = Math.max(300, Math.round(rect.width || 800));
    const initH = Math.max(250, Math.round(rect.height || 310));
    const renderer = configureRenderer(canvas, initW, initH, mode);
    if (!renderer) {
      onFallback();
      return;
    }

    const disposedRef: { current: boolean } = { current: false };
    const scene = new THREE.Scene();
    let envHandle = createStudioEnvironmentHandle(renderer, mode);

    const lights = createShelfLighting(scene, mode);
    const fov = mode === "baseline" ? 26 : 18;
    const camera = new THREE.PerspectiveCamera(fov, initW / initH, 0.1, 60);
    const maxAniso = computeEffectiveAnisotropy(renderer);
    const shared = createSharedBookAssets(maxAniso, mode);

    let rafId = 0;
    let lastTime = performance.now();
    const camXSpring = createSpringState(0);
    let camDist = 7.4;
    let inView = true;
    let docVisible =
      typeof document === "undefined" || document.visibilityState !== "hidden";
    let dirtyWhilePaused = false;
    let darkTarget = isDarkMode() ? 1 : 0;
    let darkBlend = darkTarget;

    const scheduleRender = () => {
      if (disposedRef.current) {
        return;
      }
      if (!(inView && docVisible)) {
        dirtyWhilePaused = true;
        return;
      }
      if (rafId !== 0) {
        return;
      }
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };
    wakeRef.current = scheduleRender;

    const pauseLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
        dirtyWhilePaused = true;
      }
    };

    const resumeIfNeeded = () => {
      if (inView && docVisible && dirtyWhilePaused) {
        dirtyWhilePaused = false;
        scheduleRender();
      }
    };

    const { animStates, rigs } = createShelfBookRigs({
      activeIndex: activeRef.current,
      books,
      disposedRef,
      envTex: envHandle.texture,
      maxAniso,
      mode,
      scene,
      scheduleRender,
      shared,
    });
    const { livePickables, restPickables } = createShelfPickables(rigs);
    const envMaterials = collectSceneEnvMaterials(scene);

    syncLightingThemeBlend({
      darkBlend,
      envMaterials,
      envTex: envHandle.texture,
      lights,
      mode,
      scene,
    });

    const syncCameraFraming = (w: number, h: number) => {
      const maxSpanW = books.reduce(
        (sum, b) => sum + b.thicknessMm * MM_TO_WORLD + SHELF_GAP,
        1.78
      );
      camDist = computeCameraDistForShelf(w, h, fov, maxSpanW + 0.25, 2.48);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    };
    syncCameraFraming(initW, initH);

    const targetLookY = 1.18;

    const setCursor = (cursor: "default" | "pointer") => {
      if (wrap.dataset.cursor !== cursor) {
        wrap.dataset.cursor = cursor;
      }
    };
    setCursor("default");

    const updateHitTargetsFromRest = () => {
      syncShelfRestPickables(rigs, restPickables, books, activeRef.current);
      camera.updateMatrixWorld();
      setHitBoxes(
        rigs.map((rig, i) =>
          projectBookHitBoxFromMatrix(
            rig,
            restPickables[i].matrixWorld,
            camera,
            i === activeRef.current
          )
        )
      );
      const foot = new THREE.Vector3(camXSpring.pos, 0, 0.42).project(camera);
      setLedgeTopPct(Math.max(76, Math.min(97, (1 - foot.y) * 50)));
    };

    let restHitDirty = false;

    syncActiveRef.current = () => {
      restHitDirty = true;
      setCursor("default");
      updateHitTargetsFromRest();
    };

    const pickAtPoint = (
      clientX: number,
      clientY: number,
      allowHoverLock: boolean
    ): { liveHit: number | null; stableHover: number | null } => {
      const ndc = clientPointToNdc(
        clientX,
        clientY,
        wrap.getBoundingClientRect()
      );
      if (!ndc) {
        return { liveHit: null, stableHover: null };
      }
      camera.updateMatrixWorld();
      for (const rig of rigs) {
        rig.group.updateMatrixWorld();
      }
      const liveHit = pickOBBIndex(ndc.x, ndc.y, camera, livePickables);
      const restHit = pickOBBIndex(ndc.x, ndc.y, camera, restPickables);
      const stableHover = resolveStableHoverIndex({
        activeIndex: activeRef.current,
        currentHover: allowHoverLock ? hoverRef.current : null,
        liveHit,
        restHit,
      });
      return { liveHit, stableHover };
    };

    const stepAllBooks = (
      centers: number[],
      act: number,
      hov: number | null,
      dt: number,
      reduced: boolean,
      dark: boolean
    ): number => {
      let maxDelta = 0;
      for (let i = 0; i < rigs.length; i += 1) {
        const rig = rigs[i];
        const target = getBookTargets(
          rig,
          centers[i] ?? 0,
          i === act,
          i === hov
        );
        const delta = stepSingleBook({
          dark,
          dt,
          isOpen: i === act,
          mode,
          reduced,
          rig,
          st: animStates[i],
          target,
        });
        if (delta > maxDelta) {
          maxDelta = delta;
        }
      }
      return maxDelta;
    };

    let renderCount = 0;

    const reconcilePointerAfterFrame = (settled: boolean) => {
      const ptr = pointerPosRef.current;
      const moved = pointerMovedSinceSelectRef.current;
      if (!(ptr && (moved || settled))) {
        return;
      }
      const { stableHover } = pickAtPoint(ptr.x, ptr.y, true);
      setCursor(stableHover === null ? "default" : "pointer");
      if (stableHover !== hoverRef.current) {
        hoverRef.current = stableHover;
        scheduleRender();
      }
    };

    const stepCameraX = (
      targetCamX: number,
      dt: number,
      reduced: boolean
    ): number => {
      if (reduced) {
        const delta = Math.abs(targetCamX - camXSpring.pos);
        snapSpring(camXSpring, targetCamX);
        return delta;
      }
      return stepSpringDHO(camXSpring, targetCamX, 0.42, 0.92, 1, dt);
    };

    const stepThemeCrossfade = (dt: number, reduced: boolean): number => {
      if (darkBlend === darkTarget) {
        return 0;
      }
      if (reduced) {
        darkBlend = darkTarget;
      } else {
        const step = dt / THEME_CROSSFADE_SEC;
        darkBlend =
          darkBlend < darkTarget
            ? Math.min(darkTarget, darkBlend + step)
            : Math.max(darkTarget, darkBlend - step);
      }
      syncLightingThemeBlend({
        darkBlend,
        envMaterials,
        envTex: envHandle.texture,
        lights,
        mode,
        scene,
      });
      return Math.abs(darkTarget - darkBlend);
    };

    const tick = (now: number) => {
      rafId = 0;
      if (disposedRef.current) {
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const reduced = prefersReducedMotion();
      const themeDelta = stepThemeCrossfade(dt, reduced);

      const act = activeRef.current;
      const centers = computeShelfLayout(books, act);
      const bookDelta = stepAllBooks(
        centers,
        act,
        hoverRef.current,
        dt,
        reduced,
        darkBlend >= 0.5
      );
      syncShelfSlotAO(rigs, mode);

      const curW = wrap.getBoundingClientRect().width || initW;
      const targetCamX = curW < 600 ? (centers[act] ?? 0) * 0.16 : 0;
      const maxDelta = Math.max(
        bookDelta,
        themeDelta,
        stepCameraX(targetCamX, dt, reduced)
      );

      camera.position.set(camXSpring.pos, targetLookY + 0.22, camDist);
      camera.lookAt(camXSpring.pos, targetLookY, 0.08);
      renderer.render(scene, camera);
      renderCount += 1;

      const settled = maxDelta <= 0.0008;
      if (settled && restHitDirty) {
        restHitDirty = false;
        updateHitTargetsFromRest();
      }
      reconcilePointerAfterFrame(settled);
      if (!settled && inView && docVisible && rafId === 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const detachPointers = attachShelfPointerHandlers({
      activeRef,
      bookCount: books.length,
      hoverRef,
      onSelectRef,
      pickAtPoint,
      pointerMovedSinceSelectRef,
      pointerPosRef,
      scheduleRender,
      setCursor,
      wrap,
    });

    const onContextLost = (event: Event) => {
      event.preventDefault();
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onContextRestored = () => {
      if (disposedRef.current) {
        return;
      }
      envHandle.dispose();
      envHandle = createStudioEnvironmentHandle(renderer, mode);
      syncLightingThemeBlend({
        darkBlend,
        envMaterials,
        envTex: envHandle.texture,
        lights,
        mode,
        scene,
      });
      scheduleRender();
    };

    canvas.addEventListener("webglcontextlost", onContextLost);
    canvas.addEventListener("webglcontextrestored", onContextRestored);

    const resizeObserver = observeContainerResize(
      wrap,
      disposedRef,
      (nextW, nextH) => {
        renderer.setPixelRatio(computeBudgetDpr(nextW, nextH, mode));
        renderer.setSize(nextW, nextH, false);
        syncCameraFraming(nextW, nextH);
        updateHitTargetsFromRest();
        scheduleRender();
      }
    );

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const [entry] = entries;
          if (!entry || disposedRef.current) {
            return;
          }
          inView = entry.isIntersecting;
          if (inView) {
            resumeIfNeeded();
          } else {
            pauseLoop();
          }
        },
        { rootMargin: "360px 0px" }
      );
      intersectionObserver.observe(wrap);
    }

    const onVisibilityChange = () => {
      docVisible = document.visibilityState !== "hidden";
      if (docVisible) {
        resumeIfNeeded();
      } else {
        pauseLoop();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const themeObserver = new MutationObserver(() => {
      darkTarget = isDarkMode() ? 1 : 0;
      scheduleRender();
    });
    themeObserver.observe(document.documentElement, {
      attributeFilter: ["class"],
      attributes: true,
    });

    const dbgWindow = window as unknown as Record<string, unknown>;
    dbgWindow.__READING_SHELF_DEBUG__ = () => ({
      activeIndex: activeRef.current,
      calls: renderer.info.render.calls,
      cursor: wrap.dataset.cursor ?? "default",
      geometries: renderer.info.memory.geometries,
      getBookClientPoint: (
        index: number,
        surface: "spine" | "left" | "right" | "cover" = "spine"
      ) =>
        rigs[index]
          ? projectBookSurfaceClientPoint({
              camera,
              rig: rigs[index],
              surface,
              wrap,
            })
          : null,
      hoverIndex: hoverRef.current,
      isIdle: rafId === 0,
      mode,
      renderCount,
      textures: renderer.info.memory.textures,
      triangles: renderer.info.render.triangles,
    });

    setReady(true);
    tick(performance.now());
    updateHitTargetsFromRest();

    return () => {
      disposedRef.current = true;
      syncActiveRef.current = () => undefined;
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      detachPointers();
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      themeObserver.disconnect();
      for (const rig of rigs) {
        disposeObjectTree(rig.group);
        disposeObjectTree(rig.shadowMesh);
      }
      disposeSharedBookAssets(shared);
      envHandle.dispose();
      renderer.dispose();
      dbgWindow.__READING_SHELF_DEBUG__ = undefined;
    };
  }, [books, onFallback, shouldBoot]);

  return (
    <div
      className="rs26-stage-3d"
      data-lookdev={lookdevMode}
      data-ready={ready ? "true" : "false"}
      data-testid="shelf-row"
      ref={wrapRef}
    >
      <div
        aria-hidden="true"
        className="rs26-ledge rs26-ledge-3d"
        style={{ top: `${ledgeTopPct.toFixed(2)}%` }}
      />
      <canvas
        className="rs26-canvas-3d"
        data-testid="shelf-canvas-3d"
        ref={canvasRef}
      />
      <div className="rs26-hit-layer">
        {books.map((book, index) => (
          <ShelfHitButton
            book={book}
            box={
              hitBoxes[index] ?? {
                heightPct: 75,
                leftPct: index * 14,
                topPct: 15,
                widthPct: 12,
              }
            }
            index={index}
            isOpen={index === activeIndex}
            key={book.id}
            onFocusIndex={onFocusIndex}
            onHoverChange={handleHoverChange}
            onSelect={onSelect}
            registerRef={registerSlotRef}
            total={books.length}
          />
        ))}
      </div>
    </div>
  );
}
