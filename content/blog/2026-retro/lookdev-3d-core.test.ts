// @vitest-environment jsdom
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { buildEdtBevelMapFromAlpha } from "@/components/business-card-holo-gl";
import {
  clientPointToNdc,
  collectSceneEnvMaterials,
  composeTransformMatrix,
  computeBudgetDpr,
  createSpringState,
  createWhitePlaceholderTexture,
  pickOBBIndex,
  resolveStableHoverIndex,
  snapSpring,
  stepSpringDHO,
  syncMaterialsEnv,
} from "./lookdev-3d-core";

describe("lookdev-3d-core", () => {
  it("converges closed-form DHO springs monotonically and stays stable even at huge dt", () => {
    const underdamped = createSpringState(0);
    const critical = createSpringState(0);
    const overdamped = createSpringState(0);

    for (let i = 0; i < 180; i += 1) {
      stepSpringDHO(underdamped, 1, 0.34, 0.74, 1, 1 / 60);
      stepSpringDHO(critical, 1, 0.34, 1, 1, 1 / 60);
      stepSpringDHO(overdamped, 1, 0.34, 1.35, 1, 1 / 60);
    }

    expect(Math.abs(underdamped.pos - 1)).toBeLessThan(1e-3);
    expect(Math.abs(critical.pos - 1)).toBeLessThan(1e-3);
    expect(Math.abs(overdamped.pos - 1)).toBeLessThan(1e-2);

    // Unconditional stability on massive frame drops (dt = 2.5s)
    const lagSpike = createSpringState(0);
    stepSpringDHO(lagSpike, 1, 0.3, 0.75, 1, 2.5);
    expect(Number.isFinite(lagSpike.pos)).toBe(true);
    expect(Math.abs(lagSpike.pos - 1)).toBeLessThan(1e-2);

    snapSpring(lagSpike, 4.2);
    expect(lagSpike.pos).toBe(4.2);
    expect(lagSpike.vel).toBe(0);
  });

  it("scales spring inertia proportionally to physical mass (heavier titanium/Dune lags lighter paper)", () => {
    const light = createSpringState(0);
    const heavy = createSpringState(0);

    for (let i = 0; i < 8; i += 1) {
      stepSpringDHO(light, 1, 0.34, 0.85, 0.85, 1 / 60);
      stepSpringDHO(heavy, 1, 0.34, 0.85, 2.1, 1 / 60);
    }

    expect(light.pos).toBeGreaterThan(heavy.pos + 0.12);
  });

  it("caps pixel budget DPR cleanly in v2 while allowing baseline up to 2.5", () => {
    const prevDpr = window.devicePixelRatio;
    Object.defineProperty(window, "devicePixelRatio", {
      configurable: true,
      value: 3,
    });
    try {
      expect(computeBudgetDpr(1600, 900, "v2")).toBeLessThanOrEqual(2);
      expect(computeBudgetDpr(1600, 900, "v2")).toBeGreaterThanOrEqual(1);
      expect(computeBudgetDpr(1600, 900, "baseline")).toBe(2.5);
    } finally {
      Object.defineProperty(window, "devicePixelRatio", {
        configurable: true,
        value: prevDpr,
      });
    }
  });

  it("builds a smooth symmetric C2 EDT bevel & outer deboss groove without ctx.filter", () => {
    const size = 64;
    const rgba = new Uint8ClampedArray(size * size * 4);
    const cx = 32;
    const cy = 32;
    const radius = 14;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const inside = Math.hypot(x - cx, y - cy) <= radius;
        rgba[(y * size + x) * 4 + 3] = inside ? 255 : 0;
      }
    }

    const packed = buildEdtBevelMapFromAlpha(rgba, size);
    const sampleR = (x: number, y: number) => packed[(y * size + x) * 4];
    const sampleA = (x: number, y: number) => packed[(y * size + x) * 4 + 3];

    // Center plateau hits 255, far exterior hits 0, rim sits near 128
    expect(sampleR(cx, cy)).toBe(255);
    expect(sampleA(cx, cy)).toBe(255);
    expect(sampleR(2, 2)).toBe(0);
    expect(sampleA(2, 2)).toBe(0);

    // Strictly monotonic rise from exterior groove -> rim -> interior crown
    expect(sampleR(cx + radius + 2, cy)).toBeGreaterThan(0);
    expect(sampleR(cx + radius + 1, cy)).toBeGreaterThan(
      sampleR(cx + radius + 2, cy)
    );
    expect(sampleR(cx + radius - 2, cy)).toBeGreaterThan(
      sampleR(cx + radius + 1, cy)
    );
    expect(sampleR(cx, cy)).toBeGreaterThanOrEqual(
      sampleR(cx + radius - 2, cy)
    );

    // Radial symmetry across left/right sides
    expect(
      Math.abs(sampleR(cx - radius + 2, cy) - sampleR(cx + radius - 2, cy))
    ).toBeLessThanOrEqual(2);
  });

  it("raycasts 3D OBBs with exact perspective side faces and true depth occlusion", () => {
    const camera = new THREE.PerspectiveCamera(20, 2, 0.1, 50);
    camera.position.set(0, 1, 8);
    camera.lookAt(0, 1, 0);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();

    // Closed standing book to the right of camera center (exposes left side cover in perspective)
    const bookBox = new THREE.Box3(
      new THREE.Vector3(-0.12, 0, -0.7),
      new THREE.Vector3(0.12, 2.0, 0.7)
    );
    const frontBook = composeTransformMatrix(
      { rotX: 0, rotY: 0, rotZ: 0, scale: 1, x: 1.0, y: 0, z: 0.3 },
      new THREE.Matrix4()
    );
    const backBook = composeTransformMatrix(
      { rotX: 0, rotY: 0, rotZ: 0, scale: 1, x: 1.0, y: 0, z: -0.6 },
      new THREE.Matrix4()
    );
    const items = [
      { localBox: bookBox, matrixWorld: backBook },
      { localBox: bookBox, matrixWorld: frontBook },
    ];

    // Project a point on the visible LEFT side cover (-x, z=0) of frontBook
    const sidePt = new THREE.Vector3(-0.12, 1.0, 0)
      .applyMatrix4(frontBook)
      .project(camera);
    expect(pickOBBIndex(sidePt.x, sidePt.y, camera, items)).toBe(1);

    // Project spine center (+z) — frontBook occludes backBook at the same X
    const spinePt = new THREE.Vector3(0, 1.0, 0.7)
      .applyMatrix4(frontBook)
      .project(camera);
    expect(pickOBBIndex(spinePt.x, spinePt.y, camera, items)).toBe(1);

    // Far empty left margin misses all books
    expect(pickOBBIndex(-0.95, 0, camera, items)).toBeNull();

    // Client point NDC helper rejects out-of-bounds points
    const rect = { height: 400, left: 100, top: 50, width: 800 };
    expect(clientPointToNdc(500, 250, rect)).toEqual({ x: 0, y: 0 });
    expect(clientPointToNdc(50, 250, rect)).toBeNull();
  });

  it("prevents hover ping-pong via rest-slot hysteresis while handing off cleanly to neighbors", () => {
    // 1. Entering closed item 1 -> hovers 1
    expect(
      resolveStableHoverIndex({
        activeIndex: 2,
        currentHover: null,
        liveHit: 1,
        restHit: 1,
      })
    ).toBe(1);

    // 2. While hovered, item 1 shifts slightly so liveHit falls into gap (null) or active item (2),
    //    but stationary pointer is STILL over item 1's rest slot -> MUST remain locked on 1!
    expect(
      resolveStableHoverIndex({
        activeIndex: 2,
        currentHover: 1,
        liveHit: null,
        restHit: 1,
      })
    ).toBe(1);
    expect(
      resolveStableHoverIndex({
        activeIndex: 2,
        currentHover: 1,
        liveHit: 2,
        restHit: 1,
      })
    ).toBe(1);

    // 3. Moving pointer onto neighbor 0 (restHit !== 1) -> hands off immediately to 0
    expect(
      resolveStableHoverIndex({
        activeIndex: 2,
        currentHover: 1,
        liveHit: 0,
        restHit: 0,
      })
    ).toBe(0);

    // 4. Moving pointer onto active open book 2 -> clears hover cleanly
    expect(
      resolveStableHoverIndex({
        activeIndex: 2,
        currentHover: 1,
        liveHit: 2,
        restHit: 2,
      })
    ).toBeNull();
  });

  it("creates a 1x1 sRGB white placeholder texture and syncs cached env materials cleanly", () => {
    const tex = createWhitePlaceholderTexture();
    expect(tex.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(tex.image.width).toBe(1);
    expect(tex.image.height).toBe(1);

    const scene = new THREE.Scene();
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const stdMat = new THREE.MeshStandardMaterial();
    stdMat.userData.baseEnvIntensity = 0.8;
    const basicMat = new THREE.MeshBasicMaterial();
    scene.add(new THREE.Mesh(geo, [stdMat, basicMat]));

    const mats = collectSceneEnvMaterials(scene);
    expect(mats).toHaveLength(1);
    expect(mats[0]).toBe(stdMat);

    syncMaterialsEnv(mats, scene, tex, 1.25, "v2");
    expect(stdMat.envMap).toBe(tex);
    expect(stdMat.envMapIntensity).toBeCloseTo(1.0, 5);
    expect(scene.environment).toBeNull();

    geo.dispose();
    stdMat.dispose();
    basicMat.dispose();
    tex.dispose();
  });
});
