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
import type { WalletCardRig } from "./wallet-deck-3d-card";
import {
  buildWalletCardRig,
  CARD_WORLD_WIDTH,
  createSharedWalletAssets,
  createWalletStudioEnvironmentHandle,
  disposeSharedWalletAssets,
  disposeWalletCardRig,
  ensureWalletCardBackTexture,
  updateAnalyticWalletShadow,
} from "./wallet-deck-3d-card";
import type { WalletMaterialKind, WalletPassItem } from "./wallet-deck-data";

const DEG_TO_RAD = Math.PI / 180;
const THEME_CROSSFADE_SEC = 0.22;

export interface CardPose {
  rotX: number;
  rotY: number;
  rotZ: number;
  scale: number;
  x: number;
  y: number;
  z: number;
}

type WalletCursor = "default" | "grab" | "grabbing" | "pointer";

interface HitBox {
  heightPct: number;
  leftPct: number;
  topPct: number;
  widthPct: number;
  zIndex: number;
}

interface CardSpringPose {
  mass: number;
  rotX: SpringState;
  rotY: SpringState;
  rotZ: SpringState;
  scale: SpringState;
  x: SpringState;
  y: SpringState;
  z: SpringState;
}

interface WalletLighting {
  fill: THREE.DirectionalLight | null;
  hemi: THREE.HemisphereLight;
  key: THREE.DirectionalLight;
  rimLeft: THREE.DirectionalLight | null;
  rimRight: THREE.DirectionalLight;
}

interface DragState {
  active: boolean;
  basePitch: number;
  baseYaw: number;
  lastMoveTime: number;
  lastX: number;
  lastYaw: number;
  moved: boolean;
  pointerId: number;
  pointerType: string;
  railSwipe: boolean;
  startedOnHero: boolean;
  startedOnSide: number | null;
  startX: number;
  startY: number;
  velX: number;
  velYawDegPerSec: number;
}

interface WalletDebugHandle {
  getCardClientPoint: (
    index: number,
    offsetXFrac?: number
  ) => { x: number; y: number } | null;
  getStats: () => {
    activePassId: string;
    backTexturesLoaded: number;
    cursor: WalletCursor;
    drawCalls: number;
    flipped: boolean;
    framesRendered: number;
    geometries: number;
    groupSwapCount: number;
    heroPose: CardPose | null;
    hoverIndex: number | null;
    isIdle: boolean;
    layout: "rail";
    mode: LookdevMode;
    textures: number;
    triangles: number;
    webglContextCreations: number;
  };
  layout: "rail";
  mode: LookdevMode;
}

declare global {
  interface Window {
    __WALLET_DECK_DEBUG__?: WalletDebugHandle;
  }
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

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function softClampPitch(value: number, limit: number): number {
  if (Math.abs(value) <= limit) {
    return value;
  }
  const excess = Math.abs(value) - limit;
  return Math.sign(value) * (limit + (12 * excess) / (excess + 18));
}

function getMaterialMass(kind: WalletMaterialKind): number {
  if (kind === "metal") {
    return 1.65;
  }
  if (kind === "pvc") {
    return 1.15;
  }
  if (kind === "badge") {
    return 1.05;
  }
  return 0.88;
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
    let exposure = 1.02;
    if (mode === "furnace") {
      exposure = 1;
    } else if (mode === "baseline") {
      exposure = 1.04;
    }
    renderer.toneMappingExposure = exposure;
    return renderer;
  } catch {
    return null;
  }
}

function createWalletLighting(
  scene: THREE.Scene,
  mode: LookdevMode
): WalletLighting {
  if (mode === "baseline") {
    const hemi = new THREE.HemisphereLight(0xff_fc_f6, 0xc4_be_b6, 1.15);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xff_fb_f2, 1.42);
    key.position.set(-3.8, 5.2, 6.4);
    scene.add(key);

    const fill = new THREE.DirectionalLight(0xee_f4_ff, 0.62);
    fill.position.set(4.6, 2.4, 4.8);
    scene.add(fill);

    const rimRight = new THREE.DirectionalLight(0xdc_e8_ff, 0.82);
    rimRight.position.set(4.2, 3.6, -4.4);
    scene.add(rimRight);

    const rimLeft = new THREE.DirectionalLight(0xe6_ee_ff, 0.56);
    rimLeft.position.set(-4.4, 2.8, -4.2);
    scene.add(rimLeft);

    return { fill, hemi, key, rimLeft, rimRight };
  }

  const hemi = new THREE.HemisphereLight(0xff_ff_ff, 0xd8_d4_ce, 0.92);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xff_fb_f2, 1.38);
  key.position.set(-3.8, 5.4, 6.6);
  scene.add(key);

  const rimRight = new THREE.DirectionalLight(0xdc_e8_ff, 0.88);
  rimRight.position.set(4.4, 3.6, -4.6);
  scene.add(rimRight);

  return { fill: null, hemi, key, rimLeft: null, rimRight };
}

function syncLightingThemeBlend(options: {
  darkBlend: number;
  envMaterials: readonly THREE.MeshStandardMaterial[];
  envTex: THREE.Texture;
  lights: WalletLighting;
  mode: LookdevMode;
  scene: THREE.Scene;
}): void {
  const { darkBlend, envMaterials, envTex, lights, mode, scene } = options;

  if (mode === "furnace") {
    lights.hemi.intensity = 0;
    lights.key.intensity = 0;
    lights.rimRight.intensity = 0;
    syncMaterialsEnv(envMaterials, scene, envTex, 1, mode);
    return;
  }

  if (mode === "baseline") {
    lights.hemi.intensity = lerp(1.12, 1.2, darkBlend);
    lights.key.intensity = lerp(1.38, 1.52, darkBlend);
    if (lights.fill) {
      lights.fill.intensity = lerp(0.58, 0.72, darkBlend);
    }
    lights.rimRight.intensity = lerp(0.76, 1.24, darkBlend);
    if (lights.rimLeft) {
      lights.rimLeft.intensity = lerp(0.44, 1.02, darkBlend);
    }
    syncMaterialsEnv(
      envMaterials,
      scene,
      envTex,
      lerp(0.62, 0.85, darkBlend),
      "baseline"
    );
    return;
  }

  lights.hemi.intensity = lerp(1.12, 0.86, darkBlend);
  lights.key.intensity = lerp(1.54, 1.46, darkBlend);
  lights.rimRight.intensity = lerp(0.72, 1.16, darkBlend);
  syncMaterialsEnv(
    envMaterials,
    scene,
    envTex,
    lerp(0.96, 1.04, darkBlend),
    mode
  );
}

// ── Horizontal Archive Rail (ReadingShelf-Symmetric Single-Row Coverflow) ────

function computeRailRawX(
  index: number,
  activeIndex: number,
  count: number
): number {
  const delta = index - activeIndex;
  if (delta === 0) {
    return 0;
  }
  const sign = Math.sign(delta);
  const absDelta = Math.abs(delta);
  const firstGap = count <= 5 ? 1.48 : 1.38;
  const step = count <= 5 ? 0.62 : 0.39;
  return sign * (firstGap + (absDelta - 1) * step);
}

function getHeroBaseRestAngles(compact: boolean): {
  pitchDeg: number;
  yawDeg: number;
} {
  return compact ? { pitchDeg: 4, yawDeg: -5 } : { pitchDeg: 3.5, yawDeg: -7 };
}

function resolveTurnDeg(flipped: boolean, flipHalfTurns?: number): number {
  if (flipHalfTurns !== undefined) {
    return flipHalfTurns * 180;
  }
  return flipped ? 180 : 0;
}

