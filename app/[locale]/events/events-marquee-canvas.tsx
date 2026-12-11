"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

import type { EventItem } from "@/shared/events";
import type { BezierNode } from "@/shared/events-marquee";
import { EVENTS_RIBBON } from "@/shared/events-marquee";

export interface GlideRequest {
  seq: number;
  slug: string;
}

interface EventsMarqueeCanvasProps {
  activeSlug: string | null;
  allEvents: readonly EventItem[];
  events: readonly EventItem[];
  glideRequest: GlideRequest | null;
  onHeroEvent: (event: EventItem) => void;
  onHoverEvent: (event: EventItem | null) => void;
  onSelectEvent: (event: EventItem) => void;
  onWebglUnavailable: () => void;
  playing: boolean;
}

interface CardEntry {
  dimAmount: number;
  hoverAmount: number;
  inspectAmount: number;
  materials: THREE.Material[];
  mesh: THREE.Mesh;
  slug: string;
  spreadOffset: number;
}

interface MathScratch {
  camForward: THREE.Vector3;
  camRight: THREE.Vector3;
  camUp: THREE.Vector3;
  inspectPos: THREE.Vector3;
  inspectQuat: THREE.Quaternion;
  point: THREE.Vector3;
  splineQuat: THREE.Quaternion;
  tangent: THREE.Vector3;
  tempColor: THREE.Color;
  tempEuler: THREE.Euler;
}

const CARD_COUNT = EVENTS_RIBBON.count;
const HERO_U = 0.265;
const FOG_NEAR = 11.5;
const FOG_FAR = 27.5;
const FULL_WHITE = new THREE.Color(0xff_ff_ff);

function buildCurvePath(
  nodes: readonly BezierNode[]
): THREE.CurvePath<THREE.Vector3> {
  const path = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 0; i < nodes.length - 1; i += 1) {
    const curr = nodes[i];
    const next = nodes[i + 1];
    const p0 = new THREE.Vector3(...curr.position);
    const c0 = new THREE.Vector3(
      curr.position[0] + curr.handleOut[0],
      curr.position[1] + curr.handleOut[1],
      curr.position[2] + curr.handleOut[2]
    );
    const c1 = new THREE.Vector3(
      next.position[0] + next.handleIn[0],
      next.position[1] + next.handleIn[1],
      next.position[2] + next.handleIn[2]
    );
    const p1 = new THREE.Vector3(...next.position);
    path.add(new THREE.CubicBezierCurve3(p0, c0, c1, p1));
  }
  path.updateArcLengths();
  return path;
}

function readPageThemeColors(): {
  bg: THREE.Color;
  dimTint: THREE.Color;
  edge: THREE.Color;
} {
  const computed = getComputedStyle(document.body).backgroundColor;
  const bg = new THREE.Color(computed || "#f3f5f5");
  const isDark = bg.r * 0.299 + bg.g * 0.587 + bg.b * 0.114 < 0.35;

  return {
    bg,
    dimTint: new THREE.Color(isDark ? "#52525b" : "#b8babe"),
    edge: new THREE.Color(isDark ? "#27272a" : "#dcdedf"),
  };
}

function resolveViewerCursor(
  hoveredCardIndex: number | null,
  pulledCardIndex: number | null
): string {
  if (hoveredCardIndex !== null) {
    return hoveredCardIndex === pulledCardIndex ? "zoom-out" : "pointer";
  }
  return "grab";
}

function resolveTargetLift(isDirectHover: boolean, isFocused: boolean): number {
  if (isDirectHover) {
    return 1;
  }
  return isFocused ? 0.45 : 0;
}

function resolveTargetSpeedMul(
  hoveredCardIndex: number | null,
  pulledCardIndex: number | null
): number {
  if (pulledCardIndex !== null) {
    return 0;
  }
  return hoveredCardIndex === null ? 1 : EVENTS_RIBBON.hoverSpeed;
}

