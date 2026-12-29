// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ResumeLoading from "@/app/[locale]/resume/loading";

import type { BusinessCardCopy } from "./business-card-3d";
import { BusinessCard3D } from "./business-card-3d";

const globalFlags = globalThis as Record<string, unknown>;
globalFlags.__UI_SDK_STRICT__ = true;

const GITHUB_LINK_RE = /GitHub/iu;

const copy: BusinessCardCopy = {
  focus: "AI 인프라 · 에이전트 · 오브젝트",
  linksLabel: "연락처 및 활동 링크",
  location: "서울, 대한민국",
  primaryName: "민웅기",
  role: "소프트웨어 엔지니어 · 피터메이드",
  secondaryName: "Woonggi Min",
  sectionLabel: "3D 명함",
  stageLabel:
    "minpeter 3D 명함 — 드래그하거나 화살표 키로 회전하고, 스페이스 키로 뒤집을 수 있습니다",
};

let reducedMotionMatches = false;

interface MockClock {
  stepFrames: (frames: number, frameMs?: number) => void;
}

function installMockRaf(): { clock: MockClock; restore: () => void } {
  let nowMs = 1000;
  let nextId = 1;
  const callbacks = new Map<number, FrameRequestCallback>();

  const nowSpy = vi.spyOn(performance, "now").mockImplementation(() => nowMs);
  const rafSpy = vi
    .spyOn(window, "requestAnimationFrame")
    .mockImplementation((cb) => {
      const id = nextId;
      nextId += 1;
      callbacks.set(id, cb);
      return id;
    });
  const cafSpy = vi
    .spyOn(window, "cancelAnimationFrame")
    .mockImplementation((id) => {
      callbacks.delete(id);
    });

  return {
    clock: {
      stepFrames(frames: number, frameMs = 16) {
        act(() => {
          for (let i = 0; i < frames; i += 1) {
            if (callbacks.size === 0) {
              break;
            }
            nowMs += frameMs;
            const batch = [...callbacks.entries()];
            callbacks.clear();
            for (const [, cb] of batch) {
              cb(nowMs);
            }
          }
        });
      },
    },
    restore() {
      nowSpy.mockRestore();
      rafSpy.mockRestore();
      cafSpy.mockRestore();
    },
  };
}

beforeEach(() => {
  reducedMotionMatches = false;
  Element.prototype.getAnimations = () => [];
  Element.prototype.checkVisibility = () => true;
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null
  ) as unknown as typeof HTMLCanvasElement.prototype.getContext;

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn((query: string) => ({
      addEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
      matches:
        query === "(prefers-reduced-motion: reduce)" && reducedMotionMatches,
      media: query,
      onchange: null,
      removeEventListener: vi.fn(),
    })),
    writable: true,
  });
});

afterEach(() => {
  cleanup();
});