function computeCompactRailPose(options: {
  activeIndex: number;
  count: number;
  flipped: boolean;
  flipHalfTurns?: number;
  heroPitchOffset: number;
  heroYawOffset: number;
  index: number;
  isHovered: boolean;
  pressDepth?: number;
}): CardPose {
  const {
    activeIndex,
    count,
    flipped,
    flipHalfTurns,
    heroPitchOffset,
    heroYawOffset,
    index,
    isHovered,
    pressDepth = 0,
  } = options;
  const delta = index - activeIndex;
  if (delta === 0) {
    const turnDeg = resolveTurnDeg(flipped, flipHalfTurns);
    return {
      rotX: (4 + heroPitchOffset) * DEG_TO_RAD,
      rotY: (turnDeg - 5 + heroYawOffset) * DEG_TO_RAD,
      rotZ: 0,
      scale: 0.92 * (1 - 0.015 * pressDepth),
      x: 0,
      y: 0.52,
      z: 0.76 - 0.018 * pressDepth,
    };
  }

  const others = Math.max(1, count - 1);
  const slot = index < activeIndex ? index : index - 1;
  const maxHalfSpan = count <= 5 ? 0.86 : 1.08;
  const x = others <= 1 ? 0 : (slot / (others - 1) - 0.5) * 2 * maxHalfSpan;
  const sign = Math.sign(delta);
  const absDelta = Math.abs(delta);
  const baseYawDeg = -sign * Math.min(38, 28 + (absDelta - 1) * 1.5);
  const yawDeg = isHovered ? baseYawDeg * 0.68 : baseYawDeg;

  return {
    rotX: -6 * DEG_TO_RAD,
    rotY: yawDeg * DEG_TO_RAD,
    rotZ: 0,
    scale: count <= 5 ? 0.62 : 0.54,
    x,
    y: isHovered ? -0.8 : -0.94,
    z: -0.18 - absDelta * 0.06 + (isHovered ? 0.14 : 0),
  };
}

function computeDesktopRailPose(options: {
  activeIndex: number;
  count: number;
  flipped: boolean;
  flipHalfTurns?: number;
  heroPitchOffset: number;
  heroYawOffset: number;
  index: number;
  isHovered: boolean;
  pressDepth?: number;
}): CardPose {
  const {
    activeIndex,
    count,
    flipped,
    flipHalfTurns,
    heroPitchOffset,
    heroYawOffset,
    index,
    isHovered,
    pressDepth = 0,
  } = options;
  const firstRaw = computeRailRawX(0, activeIndex, count);
  const lastRaw = computeRailRawX(count - 1, activeIndex, count);
  const centerShift = -(firstRaw + lastRaw) * 0.5;
  const x = computeRailRawX(index, activeIndex, count) + centerShift;
  const delta = index - activeIndex;

  if (delta === 0) {
    const turnDeg = resolveTurnDeg(flipped, flipHalfTurns);
    return {
      rotX: (3.5 + heroPitchOffset) * DEG_TO_RAD,
      rotY: (turnDeg - 7 + heroYawOffset) * DEG_TO_RAD,
      rotZ: 0,
      scale: 1.06 * (1 - 0.015 * pressDepth),
      x,
      y: 0.04,
      z: 0.88 - 0.018 * pressDepth,
    };
  }

  const sign = Math.sign(delta);
  const absDelta = Math.abs(delta);
  const baseYawDeg = -sign * Math.min(44, 30 + (absDelta - 1) * 3.5);
  const yawDeg = isHovered ? baseYawDeg * 0.66 : baseYawDeg;

  return {
    rotX: -3 * DEG_TO_RAD,
    rotY: yawDeg * DEG_TO_RAD,
    rotZ: 0,
    scale: Math.max(0.76, 0.9 - absDelta * 0.022),
    x,
    y: isHovered ? 0.18 : -0.02,
    z: 0.1 - absDelta * 0.12 + (isHovered ? 0.16 : 0),
  };
}

export function computeRailCardPose(options: {
  activeIndex: number;
  compact: boolean;
  count: number;
  flipped: boolean;
  flipHalfTurns?: number;
  heroPitchOffset: number;
  heroYawOffset: number;
  index: number;
  isHovered: boolean;
  pressDepth?: number;
}): CardPose {
  if (options.compact) {
    return computeCompactRailPose(options);
  }
  return computeDesktopRailPose(options);
}

function applyRailCamera(options: {
  camera: THREE.PerspectiveCamera;
  compact: boolean;
  fovDeg: number;
  height: number;
  width: number;
}): void {
  const { camera, compact, fovDeg, height, width } = options;
  const aspect = Math.max(0.55, width / Math.max(1, height));
  const tanHalfV = Math.tan(fovDeg * 0.5 * DEG_TO_RAD);
  const tanHalfH = tanHalfV * aspect;

  const reqW = compact ? 3.35 : 7.45;
  const reqH = compact ? 3.62 : 2.85;
  const distPad = compact ? 0.36 : 0.4;
  const posY = compact ? 0.04 : 0.05;
  const lookY = compact ? -0.06 : 0;
  const dist = Math.max(reqW / (2 * tanHalfH), reqH / (2 * tanHalfV)) + distPad;

  camera.fov = fovDeg;
  camera.aspect = aspect;
  camera.filmOffset = 0;
  camera.position.set(0, posY, dist);
  camera.lookAt(0, lookY, 0);
  camera.updateProjectionMatrix();
}

function createCardSpringPose(
  initial: CardPose,
  material: WalletMaterialKind
): CardSpringPose {
  return {
    mass: getMaterialMass(material),
    rotX: createSpringState(initial.rotX),
    rotY: createSpringState(initial.rotY),
    rotZ: createSpringState(initial.rotZ),
    scale: createSpringState(initial.scale),
    x: createSpringState(initial.x),
    y: createSpringState(initial.y),
    z: createSpringState(initial.z),
  };
}

function createWalletPickables(rigs: readonly WalletCardRig[]): {
  livePickables: PickableOBB[];
  restPickables: PickableOBB[];
} {
  const livePickables: PickableOBB[] = [];
  const restPickables: PickableOBB[] = [];
  for (const rig of rigs) {
    const halfD = Math.max(0.02, rig.depth) * 0.5;
    const localBox = new THREE.Box3(
      new THREE.Vector3(-rig.width * 0.5, -rig.height * 0.5, -halfD),
      new THREE.Vector3(rig.width * 0.5, rig.height * 0.5, halfD)
    );
    livePickables.push({ localBox, matrixWorld: rig.group.matrixWorld });
    restPickables.push({ localBox, matrixWorld: new THREE.Matrix4() });
  }
  return { livePickables, restPickables };
}

function syncWalletRestPickables(options: {
  activeIndex: number;
  compact: boolean;
  flipped: boolean;
  flipHalfTurns: number;
  restPickables: readonly PickableOBB[];
}): void {
  const { activeIndex, compact, flipped, flipHalfTurns, restPickables } =
    options;
  const count = restPickables.length;
  for (let i = 0; i < count; i += 1) {
    const pose = computeRailCardPose({
      activeIndex,
      compact,
      count,
      flipped,
      flipHalfTurns,
      heroPitchOffset: 0,
      heroYawOffset: 0,
      index: i,
      isHovered: false,
    });
    composeTransformMatrix(pose, restPickables[i].matrixWorld);
  }
}