function computeNeighborSpread(
  index: number,
  hoveredIndex: number | null
): number {
  if (hoveredIndex === null || hoveredIndex === index) {
    return 0;
  }
  let ringDist = index - hoveredIndex;
  const half = CARD_COUNT / 2;
  if (ringDist > half) {
    ringDist -= CARD_COUNT;
  } else if (ringDist < -half) {
    ringDist += CARD_COUNT;
  }
  const abs = Math.abs(ringDist);
  if (abs === 1) {
    return Math.sign(ringDist) * 0.015;
  }
  if (abs === 2) {
    return Math.sign(ringDist) * 0.008;
  }
  if (abs === 3) {
    return Math.sign(ringDist) * 0.003;
  }
  return 0;
}

function findNearestCardForSlug(
  cards: readonly CardEntry[],
  carouselOffset: number,
  slug: string
): { cardIndex: number; delta: number } | null {
  let bestIndex = -1;
  let bestDelta = Number.POSITIVE_INFINITY;

  for (let i = 0; i < CARD_COUNT; i += 1) {
    if (cards[i]?.slug !== slug) {
      continue;
    }
    const currentU = (((i / CARD_COUNT + carouselOffset) % 1) + 1) % 1;
    let delta = HERO_U - currentU;
    if (delta > 0.5) {
      delta -= 1;
    } else if (delta < -0.5) {
      delta += 1;
    }
    if (Math.abs(delta) < Math.abs(bestDelta)) {
      bestDelta = delta;
      bestIndex = i;
    }
  }

  return bestIndex >= 0 ? { cardIndex: bestIndex, delta: bestDelta } : null;
}

function findHeroSlug(
  cards: readonly CardEntry[],
  carouselOffset: number
): string | null {
  let bestSlug: string | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < CARD_COUNT; i += 1) {
    const u = (((i / CARD_COUNT + carouselOffset) % 1) + 1) % 1;
    const dist = Math.abs(u - HERO_U);
    if (dist < bestDist) {
      bestDist = dist;
      bestSlug = cards[i]?.slug ?? null;
    }
  }
  return bestSlug;
}

function applyResponsiveViewerCamera(
  camera: THREE.PerspectiveCamera,
  aspect: number
) {
  const isPortrait = aspect < 0.95;
  const isCompactLandscape = !isPortrait && aspect < 1.5;
  const targetFov = isPortrait ? 46 : EVENTS_RIBBON.cameraFov;
  if (camera.fov !== targetFov) {
    camera.fov = targetFov;
    camera.updateProjectionMatrix();
  }
  if (isPortrait) {
    const zPos = aspect > 0.65 ? 9.6 : 10.6;
    camera.position.set(2.45, 0.35, zPos);
    camera.lookAt(2.35, -1.35, -1.6);
  } else if (isCompactLandscape) {
    camera.position.set(
      EVENTS_RIBBON.cameraPosition[0] - 0.85,
      EVENTS_RIBBON.cameraPosition[1],
      EVENTS_RIBBON.cameraPosition[2] + 0.55
    );
    camera.lookAt(
      EVENTS_RIBBON.cameraTarget[0] - 0.55,
      EVENTS_RIBBON.cameraTarget[1],
      EVENTS_RIBBON.cameraTarget[2]
    );
  } else {
    camera.position.set(...EVENTS_RIBBON.cameraPosition);
    camera.lookAt(...EVENTS_RIBBON.cameraTarget);
  }
  camera.updateMatrixWorld();
}