function createFakeWebGlContext() {
  const drawArrays = vi.fn();
  const deleteProgram = vi.fn();
  const deleteBuffer = vi.fn();
  const deleteTexture = vi.fn();
  const texImage2D = vi.fn();
  const isContextLost = vi.fn(() => false);
  const gl = {
    ARRAY_BUFFER: 0x88_92,
    CLAMP_TO_EDGE: 0x81_2f,
    COLOR_BUFFER_BIT: 0x40_00,
    COMPILE_STATUS: 0x8b_81,
    FLOAT: 0x14_06,
    FRAGMENT_SHADER: 0x8b_30,
    LINEAR: 0x26_01,
    LINEAR_MIPMAP_LINEAR: 0x27_03,
    LINK_STATUS: 0x8b_82,
    RGBA: 0x19_08,
    SCISSOR_TEST: 0x0c_11,
    STATIC_DRAW: 0x88_e4,
    TEXTURE0: 0x84_c0,
    TEXTURE_2D: 0x0d_e1,
    TEXTURE_MAG_FILTER: 0x28_00,
    TEXTURE_MIN_FILTER: 0x28_01,
    TEXTURE_WRAP_S: 0x28_02,
    TEXTURE_WRAP_T: 0x28_03,
    TRIANGLES: 0x00_04,
    UNSIGNED_BYTE: 0x14_01,
    VERTEX_SHADER: 0x8b_31,
    activeTexture: vi.fn(),
    attachShader: vi.fn(),
    bindBuffer: vi.fn(),
    bindTexture: vi.fn(),
    bufferData: vi.fn(),
    clear: vi.fn(),
    clearColor: vi.fn(),
    compileShader: vi.fn(),
    createBuffer: vi.fn(() => ({})),
    createProgram: vi.fn(() => ({})),
    createShader: vi.fn(() => ({})),
    createTexture: vi.fn(() => ({})),
    deleteBuffer,
    deleteProgram,
    deleteShader: vi.fn(),
    deleteTexture,
    disable: vi.fn(),
    drawArrays,
    enable: vi.fn(),
    enableVertexAttribArray: vi.fn(),
    generateMipmap: vi.fn(),
    getAttribLocation: vi.fn(() => 0),
    getProgramParameter: vi.fn(() => true),
    getShaderParameter: vi.fn(() => true),
    getUniformLocation: vi.fn(() => ({})),
    isContextLost,
    linkProgram: vi.fn(),
    scissor: vi.fn(),
    shaderSource: vi.fn(),
    texImage2D,
    texParameteri: vi.fn(),
    uniform1f: vi.fn(),
    uniform1i: vi.fn(),
    uniform2f: vi.fn(),
    uniform4f: vi.fn(),
    useProgram: vi.fn(),
    vertexAttribPointer: vi.fn(),
    viewport: vi.fn(),
  } as unknown as WebGLRenderingContext;

  return {
    deleteBuffer,
    deleteProgram,
    deleteTexture,
    drawArrays,
    gl,
    isContextLost,
    texImage2D,
  };
}

function createFake2dContext() {
  const pixelData = new Uint8ClampedArray(512 * 512 * 4);
  return {
    clearRect: vi.fn(),
    fill: vi.fn(),
    fillStyle: "",
    filter: "none",
    getImageData: vi.fn(() => ({ data: pixelData })),
    restore: vi.fn(),
    save: vi.fn(),
    scale: vi.fn(),
    setTransform: vi.fn(),
    translate: vi.fn(),
  } as unknown as CanvasRenderingContext2D;
}

function installFakePath2D() {
  const hadPath2D = "Path2D" in globalThis;
  const previousPath2D = globalFlags.Path2D;
  globalFlags.Path2D = class FakePath2D {
    path: string;
    constructor(path = "") {
      this.path = path;
    }
  };
  return () => {
    if (hadPath2D) {
      globalFlags.Path2D = previousPath2D;
    } else {
      Reflect.deleteProperty(globalFlags, "Path2D");
    }
  };
}

function renderCard() {
  return render(
    <NextIntlClientProvider locale="ko" messages={{}}>
      <BusinessCard3D copy={copy} />
    </NextIntlClientProvider>
  );
}

