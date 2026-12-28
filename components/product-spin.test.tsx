// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProductSpin } from "./product-spin";

vi.mock("next/image", async () => {
  const { createElement, forwardRef } = await import("react");
  const MockImage = forwardRef<HTMLImageElement, Record<string, unknown>>(
    (props, ref) => {
      const imageProps = { ...props };
      for (const name of ["fill", "priority", "unoptimized"]) {
        delete imageProps[name];
      }
      if (typeof imageProps.src === "object" && imageProps.src !== null) {
        imageProps.src = (imageProps.src as { src: string }).src;
      }
      return createElement("img", { ...imageProps, ref });
    }
  );
  return { default: MockImage };
});

const cache = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const frames = new Map<number, ImageBitmap>();
  const state = { version: 0 };
  const loader = {
    fetchedCount: 0,
    getSnapshot: () => state.version,
    getSource: vi.fn<(index: number) => Blob | undefined>(() => undefined),
    hasFailures: false,
    hasFrame: (index: number) => frames.has(index),
    isFullResolution: false,
    loadingComplete: false,
    nearestFrame: vi.fn((target: number) => {
      let nearest: { index: number; bitmap: ImageBitmap } | null = null;
      let distance = Number.POSITIVE_INFINITY;
      for (const [index, bitmap] of frames) {
        const delta = Math.abs(target - index);
        const circular = Math.min(delta, 72 - delta);
        if (circular < distance) {
          nearest = { bitmap, index };
          distance = circular;
        }
      }
      return nearest;
    }),
    readyCount: 0,
    release: vi.fn(),
    requestFrame: vi.fn(),
    setActive: vi.fn(),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  const getSpinLoader = vi.fn(() => loader);
  return { frames, getSpinLoader, listeners, loader, state };
});
vi.mock("@/shared/product-spin-loader", () => ({
  getSpinLoader: cache.getSpinLoader,
  resolveSpinLoaderConfig: (
    config: Record<string, unknown>,
    fullResolution = false
  ) =>
    fullResolution
      ? {
          ...config,
          maxDecodeHeight: config.height,
          maxDecodeWidth: config.width,
        }
      : config,
}));

const spin = {
  basePath: "/assets/products/example/spin",
  defaultFrame: 0,
  frameCount: 72,
  height: 1536,
  poster: { height: 1536, src: "/poster.webp", width: 1024 },
  width: 1024,
};
const drawImage = vi.fn();
const context = { drawImage, globalCompositeOperation: "source-over" };

function mountSpin(active = true) {
  render(<ProductSpin alt="Reconstructed render" sizes="100vw" spin={spin} />);
  const slider = screen.getByRole("slider", { name: "Reconstructed render" });
  if (active) {
    fireEvent.focus(slider);
  }
  return slider;
}
function press(slider: HTMLElement, key: string, times = 1) {
  for (let step = 0; step < times; step += 1) {
    fireEvent.keyDown(slider, { key });
  }
}
function arrive(index: number) {
  const bitmap = {
    close: vi.fn(),
    height: 768,
    width: 512,
  } as unknown as ImageBitmap;
  act(() => {
    cache.frames.set(index, bitmap);
    cache.loader.readyCount = cache.frames.size;
    cache.loader.fetchedCount += 1;
    cache.state.version += 1;
    for (const listener of cache.listeners) {
      listener();
    }
  });
  return bitmap;
}