function updateInspectPose(
  camera: THREE.PerspectiveCamera,
  dummy: THREE.Object3D,
  scratch: MathScratch,
  aspect: number
) {
  camera.getWorldDirection(scratch.camForward);
  scratch.camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
  scratch.camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();

  const isPortrait = aspect < 0.95;
  scratch.inspectPos.copy(camera.position);
  if (isPortrait) {
    scratch.inspectPos
      .addScaledVector(scratch.camForward, aspect > 0.65 ? 5.3 : 5.1)
      .addScaledVector(scratch.camUp, aspect > 0.65 ? 0.55 : 0.85);
  } else {
    const rightOffset = aspect < 1.5 ? 0.75 : 0.95;
    scratch.inspectPos
      .addScaledVector(scratch.camForward, 5.25)
      .addScaledVector(scratch.camRight, rightOffset)
      .addScaledVector(scratch.camUp, 0.04);
  }

  dummy.position.copy(scratch.inspectPos);
  dummy.lookAt(camera.position);
  scratch.inspectQuat.copy(dummy.quaternion);
}

function applyCardPose({
  dimTint,
  entry,
  inspectAlpha,
  leanRad,
  scratch,
}: {
  dimTint: THREE.Color;
  entry: CardEntry;
  inspectAlpha: number;
  leanRad: number;
  scratch: MathScratch;
}) {
  const faceMat = entry.materials[4] as THREE.MeshBasicMaterial;
  scratch.tempColor.copy(FULL_WHITE).lerp(dimTint, entry.dimAmount);
  faceMat.color.copy(scratch.tempColor);

  const tangentYaw = Math.atan2(scratch.tangent.x, scratch.tangent.z);
  scratch.tempEuler.set(0, tangentYaw, leanRad, "YXZ");
  scratch.splineQuat.setFromEuler(scratch.tempEuler);
  scratch.point.y += entry.hoverAmount * EVENTS_RIBBON.hoverLift;

  if (inspectAlpha > 0.001) {
    entry.mesh.position
      .copy(scratch.point)
      .lerp(scratch.inspectPos, inspectAlpha);
    entry.mesh.quaternion
      .copy(scratch.splineQuat)
      .slerp(scratch.inspectQuat, inspectAlpha);
    const scale = EVENTS_RIBBON.size * (1 + inspectAlpha * 0.34);
    entry.mesh.scale.set(
      scale,
      scale,
      EVENTS_RIBBON.imageDepth * (1 + inspectAlpha * 0.6)
    );
    return;
  }

  const hoverScale = EVENTS_RIBBON.size * (1 + entry.hoverAmount * 0.045);
  entry.mesh.position.copy(scratch.point);
  entry.mesh.quaternion.copy(scratch.splineQuat);
  entry.mesh.scale.set(hoverScale, hoverScale, EVENTS_RIBBON.imageDepth);
}

function updateCardsAlongCurve({
  activeSlug,
  cards,
  carouselOffset,
  curvePath,
  dimTint,
  dt,
  hoveredCardIndex,
  leanRad,
  pulledCardIndex,
  scratch,
}: {
  activeSlug: string | null;
  cards: readonly CardEntry[];
  carouselOffset: number;
  curvePath: THREE.CurvePath<THREE.Vector3>;
  dimTint: THREE.Color;
  dt: number;
  hoveredCardIndex: number | null;
  leanRad: number;
  pulledCardIndex: number | null;
  scratch: MathScratch;
}) {
  const dampRate = 1 / Math.max(0.05, EVENTS_RIBBON.hoverDuration * 0.35);
  const hoverAlpha = 1 - Math.exp(-dt * dampRate);
  const spreadAlpha = 1 - Math.exp(-dt * 11);
  const inspectRate = 1 - Math.exp(-dt * 10);
  const partingTarget = pulledCardIndex === null ? hoveredCardIndex : null;

  for (let i = 0; i < CARD_COUNT; i += 1) {
    const entry = cards[i];
    const targetSpread = computeNeighborSpread(i, partingTarget);
    entry.spreadOffset += (targetSpread - entry.spreadOffset) * spreadAlpha;

    const rawT = i / CARD_COUNT + carouselOffset + entry.spreadOffset;
    const u = ((rawT % 1) + 1) % 1;

    curvePath.getPointAt(u, scratch.point);
    curvePath.getTangentAt(u, scratch.tangent).normalize();

    const isPulled = pulledCardIndex === i;
    const isDimmed = pulledCardIndex !== null && !isPulled;
    entry.inspectAmount +=
      ((isPulled ? 1 : 0) - entry.inspectAmount) * inspectRate;
    entry.dimAmount += ((isDimmed ? 1 : 0) - entry.dimAmount) * inspectRate;

    const isDirectHover = hoveredCardIndex === i && !isPulled;
    const isFocused =
      pulledCardIndex === null &&
      (isDirectHover ||
        (hoveredCardIndex === null && activeSlug === entry.slug));
    const targetLift = resolveTargetLift(isDirectHover, isFocused);
    entry.hoverAmount += (targetLift - entry.hoverAmount) * hoverAlpha;

    applyCardPose({
      dimTint,
      entry,
      inspectAlpha: entry.inspectAmount,
      leanRad: isPulled ? 0 : leanRad,
      scratch,
    });
  }
}