function projectCardHitBoxFromMatrix(
  rig: WalletCardRig,
  matrixWorld: THREE.Matrix4,
  camera: THREE.PerspectiveCamera,
  isHero: boolean,
  zOrder: number
): HitBox {
  const hw = rig.width * 0.5;
  const hh = rig.height * 0.5;
  const corners = [
    new THREE.Vector3(-hw, -hh, 0.02),
    new THREE.Vector3(hw, -hh, 0.02),
    new THREE.Vector3(-hw, hh, 0.02),
    new THREE.Vector3(hw, hh, 0.02),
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

  const leftPct = clamp((minX + 1) * 50, 0, 96);
  const rightPct = clamp((maxX + 1) * 50, 0, 100);
  const topPct = clamp((1 - maxY) * 50, 0, 96);
  const bottomPct = clamp((1 - minY) * 50, 0, 100);

  return {
    heightPct: clamp(bottomPct - topPct, isHero ? 22 : 10, 96),
    leftPct,
    topPct,
    widthPct: clamp(rightPct - leftPct, isHero ? 20 : 6, 96),
    zIndex: isHero ? 60 : zOrder,
  };
}

function defaultHitBoxes(
  passes: readonly WalletPassItem[],
  activeIndex: number
): HitBox[] {
  const n = Math.max(1, passes.length);
  const step = 80 / n;
  return passes.map((_, index) => ({
    heightPct: index === activeIndex ? 62 : 48,
    leftPct: 10 + index * step,
    topPct: index === activeIndex ? 19 : 26,
    widthPct: Math.max(8, step),
    zIndex: index === activeIndex ? 60 : 2 + index,
  }));
}

function projectCardClientPoint(options: {
  camera: THREE.PerspectiveCamera;
  offsetXFrac: number;
  rig: WalletCardRig;
  wrap: HTMLDivElement;
}): { x: number; y: number } {
  const { camera, offsetXFrac, rig, wrap } = options;
  const pt = new THREE.Vector3(rig.width * 0.5 * offsetXFrac, 0, 0.02);
  rig.group.updateWorldMatrix(true, false);
  pt.applyMatrix4(rig.group.matrixWorld).project(camera);
  const rect = wrap.getBoundingClientRect();
  return {
    x: rect.left + (pt.x + 1) * 0.5 * rect.width,
    y: rect.top + (1 - pt.y) * 0.5 * rect.height,
  };
}

function projectCardClientBounds(options: {
  camera: THREE.PerspectiveCamera;
  rig: WalletCardRig;
  wrap: HTMLDivElement;
}): { bottom: number; left: number; right: number; top: number } {
  const { camera, rig, wrap } = options;
  const hw = rig.width * 0.5;
  const hh = rig.height * 0.5;
  const rect = wrap.getBoundingClientRect();
  rig.group.updateWorldMatrix(true, false);
  const corners = [
    new THREE.Vector3(-hw, -hh, 0),
    new THREE.Vector3(hw, -hh, 0),
    new THREE.Vector3(-hw, hh, 0),
    new THREE.Vector3(hw, hh, 0),
  ];

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const pt of corners) {
    pt.applyMatrix4(rig.group.matrixWorld).project(camera);
    const sx = rect.left + (pt.x + 1) * 0.5 * rect.width;
    const sy = rect.top + (1 - pt.y) * 0.5 * rect.height;
    if (sx < minX) {
      minX = sx;
    }
    if (sx > maxX) {
      maxX = sx;
    }
    if (sy < minY) {
      minY = sy;
    }
    if (sy > maxY) {
      maxY = sy;
    }
  }
  return { bottom: maxY, left: minX, right: maxX, top: minY };
}

function getShadowOpacity(isHero: boolean, dark: boolean): number {
  if (isHero) {
    return dark ? 0.58 : 0.34;
  }
  return dark ? 0.48 : 0.25;
}

function resolveHalfTurnsAfterDrag(
  currentHalfTurns: number,
  yawOffsetDeg: number,
  velYawDegPerSec: number,
  mode: LookdevMode
): number {
  const inertia =
    mode === "baseline" ? 0 : clamp(velYawDegPerSec * 0.16, -200, 200);
  const totalYaw = currentHalfTurns * 180 + yawOffsetDeg + inertia;
  return Math.round(totalYaw / 180);
}

interface StagePointerBindings {
  activeRef: { current: number };
  dragRef: { current: DragState | null };
  ensureHeroBackReady: () => void;
  flippedRef: { current: boolean };
  flipTurnRef: { current: number };
  getCardCount: () => number;
  getHeroBounds: () => {
    bottom: number;
    left: number;
    right: number;
    top: number;
  } | null;
  heroPitchOffsetRef: { current: number };
  heroYawOffsetRef: { current: number };
  hoverStackRef: { current: number | null };
  mode: LookdevMode;
  onFlippedRef: { current: (next: boolean) => void };
  onReleaseYawVelocity: (velRadPerSec: number) => void;
  onSelectRef: { current: (index: number) => void };
  pickAtPoint: (
    clientX: number,
    clientY: number,
    allowHoverLock: boolean
  ) => { liveHit: number | null; stableHover: number | null };
  pointerMovedSinceSelectRef: { current: boolean };
  pointerPosRef: { current: { x: number; y: number } | null };
  pressDepthRef: { current: number };
  scheduleRender: () => void;
  setCursor: (cursor: WalletCursor) => void;
  setDragging: (next: boolean) => void;
  wrap: HTMLDivElement;
}

function applyHeroHoverParallax(
  b: StagePointerBindings,
  clientX: number,
  clientY: number
): void {
  if (prefersReducedMotion()) {
    return;
  }
  const bounds = b.getHeroBounds();
  if (!bounds || bounds.right - bounds.left < 24) {
    return;
  }
  const cx = (bounds.left + bounds.right) * 0.5;
  const cy = (bounds.top + bounds.bottom) * 0.5;
  const halfW = Math.max(20, (bounds.right - bounds.left) * 0.5);
  const halfH = Math.max(20, (bounds.bottom - bounds.top) * 0.5);

  const rawX = clamp((clientX - cx) / halfW, -1.25, 1.25);
  const rawY = clamp((clientY - cy) / halfH, -1.25, 1.25);
  const deadband = 0.025;
  const nx = Math.abs(rawX) < deadband ? 0 : rawX;
  const ny = Math.abs(rawY) < deadband ? 0 : rawY;

  b.heroYawOffsetRef.current = Math.tanh(nx * 1.15) * 6.8;
  b.heroPitchOffsetRef.current = Math.tanh(ny * 1.15) * 4.2;
  b.scheduleRender();
}

function clearHeroParallax(b: StagePointerBindings): boolean {
  if (b.heroYawOffsetRef.current === 0 && b.heroPitchOffsetRef.current === 0) {
    return false;
  }
  b.heroYawOffsetRef.current = 0;
  b.heroPitchOffsetRef.current = 0;
  return true;
}