describe("ProductSpin progressive canvas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cache.frames.clear();
    cache.state.version = 0;
    cache.loader.readyCount = 0;
    cache.loader.fetchedCount = 0;
    cache.loader.hasFailures = false;
    cache.loader.isFullResolution = false;
    cache.loader.loadingComplete = false;
    cache.getSpinLoader.mockClear();
    drawImage.mockReset();
    cache.loader.getSource.mockReset();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      context as unknown as CanvasRenderingContext2D
    );
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        addEventListener: vi.fn(),
        matches: true,
        removeEventListener: vi.fn(),
      }))
    );
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("shows the current-angle outline while uncached and removes it after pixels arrive", () => {
    const outlines = Array.from({ length: 12 }, (_, index) => ({
      height: 1536,
      polygons: [`0,0 ${index + 1},0 0,10`],
      width: 1024,
    }));
    render(
      <ProductSpin
        alt="Loading shape"
        initialAngle={90}
        loadingOutlines={outlines}
        sizes="100vw"
        spin={{ ...spin, frameCount: 12 }}
      />
    );
    expect(
      screen.getByTestId("product-spin-loading").getAttribute("aria-hidden")
    ).toBe("true");
    expect(
      screen
        .getByTestId("product-silhouette")
        .querySelector("polygon")
        ?.getAttribute("points")
    ).toBe(outlines[3].polygons[0]);
    fireEvent.focus(screen.getByRole("slider"));
    arrive(3);
    expect(screen.queryByTestId("product-spin-loading")).toBeNull();
  });

  it("skips the outline for decoded cache entries and stops it on terminal errors", () => {
    arrive(0);
    const outlines = [{ height: 10, polygons: ["0,0 10,0 0,10"], width: 10 }];
    const { rerender } = render(
      <ProductSpin loadingOutlines={outlines} sizes="100vw" spin={spin} />
    );
    expect(screen.queryByTestId("product-spin-loading")).toBeNull();
    cache.frames.clear();
    cache.loader.readyCount = 0;
    cache.loader.loadingComplete = true;
    rerender(
      <ProductSpin loadingOutlines={outlines} sizes="100vw" spin={spin} />
    );
    expect(screen.queryByTestId("product-spin-loading")).toBeNull();
  });

  it("reports partial availability without discarding the decoded preview and recovers to ready", () => {
    const onLoadStateChange = vi.fn();
    render(
      <ProductSpin
        alt="Retail render"
        onLoadStateChange={onLoadStateChange}
        sizes="100vw"
        spin={{ ...spin, frameCount: 12 }}
      />
    );
    const slider = screen.getByRole("slider", { name: "Retail render" });
    expect(onLoadStateChange).toHaveBeenLastCalledWith("loading");
    fireEvent.focus(slider);
    arrive(0);
    expect(onLoadStateChange).toHaveBeenLastCalledWith("ready");
    act(() => {
      cache.loader.loadingComplete = true;
      cache.loader.hasFailures = true;
      cache.state.version += 1;
      for (const listener of cache.listeners) {
        listener();
      }
    });
    expect(onLoadStateChange).toHaveBeenLastCalledWith("partial");
    expect(slider.getAttribute("data-displayed-frame")).toBe("0");
    expect(
      slider.querySelector("canvas")?.classList.contains("invisible")
    ).toBe(false);
    act(() => {
      cache.loader.hasFailures = false;
      cache.state.version += 1;
      for (const listener of cache.listeners) {
        listener();
      }
    });
    expect(onLoadStateChange).toHaveBeenLastCalledWith("ready");
  });

  it("reports error rather than partial when a completed load has no decoded angles", () => {
    const onLoadStateChange = vi.fn();
    render(
      <ProductSpin
        alt="Retail render"
        onLoadStateChange={onLoadStateChange}
        sizes="100vw"
        spin={{ ...spin, frameCount: 12 }}
      />
    );
    expect(onLoadStateChange).toHaveBeenLastCalledWith("loading");
    act(() => {
      cache.loader.loadingComplete = true;
      cache.loader.hasFailures = true;
      cache.state.version += 1;
      for (const listener of cache.listeners) {
        listener();
      }
    });
    expect(onLoadStateChange).toHaveBeenLastCalledWith("error");
    expect(onLoadStateChange).not.toHaveBeenCalledWith("partial");
    act(() => {
      cache.loader.loadingComplete = false;
      cache.loader.hasFailures = false;
      cache.state.version += 1;
      for (const listener of cache.listeners) {
        listener();
      }
    });
    expect(onLoadStateChange).toHaveBeenLastCalledWith("loading");
  });

  it("maps a preserved 270 degree angle to frame nine of a twelve-view retail set", () => {
    render(
      <ProductSpin
        alt="Retail render"
        initialAngle={270}
        sizes="100vw"
        spin={{ ...spin, frameCount: 12 }}
      />
    );
    const slider = screen.getByRole("slider", { name: "Retail render" });
    fireEvent.focus(slider);
    expect(slider.getAttribute("data-frame")).toBe("9");
    expect(slider.getAttribute("aria-valuetext")).toBe("270°");
    expect(cache.loader.requestFrame).toHaveBeenLastCalledWith(
      expect.any(Symbol),
      9
    );
  });

  it("preserves the selected angle on pointer leave when resetOnLeave is false", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        addEventListener: vi.fn(),
        matches: false,
        removeEventListener: vi.fn(),
      }))
    );
    const raf = vi.fn(() => 1);
    vi.stubGlobal("requestAnimationFrame", raf);
    render(
      <ProductSpin
        alt="Retail render"
        initialAngle={270}
        resetOnLeave={false}
        sizes="100vw"
        spin={{ ...spin, frameCount: 12 }}
      />
    );
    const slider = screen.getByRole("slider", { name: "Retail render" });
    fireEvent.pointerLeave(slider, { pointerType: "mouse" });
    expect(slider.getAttribute("data-frame")).toBe("9");
    expect(raf).not.toHaveBeenCalled();
  });

  it("reports degree angles after twelve-frame keyboard wrap", () => {
    const onAngleChange = vi.fn();
    render(
      <ProductSpin
        alt="Retail render"
        initialAngle={330}
        onAngleChange={onAngleChange}
        sizes="100vw"
        spin={{ ...spin, frameCount: 12 }}
      />
    );
    const slider = screen.getByRole("slider", { name: "Retail render" });
    press(slider, "ArrowRight");
    expect(slider.getAttribute("data-frame")).toBe("0");
    expect(onAngleChange).toHaveBeenLastCalledWith(0);
    press(slider, "ArrowLeft");
    expect(slider.getAttribute("data-frame")).toBe("11");
    expect(onAngleChange).toHaveBeenLastCalledWith(330);
  });

  it("uses only the loader canvas for explicit manifest frames, without a duplicate poster image", () => {
    const frameSources = Array.from(
      { length: 12 },
      (_, index) => `/retail/${index}.webp?v=fixture`
    );
    render(
      <ProductSpin
        alt="Retail render"
        sizes="100vw"
        spin={{ ...spin, frameCount: 12, frameSources }}
      />
    );
    const slider = screen.getByRole("slider", { name: "Retail render" });
    expect(slider.querySelectorAll("img")).toHaveLength(0);
    expect(slider.querySelectorAll("canvas")).toHaveLength(1);
    expect(slider.querySelector("canvas")?.hasAttribute("inert")).toBe(true);
    expect(slider.querySelector("canvas")?.hasAttribute("tabindex")).toBe(
      false
    );
    expect(
      slider.querySelector("canvas")?.classList.contains("pointer-events-none")
    ).toBe(true);
    fireEvent.focus(slider);
    arrive(0);
    expect(slider.querySelectorAll("img")).toHaveLength(0);
    expect(slider.getAttribute("data-displayed-frame")).toBe("0");
  });

  it("retains one poster and one canvas instead of mounting frame images", () => {
    const slider = mountSpin();
    expect(slider.getAttribute("data-displayed-frame")).toBe("poster");
    expect(slider.querySelectorAll("img")).toHaveLength(1);
    expect(slider.querySelectorAll("canvas")).toHaveLength(1);
    expect(
      slider.querySelector("canvas")?.classList.contains("invisible")
    ).toBe(true);
    fireEvent.focus(slider);
    for (let index = 0; index < 72; index += 1) {
      arrive(index);
    }
    press(slider, "ArrowRight", 72);
    expect(slider.querySelectorAll("img")).toHaveLength(1);
    expect(slider.querySelectorAll("canvas")).toHaveLength(1);
    expect(slider.getAttribute("data-loaded-count")).toBe("72");
    expect(slider.getAttribute("data-ready-count")).toBe("72");
  });

  it("draws the nearest ready angle and refines without changing the requested angle", () => {
    const slider = mountSpin();
    const coarse = arrive(6);
    press(slider, "ArrowRight", 8);
    expect(cache.loader.nearestFrame).toHaveBeenLastCalledWith(8);
    expect(slider.getAttribute("data-frame")).toBe("8");
    expect(slider.getAttribute("data-displayed-frame")).toBe("6");
    expect(drawImage).toHaveBeenLastCalledWith(coarse, 0, 0, 1024, 1536);
    const medium = arrive(9);
    expect(slider.getAttribute("data-displayed-frame")).toBe("9");
    expect(drawImage).toHaveBeenLastCalledWith(medium, 0, 0, 1024, 1536);
    const fine = arrive(8);
    expect(slider.getAttribute("data-displayed-frame")).toBe("8");
    expect(slider.getAttribute("data-frame")).toBe("8");
    expect(drawImage).toHaveBeenLastCalledWith(fine, 0, 0, 1024, 1536);
    expect(context.globalCompositeOperation).toBe("copy");
  });

  it("compares late arrivals against the latest angle instead of blindly drawing them", () => {
    const slider = mountSpin();
    arrive(0);
    press(slider, "ArrowRight", 6);
    arrive(6);
    press(slider, "ArrowRight", 18);
    const current = arrive(24);
    arrive(7);
    expect(cache.loader.nearestFrame).toHaveBeenLastCalledWith(24);
    expect(slider.getAttribute("data-displayed-frame")).toBe("24");
    expect(drawImage).toHaveBeenLastCalledWith(current, 0, 0, 1024, 1536);
    expect(cache.loader.requestFrame).toHaveBeenLastCalledWith(
      expect.any(Symbol),
      24
    );
  });

  it("keeps the poster when drawing fails and retains a successfully painted frame on later failure", () => {
    const slider = mountSpin();
    drawImage.mockImplementationOnce(() => {
      throw new Error("Closed bitmap");
    });
    arrive(0);
    expect(slider.getAttribute("data-displayed-frame")).toBe("poster");
    expect(slider.querySelector("img")?.classList.contains("invisible")).toBe(
      false
    );
    arrive(6);
    expect(slider.getAttribute("data-displayed-frame")).toBe("0");
    drawImage.mockImplementationOnce(() => {
      throw new Error("Closed bitmap");
    });
    press(slider, "ArrowRight", 4);
    expect(slider.getAttribute("data-displayed-frame")).toBe("0");
    cache.frames.clear();
    press(slider, "ArrowRight", 1);
    expect(slider.getAttribute("data-displayed-frame")).toBe("0");
    expect(
      slider.querySelector("canvas")?.classList.contains("invisible")
    ).toBe(false);
  });

  it("keeps the poster if the browser cannot provide a canvas context", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const slider = mountSpin();
    arrive(0);
    expect(drawImage).not.toHaveBeenCalled();
    expect(slider.getAttribute("data-displayed-frame")).toBe("poster");
  });

  it("wraps keyboard controls and chooses the circular nearest ready frame", () => {
    const slider = mountSpin();
    arrive(0);
    arrive(60);
    press(slider, "ArrowLeft");
    expect(slider.getAttribute("data-frame")).toBe("71");
    expect(slider.getAttribute("aria-valuetext")).toBe("355°");
    expect(slider.getAttribute("data-displayed-frame")).toBe("0");
    press(slider, "ArrowRight");
    expect(slider.getAttribute("data-frame")).toBe("0");
    expect(slider.getAttribute("aria-valuetext")).toBe("0°");
  });

  it("tracks viewport activity and only releases the shared consumer on unmount", () => {
    let intersect: IntersectionObserverCallback | undefined;
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: IntersectionObserverCallback) {
          intersect = callback;
        }
        observe = observe;
        disconnect = disconnect;
      }
    );
    const slider = mountSpin(false);
    expect(observe).toHaveBeenCalledWith(slider);
    expect(cache.loader.setActive).toHaveBeenLastCalledWith(
      expect.any(Symbol),
      false
    );
    act(() => {
      intersect?.(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver
      );
    });
    expect(cache.loader.setActive).toHaveBeenLastCalledWith(
      expect.any(Symbol),
      true
    );
    act(() => {
      intersect?.(
        [{ isIntersecting: false } as IntersectionObserverEntry],
        {} as IntersectionObserver
      );
    });
    expect(cache.loader.setActive).toHaveBeenLastCalledWith(
      expect.any(Symbol),
      false
    );
    fireEvent.focus(slider);
    expect(cache.loader.setActive).toHaveBeenLastCalledWith(
      expect.any(Symbol),
      true
    );
    arrive(0);
    expect(drawImage).toHaveBeenCalledOnce();
    act(() => {
      intersect?.(
        [{ isIntersecting: false } as IntersectionObserverEntry],
        {} as IntersectionObserver
      );
    });
    arrive(6);
    expect(drawImage).toHaveBeenCalledOnce();
    expect(cache.loader.setActive).toHaveBeenLastCalledWith(
      expect.any(Symbol),
      false
    );
    expect(cache.loader.release).not.toHaveBeenCalled();
    const token = cache.loader.setActive.mock.calls.at(-1)?.[0];
    cleanup();
    expect(cache.loader.release).toHaveBeenLastCalledWith(token);
    expect(disconnect).toHaveBeenCalledOnce();
    expect(cache.listeners.size).toBe(0);
  });
  it("does not draw offscreen cache updates until activated", () => {
    const slider = mountSpin(false);
    const bitmap = arrive(0);
    arrive(6);
    expect(drawImage).not.toHaveBeenCalled();
    expect(cache.loader.requestFrame).not.toHaveBeenCalled();
    expect(slider.getAttribute("data-displayed-frame")).toBe("poster");
    fireEvent.focus(slider);
    expect(drawImage).toHaveBeenCalledOnce();
    expect(drawImage).toHaveBeenLastCalledWith(bitmap, 0, 0, 1024, 1536);
    expect(slider.getAttribute("data-displayed-frame")).toBe("0");
  });

  it("does not repaint the same bitmap when unrelated cache versions arrive", () => {
    const slider = mountSpin();
    arrive(0);
    expect(drawImage).toHaveBeenCalledOnce();
    arrive(24);
    arrive(30);
    expect(drawImage).toHaveBeenCalledOnce();
    press(slider, "ArrowRight");
    expect(drawImage).toHaveBeenCalledOnce();
    arrive(1);
    expect(drawImage).toHaveBeenCalledTimes(2);
    expect(slider.getAttribute("data-displayed-frame")).toBe("1");
    arrive(36);
    expect(drawImage).toHaveBeenCalledTimes(2);
  });

  it("refines an idle frame at full resolution and closes the temporary bitmap", async () => {
    vi.useFakeTimers();
    const source = new Blob(["frame"]);
    cache.loader.getSource.mockReturnValue(source);
    const full = {
      close: vi.fn(),
      height: 1536,
      width: 1024,
    } as unknown as ImageBitmap;
    const decode = vi.fn().mockResolvedValue(full);
    vi.stubGlobal("createImageBitmap", decode);
    const slider = mountSpin();
    arrive(0);
    expect(slider.getAttribute("data-resolution")).toBe("preview");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(199);
    });
    expect(decode).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(decode).toHaveBeenCalledExactlyOnceWith(source);
    expect(drawImage).toHaveBeenLastCalledWith(full, 0, 0, 1024, 1536);
    expect(full.close).toHaveBeenCalledOnce();
    expect(slider.getAttribute("data-resolution")).toBe("full");
    const paints = drawImage.mock.calls.length;
    arrive(24);
    expect(drawImage).toHaveBeenCalledTimes(paints);
  });

  it("closes a stale idle decode without replacing the newer angle", async () => {
    vi.useFakeTimers();
    cache.loader.getSource.mockReturnValue(new Blob(["frame"]));
    const pending = Promise.withResolvers<ImageBitmap>();
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(() => pending.promise)
    );
    const slider = mountSpin();
    arrive(0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    press(slider, "ArrowRight", 6);
    const latest = arrive(6);
    const paints = drawImage.mock.calls.length;
    const stale = {
      close: vi.fn(),
      height: 1536,
      width: 1024,
    } as unknown as ImageBitmap;
    await act(async () => {
      pending.resolve(stale);
      await pending.promise;
    });
    expect(stale.close).toHaveBeenCalledOnce();
    expect(drawImage).toHaveBeenCalledTimes(paints);
    expect(drawImage).toHaveBeenLastCalledWith(latest, 0, 0, 1024, 1536);
    expect(slider.getAttribute("data-displayed-frame")).toBe("6");
    expect(slider.getAttribute("data-resolution")).toBe("preview");
  });

  it("allows only one pending full-resolution decode and then refines the latest angle", async () => {
    vi.useFakeTimers();
    cache.loader.getSource.mockReturnValue(new Blob(["frame"]));
    const pending = Promise.withResolvers<ImageBitmap>();
    const latestFull = {
      close: vi.fn(),
      height: 1536,
      width: 1024,
    } as unknown as ImageBitmap;
    const decode = vi
      .fn()
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValue(latestFull);
    vi.stubGlobal("createImageBitmap", decode);
    const slider = mountSpin();
    arrive(0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    press(slider, "ArrowRight", 6);
    arrive(6);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(decode).toHaveBeenCalledOnce();
    const obsolete = {
      close: vi.fn(),
      height: 1536,
      width: 1024,
    } as unknown as ImageBitmap;
    await act(async () => {
      pending.resolve(obsolete);
      await pending.promise;
    });
    expect(obsolete.close).toHaveBeenCalledOnce();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(decode).toHaveBeenCalledTimes(2);
    expect(drawImage).toHaveBeenLastCalledWith(latestFull, 0, 0, 1024, 1536);
    expect(latestFull.close).toHaveBeenCalledOnce();
    expect(slider.getAttribute("data-displayed-frame")).toBe("6");
    expect(slider.getAttribute("data-resolution")).toBe("full");
  });

  it("retains the preview when idle full-resolution decoding fails", async () => {
    vi.useFakeTimers();
    cache.loader.getSource.mockReturnValue(new Blob(["frame"]));
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn().mockRejectedValue(new Error("Decode failed"))
    );
    const slider = mountSpin();
    const preview = arrive(0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    expect(drawImage).toHaveBeenCalledOnce();
    expect(drawImage).toHaveBeenLastCalledWith(preview, 0, 0, 1024, 1536);
    expect(slider.getAttribute("data-resolution")).toBe("preview");
    expect(slider.getAttribute("data-displayed-frame")).toBe("0");
  });

  it("cancels an active animation when reduced motion is enabled live", () => {
    const listeners = new Set<() => void>();
    const media = {
      addEventListener: (_event: string, listener: () => void) =>
        listeners.add(listener),
      matches: false,
      removeEventListener: (_event: string, listener: () => void) =>
        listeners.delete(listener),
    };
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => media)
    );
    const callbacks = new Map<number, FrameRequestCallback>();
    let requestId = 0;
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      requestId += 1;
      callbacks.set(requestId, callback);
      return requestId;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => callbacks.delete(id));

    const slider = mountSpin();
    press(slider, "ArrowRight", 8);
    expect(callbacks.size).toBe(1);
    act(() => {
      const entry = callbacks.entries().next().value;
      if (entry) {
        callbacks.delete(entry[0]);
        entry[1](20);
      }
    });
    expect(slider.getAttribute("data-frame")).toBe("1");
    expect(callbacks.size).toBe(1);
    act(() => {
      media.matches = true;
      for (const listener of listeners) {
        listener();
      }
    });
    expect(callbacks.size).toBe(0);
    expect(slider.getAttribute("data-frame")).toBe("1");
    press(slider, "ArrowLeft");
    expect(slider.getAttribute("data-frame")).toBe("7");
    expect(callbacks.size).toBe(0);
    cleanup();
    expect(listeners.size).toBe(0);
  });

  it("keeps the selected silhouette until that exact first frame arrives", () => {
    const outline = {
      height: 1536,
      polygons: ["0,0 1024,0 1024,1536 0,1536"],
      width: 1024,
    };
    const status = vi.fn();
    render(
      <ProductSpin
        alt="Matching first paint"
        loadingOutlines={Array.from({ length: 72 }, () => outline)}
        onLoadStateChange={status}
        sizes="100vw"
        spin={spin}
      />
    );
    const slider = screen.getByRole("slider");
    fireEvent.focus(slider);
    arrive(6);
    expect(drawImage).not.toHaveBeenCalled();
    expect(screen.getByTestId("product-spin-loading")).toBeDefined();
    expect(status).toHaveBeenLastCalledWith("loading");
    const exact = arrive(0);
    expect(drawImage).toHaveBeenLastCalledWith(exact, 0, 0, 1024, 1536);
    expect(screen.queryByTestId("product-spin-loading")).toBeNull();
    expect(status).toHaveBeenLastCalledWith("ready");
  });

  it("retargets an unpainted silhouette when keyboard input beats decoding", () => {
    const outlines = Array.from({ length: 72 }, (_, index) => ({
      height: 1536,
      polygons: [`0,0 ${index + 1},0 0,10`],
      width: 1024,
    }));
    render(
      <ProductSpin
        alt="Pending keyboard navigation"
        loadingOutlines={outlines}
        sizes="100vw"
        spin={spin}
      />
    );
    const slider = screen.getByRole("slider");
    fireEvent.focus(slider);
    press(slider, "ArrowRight");
    arrive(0);
    expect(drawImage).not.toHaveBeenCalled();
    expect(
      screen
        .getByTestId("product-silhouette")
        .querySelector("polygon")
        ?.getAttribute("points")
    ).toBe(outlines[1].polygons[0]);
    const exact = arrive(1);
    expect(drawImage).toHaveBeenLastCalledWith(exact, 0, 0, 1024, 1536);
    expect(slider.getAttribute("data-displayed-frame")).toBe("1");
  });

  it("closes a full-resolution decode arriving after unmount without repainting", async () => {
    vi.useFakeTimers();
    cache.loader.getSource.mockReturnValue(new Blob(["frame"]));
    const pending = Promise.withResolvers<ImageBitmap>();
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(() => pending.promise)
    );
    mountSpin();
    arrive(0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    const paints = drawImage.mock.calls.length;
    cleanup();
    const late = {
      close: vi.fn(),
      height: 1536,
      width: 1024,
    } as unknown as ImageBitmap;
    await act(async () => {
      pending.resolve(late);
      await pending.promise;
    });
    expect(late.close).toHaveBeenCalledOnce();
    expect(drawImage).toHaveBeenCalledTimes(paints);
  });

  it("uses an available fallback after the requested first frame has terminally failed", () => {
    const outline = {
      height: 1536,
      polygons: ["0,0 1024,0 1024,1536 0,1536"],
      width: 1024,
    };
    const status = vi.fn();
    render(
      <ProductSpin
        alt="Partial preview"
        loadingOutlines={[outline]}
        onLoadStateChange={status}
        sizes="100vw"
        spin={spin}
      />
    );
    fireEvent.focus(screen.getByRole("slider"));
    cache.loader.loadingComplete = true;
    cache.loader.hasFailures = true;
    const fallback = arrive(6);
    expect(drawImage).toHaveBeenLastCalledWith(fallback, 0, 0, 1024, 1536);
    expect(screen.queryByTestId("product-spin-loading")).toBeNull();
    expect(status).toHaveBeenLastCalledWith("partial");
  });

  it("turns by mouse movement over the render, not by where the pointer enters", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        addEventListener: vi.fn(),
        matches: false,
        removeEventListener: vi.fn(),
      }))
    );
    const callbacks: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      callbacks.push(callback)
    );
    vi.stubGlobal("cancelAnimationFrame", () => {
      callbacks.length = 0;
    });
    let now = 0;
    const settle = () => {
      act(() => {
        while (callbacks.length > 0) {
          now += 20;
          callbacks.shift()?.(now);
        }
      });
    };
    // 720 px wide: 10 px of travel is one of the 72 frames.
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ height: 1080, width: 720, x: 0, y: 0 })
    );
    const slider = mountSpin();

    fireEvent.pointerEnter(slider, { clientX: 600, pointerType: "mouse" });
    fireEvent.pointerMove(slider, { clientX: 600, pointerType: "mouse" });
    settle();
    expect(slider.getAttribute("data-frame")).toBe("0");

    fireEvent.pointerMove(slider, { clientX: 630, pointerType: "mouse" });
    settle();
    expect(slider.getAttribute("data-frame")).toBe("3");

    fireEvent.pointerMove(slider, { clientX: 570, pointerType: "mouse" });
    settle();
    expect(slider.getAttribute("data-frame")).toBe("69");

    fireEvent.pointerLeave(slider, { pointerType: "mouse" });
    settle();
    expect(slider.getAttribute("data-frame")).toBe("0");
    fireEvent.pointerEnter(slider, { clientX: 100, pointerType: "mouse" });
    fireEvent.pointerMove(slider, { clientX: 100, pointerType: "mouse" });
    settle();
    expect(slider.getAttribute("data-frame")).toBe("0");
  });

  it("leaves vertical touch panning enabled and does not animate on reduced-motion hover", () => {
    const slider = mountSpin();
    expect(slider.classList.contains("touch-pan-y")).toBe(true);
    press(slider, "ArrowRight", 8);
    fireEvent.pointerEnter(slider, { clientX: 100, pointerType: "mouse" });
    fireEvent.pointerMove(slider, { clientX: 200, pointerType: "mouse" });
    fireEvent.pointerLeave(slider, { pointerType: "mouse" });
    expect(slider.getAttribute("data-frame")).toBe("8");
  });

  it("preserves manual touch drag angle on release and still scrubs on scroll while focused", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        addEventListener: vi.fn(),
        matches: false,
        removeEventListener: vi.fn(),
      }))
    );
    const callbacks: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      callbacks.push(callback)
    );
    vi.stubGlobal("cancelAnimationFrame", () => {
      callbacks.length = 0;
    });
    let now = 0;
    const settle = () => {
      act(() => {
        while (callbacks.length > 0) {
          now += 20;
          callbacks.shift()?.(now);
        }
      });
    };
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ height: 540, width: 360, x: 0, y: 0 })
    );

    const onAngleChange = vi.fn();
    const { rerender } = render(
      <ProductSpin
        alt="Stand 360"
        onAngleChange={onAngleChange}
        resetOnLeave={false}
        sizes="92vw"
        spin={{ ...spin, frameCount: 12 }}
        targetAngle={undefined}
      />
    );
    const slider = screen.getByRole("slider", { name: "Stand 360" });
    slider.setPointerCapture = vi.fn();

    // 1. Scroll sets hero angle to 30° (frame 1).
    rerender(
      <ProductSpin
        alt="Stand 360"
        onAngleChange={onAngleChange}
        resetOnLeave={false}
        sizes="92vw"
        spin={{ ...spin, frameCount: 12 }}
        targetAngle={30}
      />
    );
    settle();
    expect(slider.getAttribute("data-frame")).toBe("1");

    // 2. Touch drag half a width (+6 frames -> frame 7 = 210°) and release -> must NOT snap back to 30°.
    fireEvent.pointerDown(slider, {
      clientX: 40,
      pointerId: 1,
      pointerType: "touch",
    });
    fireEvent.pointerMove(slider, {
      clientX: 220,
      pointerId: 1,
      pointerType: "touch",
    });
    settle();
    expect(slider.getAttribute("data-frame")).toBe("7");
    fireEvent.pointerUp(slider, {
      clientX: 220,
      pointerId: 1,
      pointerType: "touch",
    });
    settle();
    expect(slider.getAttribute("data-frame")).toBe("7");

    // 3. Focusing the slider must NOT block subsequent scroll-driven targetAngle updates.
    fireEvent.focus(slider);
    rerender(
      <ProductSpin
        alt="Stand 360"
        onAngleChange={onAngleChange}
        resetOnLeave={false}
        sizes="92vw"
        spin={{ ...spin, frameCount: 12 }}
        targetAngle={240}
      />
    );
    settle();
    expect(slider.getAttribute("data-frame")).toBe("8");
  });

  it("paints full-resolution interactive frames immediately without a 200ms idle re-decode", async () => {
    vi.useFakeTimers();
    cache.loader.getSource.mockReturnValue(new Blob(["frame"]));
    const decode = vi.fn();
    vi.stubGlobal("createImageBitmap", decode);

    render(
      <ProductSpin
        alt="GYUL 360"
        fullResolutionInteractive
        sizes="56vw"
        spin={{ ...spin, frameCount: 24 }}
      />
    );
    const slider = screen.getByRole("slider", { name: "GYUL 360" });
    fireEvent.focus(slider);
    arrive(0);

    expect(cache.getSpinLoader).toHaveBeenCalledWith(
      expect.objectContaining({
        maxDecodeHeight: 1536,
        maxDecodeWidth: 1024,
      })
    );
    expect(slider.getAttribute("data-resolution")).toBe("full");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(decode).not.toHaveBeenCalled();
  });

  it("requests a Display P3 2D context only for P3 spins and falls back cleanly when unsupported", () => {
    const getContext = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockImplementation((_type: string, options?: unknown) => {
        if (
          typeof options === "object" &&
          options !== null &&
          "colorSpace" in options
        ) {
          throw new TypeError("Unsupported colorSpace");
        }
        return context as unknown as CanvasRenderingContext2D;
      });

    render(
      <ProductSpin
        alt="GYUL P3 render"
        sizes="100vw"
        spin={{ ...spin, colorSpace: "display-p3" }}
      />
    );
    const slider = screen.getByRole("slider", { name: "GYUL P3 render" });
    fireEvent.focus(slider);
    const bitmap = arrive(0);
    expect(getContext).toHaveBeenNthCalledWith(1, "2d", {
      colorSpace: "display-p3",
    });
    expect(getContext).toHaveBeenNthCalledWith(2, "2d");
    expect(drawImage).toHaveBeenLastCalledWith(bitmap, 0, 0, 1024, 1536);
    expect(slider.getAttribute("data-displayed-frame")).toBe("0");
  });

  it("uses the default sRGB 2D context for standard spins without requesting Display P3", () => {
    const getContext = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockReturnValue(context as unknown as CanvasRenderingContext2D);

    const slider = mountSpin();
    arrive(0);
    expect(getContext).toHaveBeenCalledExactlyOnceWith("2d");
    expect(slider.getAttribute("data-displayed-frame")).toBe("0");
  });

  it("applies subtle flywheel inertia coast after a fast touch flick", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        addEventListener: vi.fn(),
        matches: false,
        removeEventListener: vi.fn(),
      }))
    );
    const callbacks: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      callbacks.push(callback)
    );
    vi.stubGlobal("cancelAnimationFrame", () => {
      callbacks.length = 0;
    });
    let now = 0;
    const settle = () => {
      act(() => {
        while (callbacks.length > 0) {
          now += 50;
          callbacks.shift()?.(now);
        }
      });
    };
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ height: 540, width: 360, x: 0, y: 0 })
    );

    render(
      <ProductSpin
        alt="GYUL 360"
        resetOnLeave={false}
        sizes="92vw"
        spin={{ ...spin, frameCount: 24 }}
      />
    );
    const slider = screen.getByRole("slider", { name: "GYUL 360" });
    slider.setPointerCapture = vi.fn();

    let perfNow = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => perfNow);

    fireEvent.pointerDown(slider, {
      clientX: 40,
      pointerId: 1,
      pointerType: "touch",
    });
    perfNow = 1020;
    fireEvent.pointerMove(slider, {
      clientX: 85,
      pointerId: 1,
      pointerType: "touch",
    });
    perfNow = 1040;
    fireEvent.pointerMove(slider, {
      clientX: 130,
      pointerId: 1,
      pointerType: "touch",
    });
    settle();
    const frameAtRelease = Number(slider.getAttribute("data-frame"));
    expect(frameAtRelease).toBe(6);

    perfNow = 1045;
    fireEvent.pointerUp(slider, {
      clientX: 130,
      pointerId: 1,
      pointerType: "touch",
    });
    settle();
    expect(Number(slider.getAttribute("data-frame"))).toBeGreaterThan(
      frameAtRelease
    );
  });
});