export function EventsMarqueeCanvas({
  activeSlug,
  allEvents,
  events,
  glideRequest,
  onHeroEvent,
  onHoverEvent,
  onSelectEvent,
  onWebglUnavailable,
  playing,
}: EventsMarqueeCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  const activeSlugRef = useRef(activeSlug);
  const allEventsRef = useRef(allEvents);
  const eventsRef = useRef(events);
  const playingRef = useRef(playing);
  const callbacksRef = useRef({
    onHeroEvent,
    onHoverEvent,
    onSelectEvent,
    onWebglUnavailable,
  });

  activeSlugRef.current = activeSlug;
  allEventsRef.current = allEvents;
  eventsRef.current = events;
  playingRef.current = playing;
  callbacksRef.current = {
    onHeroEvent,
    onHoverEvent,
    onSelectEvent,
    onWebglUnavailable,
  };

  const syncEventTexturesRef = useRef<
    ((visibleEvents: readonly EventItem[]) => void) | null
  >(null);
  const triggerGlideRef = useRef<((slug: string) => void) | null>(null);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) {
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.className = "events-marquee-webgl";
    container.appendChild(canvas);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: false,
        antialias: true,
        canvas,
        powerPreference: "high-performance",
      });
    } catch {
      canvas.remove();
      callbacksRef.current.onWebglUnavailable();
      return;
    }

    const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, isCoarsePointer ? 1.5 : 1.75)
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;

    const scene = new THREE.Scene();
    let palette = readPageThemeColors();
    scene.background = palette.bg;
    const distanceFog = new THREE.Fog(palette.bg, FOG_NEAR, FOG_FAR);
    scene.fog = distanceFog;

    let viewportWidth = Math.max(container.clientWidth, 1);
    let viewportHeight = Math.max(container.clientHeight, 1);
    renderer.setSize(viewportWidth, viewportHeight, false);

    const viewerCamera = new THREE.PerspectiveCamera(
      EVENTS_RIBBON.cameraFov,
      viewportWidth / viewportHeight,
      0.1,
      100
    );
    applyResponsiveViewerCamera(viewerCamera, viewportWidth / viewportHeight);

    const curvePath = buildCurvePath(EVENTS_RIBBON.nodes);
    const cardsGroup = new THREE.Group();
    scene.add(cardsGroup);

    const loadingManager = new THREE.LoadingManager(() => setReady(true));
    const readyFallbackTimer = window.setTimeout(() => setReady(true), 500);
    const textureLoader = new THREE.TextureLoader(loadingManager);
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const textureBySlug = new Map<string, THREE.Texture>();
    for (const event of allEventsRef.current) {
      const tex = textureLoader.load(event.cover);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAnisotropy;
      tex.generateMipmaps = true;
      textureBySlug.set(event.slug, tex);
    }

    const edgeMaterial = new THREE.MeshBasicMaterial({ color: palette.edge });
    const cardGeometry = new THREE.BoxGeometry(1, 1, 1);

    const cards: CardEntry[] = [];
    for (let i = 0; i < CARD_COUNT; i += 1) {
      const initialEvent =
        eventsRef.current[i % Math.max(1, eventsRef.current.length)];
      const slug = initialEvent?.slug ?? "";
      const faceMaterial = new THREE.MeshBasicMaterial({
        map: textureBySlug.get(slug) ?? null,
        toneMapped: false,
      });
      const materials: THREE.Material[] = [
        edgeMaterial,
        edgeMaterial,
        edgeMaterial,
        edgeMaterial,
        faceMaterial,
        faceMaterial,
      ];
      const mesh = new THREE.Mesh(cardGeometry, materials);
      mesh.userData = { cardIndex: i, slug };
      cardsGroup.add(mesh);
      cards.push({
        dimAmount: 0,
        hoverAmount: 0,
        inspectAmount: 0,
        materials,
        mesh,
        slug,
        spreadOffset: 0,
      });
    }

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(99, 99);
    let hoveredCardIndex: number | null = null;
    let pulledCardIndex: number | null = null;
    let lastReportedHoverSlug: string | null = null;
    let lastHeroSlug: string | null = activeSlugRef.current;

    let isDraggingCarousel = false;
    let activePointerId: number | null = null;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragLastX = 0;
    let dragLastTime = 0;
    let dragInstantVel = 0;
    let dragMoved = false;
    let carouselOffset = 0;
    let dragVelocity = 0;
    let glideTargetOffset: number | null = null;
    let userScrubCooldown = 0;
    let speedMultiplier = 1;
    let smoothedVel = 0;

    syncEventTexturesRef.current = (visibleEvents) => {
      if (visibleEvents.length === 0) {
        return;
      }
      pulledCardIndex = null;
      glideTargetOffset = null;
      for (let i = 0; i < CARD_COUNT; i += 1) {
        const entry = cards[i];
        const event = visibleEvents[i % visibleEvents.length];
        entry.slug = event.slug;
        entry.mesh.userData.slug = event.slug;
        const face = entry.materials[4] as THREE.MeshBasicMaterial;
        const nextTex = textureBySlug.get(event.slug) ?? null;
        if (face.map !== nextTex) {
          face.map = nextTex;
          face.needsUpdate = true;
        }
      }
    };

    triggerGlideRef.current = (slug) => {
      const match = findNearestCardForSlug(cards, carouselOffset, slug);
      if (!match) {
        return;
      }
      glideTargetOffset = carouselOffset + match.delta;
      dragVelocity = 0;
      lastHeroSlug = slug;
      // Preserve pull-out inspection gallery mode when stepping between events
      if (pulledCardIndex !== null) {
        pulledCardIndex = match.cardIndex;
        canvas.style.cursor = resolveViewerCursor(
          hoveredCardIndex,
          pulledCardIndex
        );
      }
    };

    function updatePointerNdc(clientX: number, clientY: number) {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        return;
      }
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    }

    function pickCard(): CardEntry | null {
      const activeMeshes = cards.map((entry) => entry.mesh);
      raycaster.setFromCamera(pointerNdc, viewerCamera);
      const hits = raycaster.intersectObjects(activeMeshes, false);
      if (hits.length === 0) {
        return null;
      }
      const cardIndex = hits[0].object.userData.cardIndex as number;
      return cards[cardIndex] ?? null;
    }

    function findEventBySlug(slug: string): EventItem | null {
      return (
        eventsRef.current.find((item) => item.slug === slug) ??
        allEventsRef.current.find((item) => item.slug === slug) ??
        null
      );
    }

    function clearHoveredCard() {
      hoveredCardIndex = null;
      canvas.style.cursor = resolveViewerCursor(null, pulledCardIndex);
      if (lastReportedHoverSlug !== null) {
        lastReportedHoverSlug = null;
        callbacksRef.current.onHoverEvent(null);
      }
    }

    function updateHoveredCard() {
      const hit = pickCard();
      if (!hit) {
        clearHoveredCard();
        return;
      }
      hoveredCardIndex = hit.mesh.userData.cardIndex as number;
      canvas.style.cursor = resolveViewerCursor(
        hoveredCardIndex,
        pulledCardIndex
      );
      if (pulledCardIndex !== null) {
        return;
      }
      const matchedEvent = findEventBySlug(hit.slug);
      const nextSlug = matchedEvent?.slug ?? null;
      if (nextSlug !== lastReportedHoverSlug) {
        lastReportedHoverSlug = nextSlug;
        callbacksRef.current.onHoverEvent(matchedEvent);
      }
    }

    function handleDragStep(event: PointerEvent) {
      updatePointerNdc(event.clientX, event.clientY);
      const isTouch = event.pointerType === "touch";
      const tapSlop = isTouch ? 10 : 5;
      if (
        !dragMoved &&
        Math.hypot(event.clientX - dragStartX, event.clientY - dragStartY) >
          tapSlop
      ) {
        dragMoved = true;
        pulledCardIndex = null;
        glideTargetOffset = null;
        clearHoveredCard();
        canvas.style.cursor = "grabbing";
      }
      const now = performance.now();
      const dtSec = Math.max((now - dragLastTime) / 1000, 0.004);
      const dx = event.clientX - dragLastX;
      dragLastX = event.clientX;
      dragLastTime = now;

      const delta = dx * (isTouch ? 0.000_85 : 0.0005);
      carouselOffset += delta;
      const sampleVel = THREE.MathUtils.clamp(delta / dtSec, -1.6, 1.6);
      dragInstantVel = dragInstantVel * 0.55 + sampleVel * 0.45;
      userScrubCooldown = 0.7;
    }

    function onPointerMove(event: PointerEvent) {
      if (!isDraggingCarousel) {
        if (event.pointerType !== "touch") {
          updatePointerNdc(event.clientX, event.clientY);
          updateHoveredCard();
        }
        return;
      }
      if (activePointerId !== null && event.pointerId !== activePointerId) {
        return;
      }
      handleDragStep(event);
    }

    function onPointerDown(event: PointerEvent) {
      if (event.button !== 0 || activePointerId !== null) {
        return;
      }
      updatePointerNdc(event.clientX, event.clientY);
      isDraggingCarousel = true;
      activePointerId = event.pointerId;
      dragStartX = event.clientX;
      dragStartY = event.clientY;
      dragLastX = event.clientX;
      dragLastTime = performance.now();
      dragInstantVel = 0;
      dragMoved = false;
      dragVelocity = 0;
      canvas.style.cursor = "grabbing";
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // Synthetic pointer events may not support pointer capture.
      }
    }

    function releaseActivePointer(pointerId: number) {
      if (activePointerId === pointerId) {
        activePointerId = null;
      }
      try {
        if (canvas.hasPointerCapture(pointerId)) {
          canvas.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore if already released.
      }
    }

    function handleCardTap(clientX: number, clientY: number) {
      updatePointerNdc(clientX, clientY);
      const hit = pickCard();
      if (!hit) {
        pulledCardIndex = null;
        return;
      }
      const hitIndex = hit.mesh.userData.cardIndex as number;
      if (pulledCardIndex === hitIndex) {
        pulledCardIndex = null;
        canvas.style.cursor = resolveViewerCursor(hoveredCardIndex, null);
        return;
      }
      pulledCardIndex = hitIndex;
      glideTargetOffset = null;
      canvas.style.cursor = resolveViewerCursor(
        hoveredCardIndex,
        pulledCardIndex
      );
      const matched = findEventBySlug(hit.slug);
      if (matched) {
        lastHeroSlug = matched.slug;
        callbacksRef.current.onSelectEvent(matched);
      }
    }

    function onPointerUp(event: PointerEvent) {
      if (activePointerId !== null && event.pointerId !== activePointerId) {
        return;
      }
      const wasDragging = isDraggingCarousel;
      const wasClick = wasDragging && !dragMoved;
      isDraggingCarousel = false;
      releaseActivePointer(event.pointerId);

      if (event.pointerType === "touch") {
        clearHoveredCard();
      } else {
        canvas.style.cursor = resolveViewerCursor(
          hoveredCardIndex,
          pulledCardIndex
        );
      }

      if (wasDragging && dragMoved) {
        const msSinceMove = performance.now() - dragLastTime;
        dragVelocity = msSinceMove < 90 ? dragInstantVel * 0.72 : 0;
        return;
      }
      if (wasClick) {
        handleCardTap(event.clientX, event.clientY);
      }
    }

    function onPointerCancel(event: PointerEvent) {
      isDraggingCarousel = false;
      dragVelocity = 0;
      dragInstantVel = 0;
      releaseActivePointer(event.pointerId);
      clearHoveredCard();
    }

    function onPointerLeave() {
      if (!isDraggingCarousel) {
        clearHoveredCard();
      }
    }

    function onWheel(event: WheelEvent) {
      event.preventDefault();
      pulledCardIndex = null;
      glideTargetOffset = null;
      const delta = (event.deltaY + event.deltaX) * 0.000_22;
      carouselOffset -= delta;
      dragVelocity = -delta * 7;
      userScrubCooldown = 0.7;
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && pulledCardIndex !== null) {
        pulledCardIndex = null;
        canvas.style.cursor = resolveViewerCursor(hoveredCardIndex, null);
      }
    }

    let isContextLost = false;

    function onContextLost(event: Event) {
      event.preventDefault();
      isContextLost = true;
      renderer.setAnimationLoop(null);
    }

    function onContextRestored() {
      isContextLost = false;
      if (!document.hidden) {
        renderer.setAnimationLoop(renderFrame);
      }
    }

    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointercancel", onPointerCancel);
    canvas.addEventListener("pointerleave", onPointerLeave);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("webglcontextlost", onContextLost);
    canvas.addEventListener("webglcontextrestored", onContextRestored);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("keydown", onKeyDown);

    function applyThemeColors() {
      palette = readPageThemeColors();
      scene.background = palette.bg;
      distanceFog.color.copy(palette.bg);
      edgeMaterial.color.copy(palette.edge);
    }

    const themeObserver = new MutationObserver(applyThemeColors);
    themeObserver.observe(document.documentElement, {
      attributeFilter: ["class"],
      attributes: true,
    });
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    mediaQuery.addEventListener("change", applyThemeColors);

    const resizeObserver = new ResizeObserver((entries) => {
      const [entry] = entries;
      if (!entry) {
        return;
      }
      viewportWidth = Math.max(Math.round(entry.contentRect.width), 1);
      viewportHeight = Math.max(Math.round(entry.contentRect.height), 1);
      renderer.setSize(viewportWidth, viewportHeight, false);
      viewerCamera.aspect = viewportWidth / viewportHeight;
      viewerCamera.updateProjectionMatrix();
    });
    resizeObserver.observe(container);

    const scratch: MathScratch = {
      camForward: new THREE.Vector3(),
      camRight: new THREE.Vector3(),
      camUp: new THREE.Vector3(),
      inspectPos: new THREE.Vector3(),
      inspectQuat: new THREE.Quaternion(),
      point: new THREE.Vector3(),
      splineQuat: new THREE.Quaternion(),
      tangent: new THREE.Vector3(),
      tempColor: new THREE.Color(),
      tempEuler: new THREE.Euler(),
    };
    const inspectDummy = new THREE.Object3D();
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const timer = new THREE.Timer();
    timer.connect(document);

    function syncHeroEventDuringScrub(dt: number) {
      if (userScrubCooldown <= 0) {
        return;
      }
      userScrubCooldown = Math.max(0, userScrubCooldown - dt);
      if (hoveredCardIndex !== null || pulledCardIndex !== null) {
        return;
      }
      const heroSlug = findHeroSlug(cards, carouselOffset);
      if (!heroSlug || heroSlug === lastHeroSlug) {
        return;
      }
      lastHeroSlug = heroSlug;
      const heroEvent = findEventBySlug(heroSlug);
      if (heroEvent) {
        callbacksRef.current.onHeroEvent(heroEvent);
      }
    }

    function stepCarouselMotion(dt: number): number {
      const prevOffset = carouselOffset;

      if (glideTargetOffset === null) {
        const targetSpeedMul = resolveTargetSpeedMul(
          hoveredCardIndex,
          pulledCardIndex
        );
        speedMultiplier +=
          (targetSpeedMul - speedMultiplier) * (1 - Math.exp(-dt * 8));

        if (
          playingRef.current &&
          !isDraggingCarousel &&
          !prefersReducedMotion
        ) {
          carouselOffset += EVENTS_RIBBON.speed * 0.045 * speedMultiplier * dt;
        }
        if (!isDraggingCarousel && Math.abs(dragVelocity) > 0.0001) {
          carouselOffset += dragVelocity * dt;
          dragVelocity *= Math.exp(-dt * 6);
        }
      } else {
        const diff = glideTargetOffset - carouselOffset;
        carouselOffset += diff * (1 - Math.exp(-dt * 8.5));
        if (Math.abs(diff) < 0.0005) {
          carouselOffset = glideTargetOffset;
          glideTargetOffset = null;
        }
      }

      syncHeroEventDuringScrub(dt);

      const instVel = dt > 0.0001 ? (carouselOffset - prevOffset) / dt : 0;
      smoothedVel += (instVel - smoothedVel) * (1 - Math.exp(-dt * 9));
      return THREE.MathUtils.clamp(smoothedVel * 0.35, -0.065, 0.065);
    }

    function renderFrame() {
      timer.update();
      const dt = Math.min(Math.max(timer.getDelta(), 0), 0.1);
      const aspect = viewportWidth / Math.max(viewportHeight, 1);

      applyResponsiveViewerCamera(viewerCamera, aspect);
      updateInspectPose(viewerCamera, inspectDummy, scratch, aspect);

      const leanRad = stepCarouselMotion(dt);

      updateCardsAlongCurve({
        activeSlug: activeSlugRef.current,
        cards,
        carouselOffset,
        curvePath,
        dimTint: palette.dimTint,
        dt,
        hoveredCardIndex,
        leanRad,
        pulledCardIndex,
        scratch,
      });

      renderer.setViewport(0, 0, viewportWidth, viewportHeight);
      renderer.render(scene, viewerCamera);
    }

    // Pause GPU loop while tab is hidden to save battery
    function onVisibilityChange() {
      renderer.setAnimationLoop(
        document.hidden || isContextLost ? null : renderFrame
      );
    }
    document.addEventListener("visibilitychange", onVisibilityChange);

    if (!document.hidden) {
      renderer.setAnimationLoop(renderFrame);
    }

    return () => {
      window.clearTimeout(readyFallbackTimer);
      syncEventTexturesRef.current = null;
      triggerGlideRef.current = null;
      renderer.setAnimationLoop(null);
      timer.dispose();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      resizeObserver.disconnect();
      themeObserver.disconnect();
      mediaQuery.removeEventListener("change", applyThemeColors);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointercancel", onPointerCancel);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("keydown", onKeyDown);

      cardGeometry.dispose();
      edgeMaterial.dispose();
      for (const entry of cards) {
        entry.materials[4]?.dispose();
      }
      for (const tex of textureBySlug.values()) {
        tex.dispose();
      }
      renderer.dispose();
      canvas.remove();
    };
  }, []);

  useEffect(() => {
    syncEventTexturesRef.current?.(events);
  }, [events]);

  useEffect(() => {
    if (glideRequest) {
      triggerGlideRef.current?.(glideRequest.slug);
    }
  }, [glideRequest]);

  return (
    <div
      className="events-stage-canvas"
      data-ready={ready ? "" : undefined}
      ref={hostRef}
    />
  );
}