function attachStagePointerHandlers(b: StagePointerBindings): () => void {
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

  const updateRailSwipeMove = (
    drag: DragState,
    event: PointerEvent,
    dx: number,
    dy: number
  ) => {
    if (!drag.railSwipe) {
      if (Math.hypot(dx, dy) < 10) {
        return;
      }
      if (Math.abs(dx) > Math.abs(dy) * 1.15) {
        drag.railSwipe = true;
        drag.moved = true;
        tryCapture(event.pointerId);
      } else {
        b.dragRef.current = null;
        return;
      }
    }
    const now = performance.now();
    const dtSec = Math.max(0.004, (now - drag.lastMoveTime) / 1000);
    const instVelX = (event.clientX - drag.lastX) / dtSec;
    drag.velX = drag.velX * 0.35 + instVelX * 0.65;
    drag.lastX = event.clientX;
    drag.lastMoveTime = now;
  };

  const updateDragMove = (drag: DragState, event: PointerEvent) => {
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.startedOnHero) {
      if (drag.pointerType !== "mouse") {
        updateRailSwipeMove(drag, event, dx, dy);
        return;
      }
      if (Math.hypot(dx, dy) >= 10) {
        drag.moved = true;
      }
      return;
    }

    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 6) {
        return;
      }
      if (drag.pointerType !== "mouse" && Math.abs(dy) > Math.abs(dx) * 1.2) {
        b.pressDepthRef.current = 0;
        b.dragRef.current = null;
        b.scheduleRender();
        return;
      }
      drag.moved = true;
      b.pressDepthRef.current = 0;
      b.ensureHeroBackReady();
      b.setDragging(true);
      b.setCursor("grabbing");
      tryCapture(event.pointerId);
    }

    const scaleDeg = 220 / Math.max(240, b.wrap.clientWidth * 0.45);
    const nextYaw = drag.baseYaw + dx * scaleDeg;
    const now = performance.now();
    const dtSec = Math.max(0.004, (now - drag.lastMoveTime) / 1000);
    const instVel = (nextYaw - drag.lastYaw) / dtSec;
    drag.velYawDegPerSec = drag.velYawDegPerSec * 0.35 + instVel * 0.65;
    drag.lastYaw = nextYaw;
    drag.lastMoveTime = now;

    b.heroYawOffsetRef.current = nextYaw;
    b.heroPitchOffsetRef.current =
      b.mode === "baseline"
        ? clamp(drag.basePitch + dy * 0.24, -34, 34)
        : softClampPitch(drag.basePitch + dy * 0.24, 26);
    b.scheduleRender();
  };

  const updatePointerHover = (event: PointerEvent) => {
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

    const { liveHit, stableHover } = b.pickAtPoint(
      event.clientX,
      event.clientY,
      true
    );
    if (stableHover !== null) {
      const hoverChanged = b.hoverStackRef.current !== stableHover;
      b.hoverStackRef.current = stableHover;
      const cleared = clearHeroParallax(b);
      b.setCursor("pointer");
      if (hoverChanged || cleared) {
        b.scheduleRender();
      }
      return;
    }

    const hoverChanged = b.hoverStackRef.current !== null;
    b.hoverStackRef.current = null;
    if (liveHit === b.activeRef.current) {
      b.setCursor("grab");
      applyHeroHoverParallax(b, event.clientX, event.clientY);
      if (hoverChanged) {
        b.scheduleRender();
      }
      return;
    }

    b.setCursor("default");
    if (clearHeroParallax(b) || hoverChanged) {
      b.scheduleRender();
    }
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }
    const isMouse = event.pointerType === "mouse";
    const { liveHit, stableHover } = b.pickAtPoint(
      event.clientX,
      event.clientY,
      isMouse
    );
    let startedOnSide: number | null = null;
    if (isMouse) {
      startedOnSide = stableHover;
    } else if (liveHit !== null && liveHit !== b.activeRef.current) {
      startedOnSide = liveHit;
    }
    const startedOnHero =
      startedOnSide === null && liveHit === b.activeRef.current;

    if (startedOnHero && !prefersReducedMotion()) {
      b.pressDepthRef.current = 1;
      b.scheduleRender();
    }

    b.dragRef.current = {
      active: true,
      basePitch: b.heroPitchOffsetRef.current,
      baseYaw: b.heroYawOffsetRef.current,
      lastMoveTime: performance.now(),
      lastX: event.clientX,
      lastYaw: b.heroYawOffsetRef.current,
      moved: false,
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      railSwipe: false,
      startedOnHero,
      startedOnSide,
      startX: event.clientX,
      startY: event.clientY,
      velX: 0,
      velYawDegPerSec: 0,
    };
  };

  const onPointerMove = (event: PointerEvent) => {
    const drag = b.dragRef.current;
    if (drag && drag.pointerId === event.pointerId) {
      updateDragMove(drag, event);
      return;
    }
    updatePointerHover(event);
  };

  const commitRailSwipeRelease = (drag: DragState, event: PointerEvent) => {
    const dx = event.clientX - drag.startX;
    const idleMs = performance.now() - drag.lastMoveTime;
    const effVelX = idleMs >= 80 ? 0 : drag.velX * (1 - idleMs / 80);
    const projected = dx + effVelX * 0.12;
    if (Math.abs(projected) < 42) {
      return;
    }
    const step = projected < 0 ? 1 : -1;
    const nextIdx = clamp(b.activeRef.current + step, 0, b.getCardCount() - 1);
    if (nextIdx !== b.activeRef.current) {
      b.onSelectRef.current(nextIdx);
    }
  };

  const commitDragRelease = (drag: DragState, event: PointerEvent) => {
    if (drag.railSwipe) {
      commitRailSwipeRelease(drag, event);
      return;
    }

    if (!drag.startedOnHero) {
      return;
    }
    const idleMs = performance.now() - drag.lastMoveTime;
    const freshness = idleMs >= 75 ? 0 : 1 - idleMs / 75;
    const effVelDeg = clamp(drag.velYawDegPerSec * freshness, -1200, 1200);
    const nextHalfTurns = resolveHalfTurnsAfterDrag(
      b.flipTurnRef.current,
      b.heroYawOffsetRef.current,
      effVelDeg,
      b.mode
    );
    const nextFlipped = Math.abs(nextHalfTurns % 2) === 1;
    b.flipTurnRef.current = nextHalfTurns;
    b.heroYawOffsetRef.current = 0;
    b.heroPitchOffsetRef.current = 0;
    if (b.mode !== "baseline" && !prefersReducedMotion()) {
      b.onReleaseYawVelocity(effVelDeg * DEG_TO_RAD * 0.45);
    }
    if (nextFlipped !== b.flippedRef.current) {
      b.onFlippedRef.current(nextFlipped);
    }
    b.setCursor("grab");
    b.scheduleRender();
  };

  const commitTapClick = (event: PointerEvent) => {
    const isMouse = event.pointerType === "mouse";
    const { liveHit, stableHover } = b.pickAtPoint(
      event.clientX,
      event.clientY,
      isMouse
    );
    let sidePick: number | null = null;
    if (isMouse) {
      sidePick = stableHover;
    } else if (liveHit !== null && liveHit !== b.activeRef.current) {
      sidePick = liveHit;
    }

    if (sidePick !== null && sidePick !== b.activeRef.current) {
      b.onSelectRef.current(sidePick);
      return;
    }
    if (liveHit === b.activeRef.current) {
      b.ensureHeroBackReady();
      const bounds = b.getHeroBounds();
      const centerX = bounds
        ? (bounds.left + bounds.right) * 0.5
        : event.clientX;
      const dir = event.clientX < centerX ? -1 : 1;
      b.flipTurnRef.current += dir;
      b.onFlippedRef.current(Math.abs(b.flipTurnRef.current % 2) === 1);
      b.scheduleRender();
    }
  };

  const finishPointer = (event: PointerEvent, cancelled: boolean) => {
    const drag = b.dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    b.dragRef.current = null;
    b.pressDepthRef.current = 0;
    b.setDragging(false);
    tryRelease(event.pointerId);

    if (cancelled) {
      b.heroYawOffsetRef.current = 0;
      b.heroPitchOffsetRef.current = 0;
      b.setCursor("default");
      b.scheduleRender();
      return;
    }

    if (drag.moved) {
      commitDragRelease(drag, event);
      return;
    }
    commitTapClick(event);
  };

  const onPointerUp = (event: PointerEvent) => finishPointer(event, false);
  const onPointerCancel = (event: PointerEvent) => finishPointer(event, true);

  const onPointerLeave = () => {
    if (b.dragRef.current?.active) {
      return;
    }
    b.pointerPosRef.current = null;
    const hoverChanged = b.hoverStackRef.current !== null;
    b.hoverStackRef.current = null;
    b.setCursor("default");
    if (clearHeroParallax(b) || hoverChanged) {
      b.scheduleRender();
    }
  };

  b.wrap.addEventListener("pointerdown", onPointerDown);
  b.wrap.addEventListener("pointermove", onPointerMove);
  b.wrap.addEventListener("pointerup", onPointerUp);
  b.wrap.addEventListener("pointercancel", onPointerCancel);
  b.wrap.addEventListener("pointerleave", onPointerLeave);

  return () => {
    b.wrap.removeEventListener("pointerdown", onPointerDown);
    b.wrap.removeEventListener("pointermove", onPointerMove);
    b.wrap.removeEventListener("pointerup", onPointerUp);
    b.wrap.removeEventListener("pointercancel", onPointerCancel);
    b.wrap.removeEventListener("pointerleave", onPointerLeave);
  };
}

