"use client";

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { ProductOutline } from "@/components/product-media-skeleton";
import { ProductMediaSkeleton } from "@/components/product-media-skeleton";

import { getSpinLoader } from "@/shared/product-spin-loader";
import type { ProductSpin as ProductSpinData } from "@/shared/products";
import { cn } from "@/shared/utils/tailwind";

/** The shown frame steps one frame at a time toward the pointer's frame, at most this often. */
const STEP_MS = 14;

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const media = window.matchMedia(REDUCED_MOTION_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getReducedMotion() {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

interface ProductSpinProps {
  /** Accessible name; omit inside a link, where the spin is decorative hover-only motion. */
  alt?: string;
  className?: string;
  initialAngle?: number;
  loadingOutlines?: readonly ProductOutline[];
  onAngleChange?: (degrees: number) => void;
  onLoadStateChange?: (
    state: "loading" | "ready" | "partial" | "error"
  ) => void;
  resetOnLeave?: boolean;
  sizes: string;
  spin: ProductSpinData;
  /** Optional external angle target (e.g. scroll-driven scrub) ignored while the user drags. */
  targetAngle?: number;
}

/** Shortest signed step (−1, 0, 1) from `from` to `to` around a loop of `count` frames. */
function stepToward(from: number, to: number, count: number) {
  let diff = to - from;
  if (Math.abs(diff) > count / 2) {
    diff -= Math.sign(diff) * count;
  }
  return Math.sign(diff);
}

export function ProductSpin({
  alt,
  className,
  initialAngle,
  loadingOutlines,
  onAngleChange,
  onLoadStateChange,
  resetOnLeave = true,
  sizes,
  spin,
  targetAngle,
}: ProductSpinProps) {
  const interactive = alt !== undefined;
  const {
    basePath,
    defaultFrame,
    frameCount,
    frameSources,
    height,
    poster,
    width,
  } = spin;
  const initialFrame =
    initialAngle === undefined
      ? defaultFrame
      : Math.round(((((initialAngle % 360) + 360) % 360) / 360) * frameCount) %
        frameCount;
  const [active, setActive] = useState(false);
  const [inView, setInView] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paintedBitmapRef = useRef<ImageBitmap | null>(null);
  const fullResolutionFrameRef = useRef<number | null>(null);
  const fullDecodePendingRef = useRef(false);
  const [resolution, setResolution] = useState("preview");
  const id = useId();
  const token = useMemo(() => Symbol(id), [id]);
  const loader = useMemo(
    () => getSpinLoader({ basePath, frameCount, frameSources, height, width }),
    [basePath, frameCount, frameSources, height, width]
  );
  const version = useSyncExternalStore(
    loader.subscribe,
    loader.getSnapshot,
    () => 0
  );
  const [frame, setFrame] = useState(initialFrame);
  const [displayedFrame, setDisplayedFrame] = useState<number | null>(null);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    () => false
  );
  const frameRef = useRef(initialFrame);
  const targetRef = useRef(initialFrame);
  const rafRef = useRef(0);
  const lastStepRef = useRef(0);
  const dragRef = useRef<{ startFrame: number; startX: number } | null>(null);
  const touchDraggingRef = useRef(false);
  const lastAppliedTargetAngleRef = useRef<number | undefined>(targetAngle);

  useEffect(() => {
    if (version !== loader.getSnapshot()) {
      return;
    }
    let state: "loading" | "ready" | "partial" | "error" = "loading";
    if (
      loadingOutlines?.[frame] &&
      displayedFrame === null &&
      !loader.loadingComplete
    ) {
      state = "loading";
    } else if (loader.readyCount > 0) {
      state =
        loader.loadingComplete && loader.hasFailures ? "partial" : "ready";
    } else if (loader.loadingComplete) {
      state = "error";
    }
    onLoadStateChange?.(state);
  }, [
    displayedFrame,
    frame,
    loader,
    loadingOutlines,
    onLoadStateChange,
    version,
  ]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!(stage && window.IntersectionObserver)) {
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      setInView(entry.isIntersecting);
      if (!entry.isIntersecting) {
        setActive(false);
      }
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    loader.setActive(token, inView || active);
  }, [active, inView, loader, token]);
  useEffect(() => () => loader.release(token), [loader, token]);

  useEffect(() => {
    if (!(inView || active)) {
      return;
    }
    loader.requestFrame(token, frame);
    if (version !== loader.getSnapshot()) {
      return;
    }
    // Loading order is independent of pointer movement. Only draw decoded cache entries;
    // a late load is compared with the current angle, never blindly promoted.
    const nearest = loader.nearestFrame(frame);
    const canvas = canvasRef.current;
    if (
      !(nearest && canvas) ||
      (loadingOutlines?.[frame] &&
        displayedFrame === null &&
        !loader.loadingComplete &&
        nearest.index !== frame) ||
      nearest.bitmap === paintedBitmapRef.current ||
      nearest.index === fullResolutionFrameRef.current
    ) {
      return;
    }
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }
    try {
      context.globalCompositeOperation = "copy";
      context.drawImage(nearest.bitmap, 0, 0, canvas.width, canvas.height);
      paintedBitmapRef.current = nearest.bitmap;
      fullResolutionFrameRef.current = null;
      setResolution("preview");
      setDisplayedFrame(nearest.index);
    } catch {
      // An unavailable bitmap must not erase the already painted frame or poster.
    }
  }, [
    active,
    displayedFrame,
    frame,
    inView,
    loader,
    loadingOutlines,
    token,
    version,
  ]);

  useEffect(() => {
    if (
      !(inView || active) ||
      displayedFrame === null ||
      fullResolutionFrameRef.current === displayedFrame
    ) {
      return;
    }
    const source = loader.getSource(displayedFrame);
    if (!source) {
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const paintFullResolution = async () => {
      if (cancelled) {
        return;
      }
      // biome-ignore lint/suspicious/noUnnecessaryConditions: A previous effect's asynchronous decode can still own this shared ref.
      if (fullDecodePendingRef.current) {
        timer = setTimeout(paintFullResolution, 50);
        return;
      }
      fullDecodePendingRef.current = true;
      let bitmap: ImageBitmap | undefined;
      try {
        // Preserve original detail on high-DPR screens after motion stops. The compressed
        // original is already cached; only one temporary full-resolution decode is needed.
        bitmap = await createImageBitmap(source);
        const canvas = canvasRef.current;
        if (cancelled || !canvas || frameRef.current !== frame) {
          return;
        }
        const context = canvas.getContext("2d");
        if (!context) {
          return;
        }
        context.globalCompositeOperation = "copy";
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        fullResolutionFrameRef.current = displayedFrame;
        setResolution("full");
      } catch {
        // A full-quality refinement failure leaves the resized decoded frame intact.
      } finally {
        bitmap?.close();
        fullDecodePendingRef.current = false;
      }
    };
    timer = setTimeout(paintFullResolution, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [active, displayedFrame, frame, inView, loader]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);
  useEffect(() => {
    if (reducedMotion) {
      cancelAnimationFrame(rafRef.current);
    }
  }, [reducedMotion]);

  const animate = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    const tick = (now: number) => {
      if (frameRef.current === targetRef.current) {
        return;
      }
      if (now - lastStepRef.current >= STEP_MS) {
        lastStepRef.current = now;
        const next =
          (frameRef.current +
            stepToward(frameRef.current, targetRef.current, frameCount) +
            frameCount) %
          frameCount;
        frameRef.current = next;
        setFrame(next);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [frameCount]);

  const aim = useCallback(
    (target: number, report = true) => {
      targetRef.current = target;
      if (report) {
        onAngleChange?.((target / frameCount) * 360);
      }
      if (reducedMotion) {
        cancelAnimationFrame(rafRef.current);
        frameRef.current = target;
        setFrame(target);
      } else {
        animate();
      }
    },
    [animate, frameCount, onAngleChange, reducedMotion]
  );

  useEffect(() => {
    if (
      targetAngle === undefined ||
      targetAngle === lastAppliedTargetAngleRef.current
    ) {
      return;
    }
    lastAppliedTargetAngleRef.current = targetAngle;
    if (reducedMotion || touchDraggingRef.current) {
      return;
    }
    const targetFrame =
      Math.round(((((targetAngle % 360) + 360) % 360) / 360) * frameCount) %
      frameCount;
    if (targetFrame !== targetRef.current) {
      aim(targetFrame, false);
    }
  }, [aim, frameCount, reducedMotion, targetAngle]);

  const handlePointerEnter = useCallback(() => setActive(true), []);

  // Mouse and pen: horizontal movement over the render turns it, no click needed; entering only
  // anchors at the pointer, so the angle never jumps to where the pointer happens to land.
  // Touch: drag across the render. Either way one full width of travel is one full turn.
  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag) {
        if (event.pointerType !== "touch" && !reducedMotion) {
          dragRef.current = {
            startFrame: targetRef.current,
            startX: event.clientX,
          };
        }
        return;
      }
      const { width: boxWidth } = event.currentTarget.getBoundingClientRect();
      const moved = Math.round(
        ((event.clientX - drag.startX) / boxWidth) * frameCount
      );
      aim((((drag.startFrame + moved) % frameCount) + frameCount) % frameCount);
    },
    [aim, frameCount, reducedMotion]
  );

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      setActive(true);
      if (event.pointerType === "touch") {
        touchDraggingRef.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = {
          startFrame: frameRef.current,
          startX: event.clientX,
        };
      }
    },
    []
  );

  const handlePointerEnd = useCallback(() => {
    touchDraggingRef.current = false;
    setActive(false);
    dragRef.current = null;
  }, []);

  const handlePointerLeave = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      setActive(false);
      if (event.pointerType === "touch") {
        return;
      }
      dragRef.current = null;
      if (!reducedMotion && resetOnLeave) {
        aim(defaultFrame, false);
      }
    },
    [aim, defaultFrame, reducedMotion, resetOnLeave]
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === "Home") {
        event.preventDefault();
        setActive(true);
        aim(0);
        return;
      }
      if (event.key === "End") {
        event.preventDefault();
        setActive(true);
        aim(frameCount - 1);
        return;
      }
      const delta = {
        ArrowDown: -1,
        ArrowLeft: -1,
        ArrowRight: 1,
        ArrowUp: 1,
      }[event.key];
      if (!delta) {
        return;
      }
      event.preventDefault();
      setActive(true);
      aim((targetRef.current + delta + frameCount) % frameCount);
    },
    [aim, frameCount]
  );

  const handleFocus = useCallback(() => setActive(true), []);
  const handleBlur = useCallback(() => setActive(false), []);
  const showFrames = displayedFrame !== null;

  return (
    <div
      {...(interactive
        ? {
            "aria-label": alt,
            "aria-valuemax": frameCount - 1,
            "aria-valuemin": 0,
            "aria-valuenow": frame,
            "aria-valuetext": `${Math.round((frame / frameCount) * 360)}°`,
            onBlur: handleBlur,
            onFocus: handleFocus,
            onKeyDown: handleKeyDown,
            onLostPointerCapture: handlePointerEnd,
            onPointerCancel: handlePointerEnd,
            onPointerDown: handlePointerDown,
            onPointerUp: handlePointerEnd,
            role: "slider",
            tabIndex: 0,
          }
        : { "aria-hidden": true })}
      className={cn("relative touch-pan-y select-none", className)}
      data-displayed-frame={displayedFrame ?? "poster"}
      data-frame={frame}
      data-loaded-count={loader.fetchedCount}
      data-ready-count={loader.readyCount}
      data-resolution={resolution}
      data-testid="product-spin"
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onPointerMove={handlePointerMove}
      ref={stageRef}
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      {!(showFrames || loader.hasFrame(frame) || loader.loadingComplete) &&
      loadingOutlines?.[frame] ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          data-testid="product-spin-loading"
        >
          <ProductMediaSkeleton
            className="h-full w-full rounded-none"
            outline={loadingOutlines[frame]}
          />
        </div>
      ) : null}
      {frameSources ? null : (
        <Image
          alt=""
          className={cn("object-contain", showFrames && "invisible")}
          draggable={false}
          fill
          priority
          sizes={sizes}
          src={poster}
        />
      )}
      <canvas
        className={cn(
          "pointer-events-none absolute inset-0 h-full w-full object-contain",
          !showFrames && "invisible"
        )}
        height={height}
        inert
        ref={canvasRef}
        width={width}
      />
    </div>
  );
}
