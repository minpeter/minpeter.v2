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

import {
  getSpinLoader,
  resolveSpinLoaderConfig,
} from "@/shared/product-spin-loader";
import type { ProductSpin as ProductSpinData } from "@/shared/products";
import { cn } from "@/shared/utils/tailwind";

/** The shown frame steps one frame at a time toward the pointer's frame, at most this often. */
const STEP_MS = 14;
const COAST_SAMPLE_WINDOW_MS = 100;
const COAST_MIN_DT_MS = 16;
const COAST_MAX_IDLE_MS = 64;
const COAST_MIN_VELOCITY_FPS = 6;
const COAST_DURATION_SECONDS = 0.22;

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function getCanvasContext(
  canvas: HTMLCanvasElement,
  colorSpace?: "display-p3" | "srgb"
) {
  if (colorSpace === "display-p3") {
    try {
      const wideGamut = canvas.getContext("2d", { colorSpace: "display-p3" });
      if (wideGamut) {
        return wideGamut;
      }
    } catch {
      // Fall back to standard sRGB 2D context when Display P3 is unsupported.
    }
  }
  return canvas.getContext("2d");
}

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
  /** Decode turntable frames at native resolution during interactive drags (skips 512px drag blur). */
  fullResolutionInteractive?: boolean;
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

/** Shortest circular distance in frames between `from` and `to`. */
function circularDistance(from: number, to: number, count: number) {
  const delta = Math.abs(to - from);
  return Math.min(delta, count - delta);
}

export function ProductSpin({
  alt,
  className,
  fullResolutionInteractive = false,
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
    colorSpace,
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
    () =>
      getSpinLoader(
        resolveSpinLoaderConfig(
          { basePath, frameCount, frameSources, height, width },
          fullResolutionInteractive
        )
      ),
    [
      basePath,
      frameCount,
      frameSources,
      fullResolutionInteractive,
      height,
      width,
    ]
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
  const touchStateRef = useRef<{
    boxWidth: number;
    dragging: boolean;
    samples: Array<{ t: number; x: number }>;
  }>({ boxWidth: 0, dragging: false, samples: [] });
  const coastStateRef = useRef<{ active: boolean }>({ active: false });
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
    const context = getCanvasContext(canvas, colorSpace);
    if (!context) {
      return;
    }
    try {
      context.globalCompositeOperation = "copy";
      context.drawImage(nearest.bitmap, 0, 0, canvas.width, canvas.height);
      paintedBitmapRef.current = nearest.bitmap;
      if (fullResolutionInteractive || loader.isFullResolution) {
        fullResolutionFrameRef.current = nearest.index;
        setResolution("full");
      } else {
        fullResolutionFrameRef.current = null;
        setResolution("preview");
      }
      setDisplayedFrame(nearest.index);
    } catch {
      // An unavailable bitmap must not erase the already painted frame or poster.
    }
  }, [
    active,
    colorSpace,
    displayedFrame,
    frame,
    fullResolutionInteractive,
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
        const context = getCanvasContext(canvas, colorSpace);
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
  }, [active, colorSpace, displayedFrame, frame, inView, loader]);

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
        coastStateRef.current.active = false;
        return;
      }
      const remaining = circularDistance(
        frameRef.current,
        targetRef.current,
        frameCount
      );
      let interval = STEP_MS;
      if (coastStateRef.current.active) {
        if (remaining === 1) {
          interval = 44;
        } else if (remaining === 2) {
          interval = 28;
        }
      }
      if (now - lastStepRef.current >= interval) {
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
    (target: number, report = true, coast = false) => {
      coastStateRef.current.active = coast;
      targetRef.current = target;
      if (report) {
        onAngleChange?.((target / frameCount) * 360);
      }
      if (reducedMotion) {
        coastStateRef.current.active = false;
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
    if (reducedMotion || touchStateRef.current.dragging) {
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
      if (boxWidth <= 0) {
        return;
      }
      if (event.pointerType === "touch") {
        touchStateRef.current.boxWidth = boxWidth;
        const now = performance.now();
        const { samples } = touchStateRef.current;
        samples.push({ t: now, x: event.clientX });
        const cutoff = now - COAST_SAMPLE_WINDOW_MS;
        while (samples.length > 3 && samples[0].t < cutoff) {
          samples.shift();
        }
      }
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
        coastStateRef.current.active = false;
        touchStateRef.current.dragging = true;
        touchStateRef.current.samples = [
          { t: performance.now(), x: event.clientX },
        ];
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = {
          startFrame: frameRef.current,
          startX: event.clientX,
        };
      }
    },
    []
  );

  const handlePointerEnd = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const wasTouchDragging = touchStateRef.current.dragging;
      touchStateRef.current.dragging = false;
      setActive(false);
      dragRef.current = null;
      const { boxWidth, samples } = touchStateRef.current;
      touchStateRef.current.samples = [];
      if (
        !wasTouchDragging ||
        reducedMotion ||
        event.type === "pointercancel" ||
        samples.length < 3 ||
        boxWidth <= 0
      ) {
        return;
      }
      const [first] = samples;
      const last = samples.at(-1);
      if (!(first && last)) {
        return;
      }
      const dt = last.t - first.t;
      const now = performance.now();
      if (
        dt < COAST_MIN_DT_MS ||
        dt > COAST_SAMPLE_WINDOW_MS * 1.2 ||
        now - last.t > COAST_MAX_IDLE_MS
      ) {
        return;
      }
      const framesMoved = ((last.x - first.x) / boxWidth) * frameCount;
      const velocityFps = (framesMoved / dt) * 1000;
      if (Math.abs(velocityFps) < COAST_MIN_VELOCITY_FPS) {
        return;
      }
      const maxCoast = Math.max(1, Math.floor(frameCount / 2));
      const coastFrames = Math.max(
        -maxCoast,
        Math.min(maxCoast, Math.round(velocityFps * COAST_DURATION_SECONDS))
      );
      if (coastFrames !== 0) {
        aim(
          (((targetRef.current + coastFrames) % frameCount) + frameCount) %
            frameCount,
          true,
          true
        );
      }
    },
    [aim, frameCount, reducedMotion]
  );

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