const SCRATCH_EULER = new THREE.Euler();
const SCRATCH_NORMAL = new THREE.Vector3();
const SCRATCH_UP = new THREE.Vector3();

function updateBaselineCardShadow(
  rig: WalletCardRig,
  cur: CardPose,
  isHero: boolean,
  dark: boolean
): void {
  const shadowMat = rig.shadowMesh.material as THREE.MeshBasicMaterial;
  shadowMat.opacity = getShadowOpacity(isHero, dark);

  if (isHero) {
    const cosY = Math.abs(Math.cos(cur.rotY));
    const sinY = Math.abs(Math.sin(cur.rotY));
    const sinX = Math.abs(Math.sin(cur.rotX));
    const sw = rig.width * cur.scale * (0.36 + 0.78 * cosY) + 0.34;
    const sh = rig.height * cur.scale * 1.1 + 0.32;
    const backOffset =
      rig.width * cur.scale * 0.54 * sinY +
      rig.height * cur.scale * 0.54 * sinX +
      0.26;
    rig.shadowMesh.position.set(cur.x + 0.08, cur.y - 0.15, cur.z - backOffset);
    rig.shadowMesh.rotation.set(0, 0, cur.rotZ * 0.35);
    rig.shadowMesh.scale.set(sw, sh, 1);
    return;
  }

  SCRATCH_EULER.set(cur.rotX, cur.rotY, cur.rotZ);
  SCRATCH_NORMAL.set(0, 0, 1).applyEuler(SCRATCH_EULER);
  SCRATCH_UP.set(0, 1, 0).applyEuler(SCRATCH_EULER);
  const gapOffset = 0.022;
  const dropOffset = 0.016;
  rig.shadowMesh.position.set(
    cur.x - SCRATCH_NORMAL.x * gapOffset - SCRATCH_UP.x * dropOffset,
    cur.y - SCRATCH_NORMAL.y * gapOffset - SCRATCH_UP.y * dropOffset,
    cur.z - SCRATCH_NORMAL.z * gapOffset - SCRATCH_UP.z * dropOffset
  );
  rig.shadowMesh.rotation.set(cur.rotX, cur.rotY, cur.rotZ);
  rig.shadowMesh.scale.set(
    rig.width * cur.scale * 1.08,
    rig.height * cur.scale * 1.08,
    1
  );
}

function syncHeroEnvRotation(
  rig: WalletCardRig,
  isHero: boolean,
  compact: boolean,
  pose: CardPose,
  reduced: boolean
): void {
  if (rig.mode !== "v2") {
    return;
  }
  if (!isHero || reduced) {
    rig.frontMat.envMapRotation.set(0, 0, 0);
    rig.backMat.envMapRotation.set(0, 0, 0);
    rig.edgeMat.envMapRotation.set(0, 0, 0);
    return;
  }
  const rest = getHeroBaseRestAngles(compact);
  const deltaY = pose.rotY - rest.yawDeg * DEG_TO_RAD;
  const deltaX = pose.rotX - rest.pitchDeg * DEG_TO_RAD;
  // Exact 0 at rest (both front 0deg and back 180deg); smoothly glides studio strips during tilt
  const sweepY = clamp(Math.sin(deltaY) * 0.16, -0.18, 0.18);
  const sweepX = clamp(deltaX * 0.24, -0.14, 0.14);
  rig.frontMat.envMapRotation.set(sweepX, sweepY, 0);
  rig.backMat.envMapRotation.set(sweepX, sweepY, 0);
  rig.edgeMat.envMapRotation.set(sweepX * 0.6, sweepY * 0.6, 0);
}

function syncRigTransformAndShadow(
  rig: WalletCardRig,
  pose: CardPose,
  isHero: boolean,
  dark: boolean,
  compact: boolean,
  reduced: boolean
): void {
  rig.group.position.set(pose.x, pose.y, pose.z);
  rig.group.rotation.set(pose.rotX, pose.rotY, pose.rotZ);
  rig.group.scale.setScalar(pose.scale);
  syncHeroEnvRotation(rig, isHero, compact, pose, reduced);
  if (rig.mode === "baseline") {
    updateBaselineCardShadow(rig, pose, isHero, dark);
  } else if (rig.mode === "v2") {
    updateAnalyticWalletShadow({
      dark,
      isHero,
      pose,
      rig,
      scratchEuler: SCRATCH_EULER,
      scratchNormal: SCRATCH_NORMAL,
      scratchUp: SCRATCH_UP,
    });
  }
}

function stepCardPoseBaseline(options: {
  alpha: number;
  compact: boolean;
  dark: boolean;
  isHero: boolean;
  reduced: boolean;
  rig: WalletCardRig;
  spring: CardSpringPose;
  target: CardPose;
}): number {
  const { alpha, compact, dark, isHero, reduced, rig, spring, target } =
    options;
  const maxDelta = Math.max(
    Math.abs(target.x - spring.x.pos),
    Math.abs(target.y - spring.y.pos),
    Math.abs(target.z - spring.z.pos),
    Math.abs(target.rotX - spring.rotX.pos),
    Math.abs(target.rotY - spring.rotY.pos),
    Math.abs(target.rotZ - spring.rotZ.pos),
    Math.abs(target.scale - spring.scale.pos)
  );
  spring.x.pos += (target.x - spring.x.pos) * alpha;
  spring.y.pos += (target.y - spring.y.pos) * alpha;
  spring.z.pos += (target.z - spring.z.pos) * alpha;
  spring.rotX.pos += (target.rotX - spring.rotX.pos) * alpha;
  spring.rotY.pos += (target.rotY - spring.rotY.pos) * alpha;
  spring.rotZ.pos += (target.rotZ - spring.rotZ.pos) * alpha;
  spring.scale.pos += (target.scale - spring.scale.pos) * alpha;

  syncRigTransformAndShadow(
    rig,
    {
      rotX: spring.rotX.pos,
      rotY: spring.rotY.pos,
      rotZ: spring.rotZ.pos,
      scale: spring.scale.pos,
      x: spring.x.pos,
      y: spring.y.pos,
      z: spring.z.pos,
    },
    isHero,
    dark,
    compact,
    reduced
  );
  return maxDelta;
}