describe("BusinessCard3D", () => {
  it("renders only the card without outer toolbar or toggle buttons", () => {
    renderCard();

    const stage = screen.getByTestId("resume-card-stage");
    const front = screen.getByTestId("resume-card-front");
    const back = screen.getByTestId("resume-card-back");

    expect(stage.dataset.side).toBe("front");
    expect(front.dataset.active).toBe("");
    expect(back.dataset.active).toBeUndefined();
    expect(front.hasAttribute("inert")).toBe(false);
    expect(back.hasAttribute("inert")).toBe(true);
    expect(screen.queryByText("앞면")).toBeNull();
    expect(screen.queryByText("뒷면")).toBeNull();
    expect(screen.getByText("민웅기")).toBeDefined();
    expect(screen.getByText("Woonggi Min")).toBeDefined();
    expect(screen.getByTestId("resume-holo-front")).toBeDefined();
    expect(screen.queryByTestId("resume-holo-back")).toBeNull();
    expect(stage.style.getPropertyValue("--ry")).toBe("-8.00deg");
    expect(stage.style.getPropertyValue("--foil-stop-1")).toContain("hsl(");
  });

  it("drives a WebGL metallic logo shader lifecycle when a WebGL context is available", () => {
    const {
      deleteBuffer,
      deleteProgram,
      deleteTexture,
      drawArrays,
      gl: fakeGl,
      texImage2D,
    } = createFakeWebGlContext();
    const fake2d = createFake2dContext();
    const restorePath2D = installFakePath2D();

    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockImplementation(((contextId: string) => {
        if (contextId === "webgl") {
          return fakeGl;
        }
        if (contextId === "2d") {
          return fake2d;
        }
        return null;
      }) as typeof HTMLCanvasElement.prototype.getContext);

    try {
      const { unmount } = renderCard();
      const stage = screen.getByTestId("resume-card-stage");
      expect(stage.dataset.webgl).toBe("ready");
      expect(texImage2D).toHaveBeenCalledWith(
        fakeGl.TEXTURE_2D,
        0,
        fakeGl.RGBA,
        512,
        512,
        0,
        fakeGl.RGBA,
        fakeGl.UNSIGNED_BYTE,
        expect.any(Uint8Array)
      );
      expect(drawArrays).toHaveBeenCalled();

      unmount();
      expect(deleteTexture).toHaveBeenCalledTimes(1);
      expect(deleteBuffer).toHaveBeenCalledTimes(1);
      expect(deleteProgram).toHaveBeenCalledTimes(1);
    } finally {
      getContextSpy.mockRestore();
      restorePath2D();
    }
  });

  it("keeps the SVG foil fallback when bevel map rasterization is unavailable", () => {
    const { drawArrays, gl: fakeGl, texImage2D } = createFakeWebGlContext();
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockImplementation(((contextId: string) =>
        contextId === "webgl"
          ? fakeGl
          : null) as typeof HTMLCanvasElement.prototype.getContext);

    try {
      renderCard();
      const stage = screen.getByTestId("resume-card-stage");
      expect(stage.dataset.webgl).toBeUndefined();
      expect(texImage2D).not.toHaveBeenCalled();
      expect(drawArrays).not.toHaveBeenCalled();
    } finally {
      getContextSpy.mockRestore();
    }
  });

  it("clears data-webgl on webglcontextlost and restores cleanly on webglcontextrestored", () => {
    const {
      deleteBuffer,
      deleteProgram,
      deleteTexture,
      drawArrays,
      gl: fakeGl,
      isContextLost,
    } = createFakeWebGlContext();
    const fake2d = createFake2dContext();
    const restorePath2D = installFakePath2D();

    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockImplementation(((contextId: string) => {
        if (contextId === "webgl") {
          return fakeGl;
        }
        if (contextId === "2d") {
          return fake2d;
        }
        return null;
      }) as typeof HTMLCanvasElement.prototype.getContext);

    try {
      const { unmount } = renderCard();
      const stage = screen.getByTestId("resume-card-stage");
      const canvas = screen.getByTestId("resume-holo-front");

      expect(stage.dataset.webgl).toBe("ready");
      const initialDraws = drawArrays.mock.calls.length;

      isContextLost.mockReturnValue(true);
      const lostEvent = new Event("webglcontextlost", { cancelable: true });
      act(() => {
        canvas.dispatchEvent(lostEvent);
      });

      expect(lostEvent.defaultPrevented).toBe(true);
      expect(stage.dataset.webgl).toBeUndefined();

      isContextLost.mockReturnValue(false);
      act(() => {
        canvas.dispatchEvent(new Event("webglcontextrestored"));
      });

      expect(stage.dataset.webgl).toBe("ready");
      expect(drawArrays.mock.calls.length).toBeGreaterThan(initialDraws);

      unmount();
      expect(deleteTexture).toHaveBeenCalledTimes(1);
      expect(deleteBuffer).toHaveBeenCalledTimes(1);
      expect(deleteProgram).toHaveBeenCalledTimes(1);
    } finally {
      getContextSpy.mockRestore();
      restorePath2D();
    }
  });

  it("animates a spring Z-arc flip on tap and allows clicking links vs dragging from links", () => {
    const { clock, restore } = installMockRaf();
    try {
      renderCard();

      const stage = screen.getByTestId("resume-card-stage");
      const slot = screen.getByTestId("resume-card-slot");
      const control = screen.getByTestId("resume-card-control");
      fireEvent.pointerDown(control, {
        button: 0,
        clientX: 120,
        clientY: 90,
        pointerId: 1,
        pointerType: "mouse",
      });
      fireEvent.pointerUp(control, {
        button: 0,
        clientX: 120,
        clientY: 90,
        pointerId: 1,
        pointerType: "mouse",
      });
      fireEvent.click(control);

      expect(stage.dataset.side).toBe("back");
      clock.stepFrames(8);
      const midTz = Number.parseFloat(stage.style.getPropertyValue("--tz"));
      expect(midTz).toBeGreaterThan(2);

      clock.stepFrames(90);
      expect(stage.style.getPropertyValue("--ry")).toBe("188.00deg");

      const githubLink = screen.getByRole("link", { name: GITHUB_LINK_RE });
      let linkClicked = false;
      githubLink.addEventListener("click", (event) => {
        event.preventDefault();
        linkClicked = true;
      });

      fireEvent.pointerDown(githubLink, {
        button: 0,
        clientX: 80,
        clientY: 100,
        pointerId: 2,
        pointerType: "mouse",
      });
      fireEvent.pointerUp(githubLink, {
        button: 0,
        clientX: 80,
        clientY: 100,
        pointerId: 2,
        pointerType: "mouse",
      });
      fireEvent.click(githubLink);
      expect(linkClicked).toBe(true);
      expect(stage.dataset.side).toBe("back");

      linkClicked = false;
      fireEvent.pointerDown(githubLink, {
        button: 0,
        clientX: 80,
        clientY: 100,
        pointerId: 3,
        pointerType: "mouse",
      });
      fireEvent.pointerMove(slot, {
        clientX: 290,
        clientY: 96,
        pointerId: 3,
        pointerType: "mouse",
      });
      clock.stepFrames(6);
      fireEvent.pointerUp(slot, {
        clientX: 290,
        clientY: 96,
        pointerId: 3,
        pointerType: "mouse",
      });
      fireEvent.click(githubLink);
      clock.stepFrames(90);

      expect(linkClicked).toBe(false);
      expect(stage.dataset.side).toBe("front");
    } finally {
      restore();
    }
  });

  it("orbits smoothly on horizontal drag and settles to the nearest face", () => {
    const { clock, restore } = installMockRaf();
    try {
      renderCard();

      const stage = screen.getByTestId("resume-card-stage");
      const slot = screen.getByTestId("resume-card-slot");
      fireEvent.pointerDown(slot, {
        button: 0,
        clientX: 40,
        clientY: 100,
        pointerId: 5,
        pointerType: "touch",
      });
      fireEvent.pointerMove(slot, {
        clientX: 260,
        clientY: 90,
        pointerId: 5,
        pointerType: "touch",
      });

      expect(stage.dataset.dragging).toBe("");
      expect(stage.dataset.side).toBe("back");

      clock.stepFrames(6);
      fireEvent.pointerUp(slot, {
        clientX: 260,
        clientY: 90,
        pointerId: 5,
        pointerType: "touch",
      });
      expect(stage.dataset.dragging).toBeUndefined();
      expect(stage.dataset.side).toBe("back");

      clock.stepFrames(90);
      expect(stage.style.getPropertyValue("--ry")).toBe("188.00deg");
    } finally {
      restore();
    }
  });

  it("supports keyboard orbit, flip, and reset on the 3D card control", () => {
    const { clock, restore } = installMockRaf();
    try {
      renderCard();

      const stage = screen.getByTestId("resume-card-stage");
      const control = screen.getByTestId("resume-card-control");
      control.focus();

      fireEvent.keyDown(control, { key: "ArrowRight" });
      fireEvent.keyDown(control, { key: "ArrowRight" });
      fireEvent.keyDown(control, { key: "ArrowRight" });
      clock.stepFrames(90);
      expect(stage.style.getPropertyValue("--ry")).toBe("90.00deg");

      fireEvent.keyDown(control, { key: "ArrowRight" });
      expect(stage.dataset.side).toBe("back");

      fireEvent.keyDown(control, { key: "Escape" });
      clock.stepFrames(90);
      expect(stage.dataset.side).toBe("front");
      expect(stage.style.getPropertyValue("--ry")).toBe("-8.00deg");

      fireEvent.click(control);
      clock.stepFrames(90);
      expect(stage.dataset.side).toBe("back");
    } finally {
      restore();
    }
  });

  it("flips to the opposite face after keyboard arrow rotation past 90 degrees", () => {
    const { clock, restore } = installMockRaf();
    try {
      renderCard();

      const stage = screen.getByTestId("resume-card-stage");
      const control = screen.getByTestId("resume-card-control");
      control.focus();

      for (let i = 0; i < 4; i += 1) {
        fireEvent.keyDown(control, { key: "ArrowRight" });
      }
      clock.stepFrames(90);
      expect(stage.dataset.side).toBe("back");
      expect(stage.style.getPropertyValue("--ry")).toBe("120.00deg");

      fireEvent.click(control);
      clock.stepFrames(90);
      expect(stage.dataset.side).toBe("front");
      expect(stage.style.getPropertyValue("--ry")).toBe("352.00deg");

      fireEvent.keyDown(control, { key: "Escape" });
      clock.stepFrames(90);
      expect(stage.dataset.side).toBe("front");

      for (let i = 0; i < 4; i += 1) {
        fireEvent.keyDown(control, { key: "ArrowLeft" });
      }
      clock.stepFrames(90);
      expect(stage.dataset.side).toBe("back");
      expect(stage.style.getPropertyValue("--ry")).toBe("-120.00deg");

      fireEvent.click(control);
      clock.stepFrames(90);
      expect(stage.dataset.side).toBe("front");
      expect(stage.style.getPropertyValue("--ry")).toBe("-8.00deg");
    } finally {
      restore();
    }
  });

  it("removes resting tilt and snaps immediately when prefers-reduced-motion is enabled", () => {
    reducedMotionMatches = true;
    renderCard();

    const stage = screen.getByTestId("resume-card-stage");
    const control = screen.getByTestId("resume-card-control");
    expect(stage.style.getPropertyValue("--rx")).toBe("0.00deg");
    expect(stage.style.getPropertyValue("--ry")).toBe("0.00deg");

    fireEvent.click(control);
    expect(stage.dataset.side).toBe("back");
    expect(stage.style.getPropertyValue("--ry")).toBe("180.00deg");
  });

  it("exposes the named ui-sdk card control to an agent and flips via agent.act", async () => {
    const agent = createAgent();
    renderCard();

    const components = agent
      .snapshot()
      .filter((entry) => !entry.offPage && entry.component !== "more");

    expect(components.length).toBeGreaterThan(0);
    for (const entry of components) {
      expect(
        entry.label,
        `${entry.component} ${entry.ref} has no name`
      ).toBeTruthy();
    }

    const labels = components.map((entry) => entry.label);
    expect(labels).toContain(copy.stageLabel);

    const prevActEnv = globalFlags.IS_REACT_ACT_ENVIRONMENT;
    globalFlags.IS_REACT_ACT_ENVIRONMENT = false;
    try {
      const result = await agent.act({
        steps: [{ action: "press", ref: copy.stageLabel }],
      });
      expect(result.ok).toBe(true);
    } finally {
      globalFlags.IS_REACT_ACT_ENVIRONMENT = prevActEnv;
    }

    expect(screen.getByTestId("resume-card-stage").dataset.side).toBe("back");
  });

  it("renders a card-only skeleton on the resume loading route", () => {
    const { container } = render(<ResumeLoading />);
    expect(container.querySelector("[aria-busy='true']")).not.toBeNull();
    const cardSkeleton = screen.getByTestId("resume-card-skeleton");
    expect(cardSkeleton).toBeDefined();
    expect(cardSkeleton.querySelector("[data-slot='skeleton']")).not.toBeNull();
    expect(cardSkeleton.querySelector("button, a")).toBeNull();
  });
});