function stepCardPoseSpring(options: {
  compact: boolean;
  dark: boolean;
  dragging: boolean;
  dt: number;
  isHero: boolean;
  reduced: boolean;
  rig: WalletCardRig;
  spring: CardSpringPose;
  target: CardPose;
}): number {
  const { compact, dark, dragging, dt, isHero, reduced, rig, spring, target } =
    options;

  if (reduced) {
    snapSpring(spring.x, target.x);
    snapSpring(spring.y, target.y);
    snapSpring(spring.z, target.z);
    snapSpring(spring.rotX, target.rotX);
    snapSpring(spring.rotY, target.rotY);
    snapSpring(spring.rotZ, target.rotZ);
    snapSpring(spring.scale, target.scale);
    syncRigTransformAndShadow(rig, target, isHero, dark, compact, true);
    return 0;
  }

  const isHeroDrag = isHero && dragging;
  const mass = isHeroDrag ? 0.65 : spring.mass;
  const posResp = isHeroDrag ? 0.14 : 0.34;
  let zResp = 0.36;
  if (isHeroDrag) {
    zResp = 0.14;
  } else if (isHero) {
    zResp = 0.28;
  }
  const rotResp = isHeroDrag ? 0.14 : 0.36;
  const posZeta = isHeroDrag ? 0.94 : 0.87;
  let rotZeta = isHero ? 0.78 : 0.88;
  if (isHeroDrag) {
    rotZeta = 0.92;
  }

  const maxDelta = Math.max(
    stepSpringDHO(spring.x, target.x, posResp, posZeta, mass, dt),
    stepSpringDHO(spring.y, target.y, posResp, posZeta, mass, dt),
    stepSpringDHO(spring.z, target.z, zResp, posZeta, mass, dt),
    stepSpringDHO(spring.rotX, target.rotX, rotResp, rotZeta, mass, dt),
    stepSpringDHO(spring.rotY, target.rotY, rotResp, rotZeta, mass, dt),
    stepSpringDHO(spring.rotZ, target.rotZ, rotResp, posZeta, mass, dt),
    stepSpringDHO(spring.scale, target.scale, posResp, posZeta, mass, dt)
  );

  // Parabolic Z-lift + subtle scale & velocity roll-bank strictly during mid-turn (exact 0 at rest)
  let renderZ = spring.z.pos;
  let renderScale = spring.scale.pos;
  let renderRotZ = spring.rotZ.pos;
  if (isHero && rig.mode === "v2") {
    const restYawRad = getHeroBaseRestAngles(compact).yawDeg * DEG_TO_RAD;
    const sinTurn = Math.abs(Math.sin(spring.rotY.pos - restYawRad));
    renderZ += 0.2 * sinTurn;
    renderScale *= 1 + 0.02 * sinTurn;
    renderRotZ += clamp(spring.rotY.vel * -0.012, -0.08, 0.08) * sinTurn;
  }

  syncRigTransformAndShadow(
    rig,
    {
      rotX: spring.rotX.pos,
      rotY: spring.rotY.pos,
      rotZ: renderRotZ,
      scale: renderScale,
      x: spring.x.pos,
      y: spring.y.pos,
      z: renderZ,
    },
    isHero,
    dark,
    compact,
    false
  );
  return maxDelta;
}

function stepAllWalletRigs(options: {
  activeIndex: number;
  compact: boolean;
  dark: boolean;
  dragging: boolean;
  dt: number;
  flipped: boolean;
  flipHalfTurns: number;
  heroPitchOffset: number;
  heroYawOffset: number;
  hoverIndex: number | null;
  mode: LookdevMode;
  pressDepth: number;
  reduced: boolean;
  rigs: readonly WalletCardRig[];
  springs: CardSpringPose[];
}): number {
  const baselineSpeed = options.dragging ? 18 : 10.5;
  const baselineAlpha = options.reduced
    ? 1
    : 1 - Math.exp(-baselineSpeed * options.dt);

  let maxDelta = 0;
  for (let i = 0; i < options.rigs.length; i += 1) {
    const target = computeRailCardPose({
      activeIndex: options.activeIndex,
      compact: options.compact,
      count: options.rigs.length,
      flipped: options.flipped,
      flipHalfTurns: options.flipHalfTurns,
      heroPitchOffset: options.heroPitchOffset,
      heroYawOffset: options.heroYawOffset,
      index: i,
      isHovered: options.hoverIndex === i,
      pressDepth: i === options.activeIndex ? options.pressDepth : 0,
    });
    const isHero = i === options.activeIndex;
    const delta =
      options.mode === "baseline"
        ? stepCardPoseBaseline({
            alpha: baselineAlpha,
            compact: options.compact,
            dark: options.dark,
            isHero,
            reduced: options.reduced,
            rig: options.rigs[i],
            spring: options.springs[i],
            target,
          })
        : stepCardPoseSpring({
            compact: options.compact,
            dark: options.dark,
            dragging: options.dragging,
            dt: options.dt,
            isHero,
            reduced: options.reduced,
            rig: options.rigs[i],
            spring: options.springs[i],
            target,
          });
    if (delta > maxDelta) {
      maxDelta = delta;
    }
  }
  return maxDelta;
}

interface WalletHitButtonProps {
  box: HitBox;
  flipped: boolean;
  index: number;
  isHero: boolean;
  onFocusIndex: (index: number) => void;
  onHoverChange: (index: number | null) => void;
  onSelect: (index: number) => void;
  onToggleFlip: () => void;
  pass: WalletPassItem;
  registerRef: (index: number, el: HTMLButtonElement | null) => void;
  total: number;
}

function WalletHitButton({
  box,
  flipped,
  index,
  isHero,
  onFocusIndex,
  onHoverChange,
  onSelect,
  onToggleFlip,
  pass,
  registerRef,
  total,
}: WalletHitButtonProps) {
  const handleClick = useCallback(() => {
    if (isHero) {
      onToggleFlip();
      return;
    }
    onSelect(index);
  }, [index, isHero, onSelect, onToggleFlip]);

  const handleEnter = useCallback(() => {
    if (!isHero) {
      onHoverChange(index);
    }
  }, [index, isHero, onHoverChange]);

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
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault();
        onFocusIndex((index - 1 + total) % total);
      } else if (event.key === "ArrowRight" || event.key === "ArrowDown") {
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
        isHero
          ? `${pass.title} (${pass.date}) — 현재 꺼낸 패스 (${flipped ? "뒷면" : "앞면"}), 누르면 뒤집기`
          : `${pass.title} (${pass.date}) — 지갑에서 꺼내기`
      }
      aria-pressed={isHero}
      className={isHero ? "wd26-hit-btn wd26-hit-hero" : "wd26-hit-btn"}
      data-active={isHero ? "true" : "false"}
      data-pass-id={pass.id}
      data-testid={`wallet-pass-${pass.id}`}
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
        zIndex: box.zIndex,
      }}
      tabIndex={isHero ? 0 : -1}
      type="button"
    />
  );
}

export interface WalletDeckStage3DProps {
  activeIndex: number;
  flipped: boolean;
  onFallback: () => void;
  onFlippedChange: (nextFlipped: boolean) => void;
  onFocusIndex: (index: number) => void;
  onSelect: (index: number) => void;
  onToggleFlip: () => void;
  passes: readonly WalletPassItem[];
  registerSlotRef: (index: number, el: HTMLButtonElement | null) => void;
}

interface WalletEngineController {
  currentPasses: readonly WalletPassItem[];
  ensureHeroBackReady: () => void;
  swapPasses: (nextPasses: readonly WalletPassItem[]) => void;
  syncRestHitTargets: () => void;
  wake: () => void;
}

function observeResize(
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
      Math.max(260, Math.round(entry.contentRect.height))
    );
  });
  ro.observe(wrap);
  return ro;
}

export function WalletDeckStage3D({
  activeIndex,
  flipped,
  onFallback,
  onFlippedChange,
  onFocusIndex,
  onSelect,
  onToggleFlip,
  passes,
  registerSlotRef,
}: WalletDeckStage3DProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<WalletEngineController | null>(null);

  const passesRef = useRef(passes);
  const activeRef = useRef(activeIndex);
  const flippedRef = useRef(flipped);
  const flipTurnRef = useRef(flipped ? 1 : 0);
  const onFallbackRef = useRef(onFallback);
  const onFlippedRef = useRef(onFlippedChange);
  const onSelectRef = useRef(onSelect);
  const hoverStackRef = useRef<number | null>(null);
  const heroYawOffsetRef = useRef(0);
  const heroPitchOffsetRef = useRef(0);
  const pressDepthRef = useRef(0);
  const dragRef = useRef<DragState | null>(null);
  const pointerPosRef = useRef<{ x: number; y: number } | null>(null);
  const pointerMovedSinceSelectRef = useRef<boolean>(true);

  const [hitBoxes, setHitBoxes] = useState<HitBox[]>(() =>
    defaultHitBoxes(passes, activeIndex)
  );
  const [dragging, setDragging] = useState(false);
  const [ready, setReady] = useState(false);
  const [lookdevMode, setLookdevMode] = useState<LookdevMode>("v2");
  const [shouldBoot, setShouldBoot] = useState(
    () => typeof IntersectionObserver === "undefined"
  );

  passesRef.current = passes;
  onFallbackRef.current = onFallback;
  onFlippedRef.current = onFlippedChange;
  onSelectRef.current = onSelect;

  const handleHoverChange = useCallback((idx: number | null) => {
    hoverStackRef.current = idx;
    engineRef.current?.wake();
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
    hoverStackRef.current = null;
    heroYawOffsetRef.current = 0;
    heroPitchOffsetRef.current = 0;
    pressDepthRef.current = 0;
    pointerMovedSinceSelectRef.current = false;
    engineRef.current?.ensureHeroBackReady();
    engineRef.current?.syncRestHitTargets();
    engineRef.current?.wake();
  }, [activeIndex]);

  useEffect(() => {
    flippedRef.current = flipped;
    const parityFlipped = Math.abs(flipTurnRef.current % 2) === 1;
    if (parityFlipped !== flipped) {
      flipTurnRef.current += 1;
    }
    if (flipped) {
      engineRef.current?.ensureHeroBackReady();
    }
    engineRef.current?.syncRestHitTargets();
    engineRef.current?.wake();
  }, [flipped]);

  // Persistent single WebGL2 renderer & HDR PMREM across group switches
  useEffect(() => {
    if (!shouldBoot) {
      return;
    }
    hoverStackRef.current = null;
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!(wrap && canvas)) {
      return;
    }

    const mode = readLookdevMode();
    setLookdevMode(mode);

    const rect = wrap.getBoundingClientRect();
    const initW = Math.max(300, Math.round(rect.width || 800));
    const initH = Math.max(280, Math.round(rect.height || 388));
    const renderer = configureRenderer(canvas, initW, initH, mode);
    if (!renderer) {
      onFallbackRef.current();
      return;
    }

    const disposedRef: { current: boolean } = { current: false };
    const scene = new THREE.Scene();
    let envHandle = createWalletStudioEnvironmentHandle(renderer, mode);
    const lights = createWalletLighting(scene, mode);

    let compact = initW < 600;
    const resolveFov = (isCompact: boolean) => {
      if (mode === "baseline") {
        return isCompact ? 28 : 26;
      }
      return isCompact ? 22 : 18;
    };
    const camera = new THREE.PerspectiveCamera(
      resolveFov(compact),
      initW / initH,
      0.1,
      60
    );
    const maxAniso = computeEffectiveAnisotropy(renderer);
    const shared = createSharedWalletAssets(maxAniso, mode);

    let rafId = 0;
    let framesRendered = 0;
    let webglContextCreations = 1;
    let groupSwapCount = 0;
    let lastTime = performance.now();
    let inView = true;
    let docVisible =
      typeof document === "undefined" || document.visibilityState !== "hidden";
    let dirtyWhilePaused = false;

    let darkTarget = isDarkMode() ? 1 : 0;
    let darkBlend = darkTarget;

    let activePasses: readonly WalletPassItem[] = [];
    let rigs: WalletCardRig[] = [];
    let springs: CardSpringPose[] = [];
    let livePickables: PickableOBB[] = [];
    let restPickables: PickableOBB[] = [];
    let envMaterials: THREE.MeshStandardMaterial[] = [];
    let groupDisposedRef: { current: boolean } = { current: false };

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

    const setCursor = (cursor: WalletCursor) => {
      if (wrap.dataset.cursor !== cursor) {
        wrap.dataset.cursor = cursor;
      }
    };
    setCursor("default");

    const syncCamera = (w: number, h: number) => {
      compact = w < 600;
      applyRailCamera({
        camera,
        compact,
        fovDeg: resolveFov(compact),
        height: h,
        width: w,
      });
    };
    syncCamera(initW, initH);

    const updateHitTargetsFromRest = () => {
      if (rigs.length === 0) {
        return;
      }
      const clampedActive = clamp(activeRef.current, 0, rigs.length - 1);
      syncWalletRestPickables({
        activeIndex: clampedActive,
        compact,
        flipped: flippedRef.current,
        flipHalfTurns: flipTurnRef.current,
        restPickables,
      });
      camera.updateMatrixWorld();
      setHitBoxes(
        rigs.map((rig, i) => {
          const restZ = restPickables[i].matrixWorld.elements[14] ?? 0;
          const zOrder = Math.max(2, Math.round((restZ + 2.5) * 10));
          return projectCardHitBoxFromMatrix(
            rig,
            restPickables[i].matrixWorld,
            camera,
            i === clampedActive,
            zOrder
          );
        })
      );
    };

    const ensureHeroBackReady = () => {
      const rig = rigs[activeRef.current];
      if (rig && ensureWalletCardBackTexture(rig, maxAniso)) {
        scheduleRender();
      }
    };

    const clearCurrentRigs = () => {
      groupDisposedRef.current = true;
      for (const rig of rigs) {
        scene.remove(rig.group);
        scene.remove(rig.shadowMesh);
        disposeWalletCardRig(rig);
      }
      rigs = [];
      springs = [];
      livePickables = [];
      restPickables = [];
      envMaterials = [];
    };

    const mountPassesGroup = (
      nextPasses: readonly WalletPassItem[],
      isSwap: boolean
    ) => {
      if (disposedRef.current) {
        return;
      }
      clearCurrentRigs();
      if (isSwap) {
        groupSwapCount += 1;
        flipTurnRef.current = flippedRef.current ? 1 : 0;
        hoverStackRef.current = null;
        heroYawOffsetRef.current = 0;
        heroPitchOffsetRef.current = 0;
        pressDepthRef.current = 0;
        dragRef.current = null;
        setDragging(false);
      }

      activePasses = nextPasses;
      groupDisposedRef = { current: false };
      const curGroupDisposed = groupDisposedRef;
      const clampedActive = clamp(
        activeRef.current,
        0,
        Math.max(0, nextPasses.length - 1)
      );

      for (let i = 0; i < nextPasses.length; i += 1) {
        const rig = buildWalletCardRig(
          nextPasses[i],
          shared,
          envHandle.texture,
          maxAniso,
          mode,
          scheduleRender,
          curGroupDisposed,
          i === clampedActive
        );
        const initPose = computeRailCardPose({
          activeIndex: clampedActive,
          compact,
          count: nextPasses.length,
          flipped: flippedRef.current,
          flipHalfTurns: flipTurnRef.current,
          heroPitchOffset: 0,
          heroYawOffset: 0,
          index: i,
          isHovered: false,
        });
        rig.group.position.set(initPose.x, initPose.y, initPose.z);
        rig.group.rotation.set(initPose.rotX, initPose.rotY, initPose.rotZ);
        rig.group.scale.setScalar(initPose.scale);
        scene.add(rig.group);
        scene.add(rig.shadowMesh);
        rigs.push(rig);
        springs.push(createCardSpringPose(initPose, nextPasses[i].material));
      }

      ({ livePickables, restPickables } = createWalletPickables(rigs));
      envMaterials = collectSceneEnvMaterials(scene);

      syncLightingThemeBlend({
        darkBlend,
        envMaterials,
        envTex: envHandle.texture,
        lights,
        mode,
        scene,
      });

      if (engineRef.current) {
        engineRef.current.currentPasses = nextPasses;
      }
      updateHitTargetsFromRest();
      tick(performance.now());
    };

    const pickAtPoint = (
      clientX: number,
      clientY: number,
      allowHoverLock: boolean
    ): { liveHit: number | null; stableHover: number | null } => {
      if (rigs.length === 0) {
        return { liveHit: null, stableHover: null };
      }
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
        activeIndex: clamp(activeRef.current, 0, rigs.length - 1),
        currentHover: allowHoverLock ? hoverStackRef.current : null,
        liveHit,
        restHit,
      });
      return { liveHit, stableHover };
    };

    const syncPointerPostFrame = (settled: boolean) => {
      const ptr = pointerPosRef.current;
      const moved = pointerMovedSinceSelectRef.current;
      if (!ptr || dragRef.current?.active || rigs.length === 0) {
        return;
      }
      if (!(moved || settled)) {
        return;
      }
      const { liveHit, stableHover } = pickAtPoint(ptr.x, ptr.y, true);
      let nextCursor: WalletCursor = "default";
      if (stableHover !== null) {
        nextCursor = "pointer";
      } else if (liveHit === activeRef.current) {
        nextCursor = "grab";
      }
      setCursor(nextCursor);
      if (hoverStackRef.current !== stableHover) {
        hoverStackRef.current = stableHover;
        scheduleRender();
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (disposedRef.current || rigs.length === 0) {
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const reduced = prefersReducedMotion();

      let themeDelta = 0;
      if (darkBlend !== darkTarget) {
        if (reduced) {
          darkBlend = darkTarget;
        } else {
          const step = dt / THEME_CROSSFADE_SEC;
          darkBlend =
            darkBlend < darkTarget
              ? Math.min(darkTarget, darkBlend + step)
              : Math.max(darkTarget, darkBlend - step);
        }
        themeDelta = Math.abs(darkTarget - darkBlend);
        syncLightingThemeBlend({
          darkBlend,
          envMaterials,
          envTex: envHandle.texture,
          lights,
          mode,
          scene,
        });
      }

      const clampedActive = clamp(activeRef.current, 0, rigs.length - 1);
      const rigDelta = stepAllWalletRigs({
        activeIndex: clampedActive,
        compact,
        dark: darkBlend >= 0.5,
        dragging: Boolean(dragRef.current?.active),
        dt,
        flipped: flippedRef.current,
        flipHalfTurns: flipTurnRef.current,
        heroPitchOffset: heroPitchOffsetRef.current,
        heroYawOffset: heroYawOffsetRef.current,
        hoverIndex: hoverStackRef.current,
        mode,
        pressDepth: pressDepthRef.current,
        reduced,
        rigs,
        springs,
      });

      renderer.render(scene, camera);
      framesRendered += 1;

      const settled = Math.max(rigDelta, themeDelta) <= 0.0008;
      syncPointerPostFrame(settled);
      if (!settled && inView && docVisible && rafId === 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const detachPointers = attachStagePointerHandlers({
      activeRef,
      dragRef,
      ensureHeroBackReady,
      flippedRef,
      flipTurnRef,
      getCardCount: () => rigs.length,
      getHeroBounds: () => {
        const rig = rigs[activeRef.current];
        if (!rig) {
          return null;
        }
        return projectCardClientBounds({ camera, rig, wrap });
      },
      heroPitchOffsetRef,
      heroYawOffsetRef,
      hoverStackRef,
      mode,
      onFlippedRef,
      onReleaseYawVelocity: (velRadPerSec: number) => {
        const heroSpring = springs[activeRef.current];
        if (heroSpring) {
          heroSpring.rotY.vel += velRadPerSec;
        }
      },
      onSelectRef,
      pickAtPoint,
      pointerMovedSinceSelectRef,
      pointerPosRef,
      pressDepthRef,
      scheduleRender,
      setCursor,
      setDragging,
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
      webglContextCreations += 1;
      envHandle.dispose();
      envHandle = createWalletStudioEnvironmentHandle(renderer, mode);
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

    const resizeObserver = observeResize(wrap, disposedRef, (nextW, nextH) => {
      renderer.setPixelRatio(computeBudgetDpr(nextW, nextH, mode));
      renderer.setSize(nextW, nextH, false);
      syncCamera(nextW, nextH);
      updateHitTargetsFromRest();
      scheduleRender();
    });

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

    engineRef.current = {
      currentPasses: passesRef.current,
      ensureHeroBackReady,
      swapPasses: (nextPasses) => mountPassesGroup(nextPasses, true),
      syncRestHitTargets: updateHitTargetsFromRest,
      wake: scheduleRender,
    };

    window.__WALLET_DECK_DEBUG__ = {
      getCardClientPoint: (index: number, offsetXFrac = 0) =>
        rigs[index]
          ? projectCardClientPoint({
              camera,
              offsetXFrac,
              rig: rigs[index],
              wrap,
            })
          : null,
      getStats: () => {
        const heroRig = rigs[activeRef.current];
        let backTexturesLoaded = 0;
        for (const r of rigs) {
          if (r.backTexLoaded) {
            backTexturesLoaded += 1;
          }
        }
        return {
          activePassId: activePasses[activeRef.current]?.id ?? "",
          backTexturesLoaded,
          cursor:
            (wrap.dataset.cursor as WalletCursor | undefined) ?? "default",
          drawCalls: renderer.info.render.calls,
          flipped: flippedRef.current,
          framesRendered,
          geometries: renderer.info.memory.geometries,
          groupSwapCount,
          heroPose: heroRig
            ? {
                rotX: heroRig.group.rotation.x,
                rotY: heroRig.group.rotation.y,
                rotZ: heroRig.group.rotation.z,
                scale: heroRig.group.scale.x,
                x: heroRig.group.position.x,
                y: heroRig.group.position.y,
                z: heroRig.group.position.z,
              }
            : null,
          hoverIndex: hoverStackRef.current,
          isIdle: rafId === 0,
          layout: "rail",
          mode,
          textures: renderer.info.memory.textures,
          triangles: renderer.info.render.triangles,
          webglContextCreations,
        };
      },
      layout: "rail",
      mode,
    };

    if (CARD_WORLD_WIDTH > 0) {
      setReady(true);
    }
    mountPassesGroup(passesRef.current, false);

    return () => {
      disposedRef.current = true;
      engineRef.current = null;
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      detachPointers();
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      themeObserver.disconnect();
      if (window.__WALLET_DECK_DEBUG__?.mode === mode) {
        window.__WALLET_DECK_DEBUG__ = undefined;
      }
      clearCurrentRigs();
      disposeSharedWalletAssets(shared);
      envHandle.dispose();
      renderer.dispose();
    };
  }, [shouldBoot]);

  // Swap card meshes in-place on the live WebGL2 context when group tabs change
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || engine.currentPasses === passes) {
      return;
    }
    engine.swapPasses(passes);
  }, [passes]);

  return (
    <div
      className="wd26-stage-3d"
      data-dragging={dragging ? "true" : "false"}
      data-layout="rail"
      data-lookdev={lookdevMode}
      data-ready={ready ? "true" : "false"}
      data-testid="wallet-stage"
      ref={wrapRef}
    >
      <canvas
        className="wd26-canvas-3d"
        data-testid="wallet-canvas-3d"
        ref={canvasRef}
      />
      <div className="wd26-hit-layer">
        {passes.map((pass, index) => (
          <WalletHitButton
            box={
              hitBoxes[index] ?? {
                heightPct: 48,
                leftPct: 10 + index * 8,
                topPct: 26,
                widthPct: 10,
                zIndex: index + 2,
              }
            }
            flipped={flipped}
            index={index}
            isHero={index === activeIndex}
            key={pass.id}
            onFocusIndex={onFocusIndex}
            onHoverChange={handleHoverChange}
            onSelect={onSelect}
            onToggleFlip={onToggleFlip}
            pass={pass}
            registerRef={registerSlotRef}
            total={passes.length}
          />
        ))}
      </div>
    </div>
  );
}
