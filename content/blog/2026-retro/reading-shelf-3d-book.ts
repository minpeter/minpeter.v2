import * as THREE from "three";
import type {
  AnalyticShadowUniforms,
  LookdevMode,
  MicroSurfacePair,
  SlotAOUniforms,
} from "./lookdev-3d-core";
import {
  applyPhysicalLookdevPatch,
  bindMaterialEnv,
  buildClothWeaveMaps,
  buildPageStrataMaps,
  buildPaperFiberMaps,
  createAnalyticShadowMaterial,
  createSlotAOUniforms,
  createStudioEnvHandle,
  createWhitePlaceholderTexture,
  makeSeededRand,
} from "./lookdev-3d-core";
import type { BookMaterialFinish, ShelfBook } from "./reading-shelf-data";
import { KYOBO_RECEIPT_BOOKMARK } from "./reading-shelf-data";

/** 100mm = 1.0 world unit (keeps camera & lighting numerically clean). */
export const MM_TO_WORLD = 0.01;

export interface SharedBookAssets {
  baselineBumpMaps: Record<BookMaterialFinish, THREE.CanvasTexture> | null;
  microMaps: Record<BookMaterialFinish, MicroSurfacePair> | null;
  pageForeTex: THREE.CanvasTexture;
  pageStrata: ReturnType<typeof buildPageStrataMaps> | null;
  pageTopTex: THREE.CanvasTexture;
  shadowTex: THREE.CanvasTexture;
  whitePlaceholder: THREE.DataTexture;
}

export interface RibbonVerletState {
  anchorX: number;
  anchorY: number;
  anchorZ: number;
  mesh: THREE.Mesh;
  nodes: Array<{
    ox: number;
    oy: number;
    oz: number;
    x: number;
    y: number;
    z: number;
  }>;
  segLen: number;
}

export interface BookRig {
  book: ShelfBook;
  coverAlbedoColor: THREE.Color;
  group: THREE.Group;
  height: number;
  maxHalfSpan: number;
  receiptBaseZ: Float32Array | null;
  receiptMesh: THREE.Mesh | null;
  ribbon: RibbonVerletState | null;
  shadowMesh: THREE.Mesh;
  slotAO: SlotAOUniforms | null;
  thickness: number;
  width: number;
}

interface FinishSpec {
  bumpScale: number;
  diffuseRoughness: number;
  envIntensity: number;
  metalness: number;
  roughness: number;
  sheen: number;
  sheenRoughness: number;
  specularIntensity: number;
}

const BASELINE_SPECS: Record<
  BookMaterialFinish,
  { bumpScale: number; metalness: number; roughness: number }
> = {
  cloth: { bumpScale: 0.022, metalness: 0.02, roughness: 0.84 },
  foil: { bumpScale: 0.005, metalness: 0.14, roughness: 0.48 },
  kraft: { bumpScale: 0.016, metalness: 0.01, roughness: 0.88 },
  matte: { bumpScale: 0.005, metalness: 0.04, roughness: 0.64 },
  uncoated: { bumpScale: 0.011, metalness: 0.01, roughness: 0.86 },
};

const PHYSICAL_SPECS: Record<BookMaterialFinish, FinishSpec> = {
  cloth: {
    bumpScale: 0.018,
    diffuseRoughness: 0.72,
    envIntensity: 0.56,
    metalness: 0,
    roughness: 0.88,
    sheen: 0.44,
    sheenRoughness: 0.68,
    specularIntensity: 0.28,
  },
  foil: {
    bumpScale: 0.004,
    diffuseRoughness: 0.62,
    envIntensity: 1.4,
    metalness: 1, // modulated by Canvas HSV foil metalnessMap (0 on black stock, 0.80 on gold)
    roughness: 1, // modulated by Canvas ORM roughnessMap (0.84 stock, 0.28 satin gold)
    sheen: 0.24,
    sheenRoughness: 0.78,
    specularIntensity: 0.34,
  },
  kraft: {
    bumpScale: 0.014,
    diffuseRoughness: 0.84,
    envIntensity: 0.44,
    metalness: 0,
    roughness: 0.9,
    sheen: 0.28,
    sheenRoughness: 0.84,
    specularIntensity: 0.22,
  },
  matte: {
    bumpScale: 0.0045,
    diffuseRoughness: 0.36,
    envIntensity: 0.62,
    metalness: 0,
    roughness: 0.64,
    sheen: 0.16,
    sheenRoughness: 0.64,
    specularIntensity: 0.5,
  },
  uncoated: {
    bumpScale: 0.01,
    diffuseRoughness: 0.68,
    envIntensity: 0.48,
    metalness: 0,
    roughness: 0.85,
    sheen: 0.24,
    sheenRoughness: 0.8,
    specularIntensity: 0.3,
  },
};

const GOLD_F82: [number, number, number] = [0.99, 0.86, 0.52];

const imageCache = new Map<string, Promise<HTMLImageElement>>();

function loadCachedImage(src: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(src);
  if (existing) {
    return existing;
  }
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.decoding = "async";
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => {
      imageCache.delete(src);
      reject(err);
    };
    img.src = src;
  });
  imageCache.set(src, promise);
  return promise;
}

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function sampleBaselineBump(
  finish: BookMaterialFinish,
  x: number,
  y: number,
  size: number,
  rand: () => number
): number {
  let v = 128;
  if (finish === "kraft") {
    v += Math.sin((x / size) * Math.PI * 52) * 34 + (rand() - 0.5) * 34;
  } else if (finish === "cloth") {
    const weaveX = Math.sin((x / size) * Math.PI * 96) * 26;
    const weaveY = Math.sin((y / size) * Math.PI * 96) * 26;
    v += weaveX + weaveY + (rand() - 0.5) * 44;
  } else if (finish === "uncoated") {
    v += (rand() - 0.5) * 46;
  } else {
    v += (rand() - 0.5) * 18;
  }
  return Math.max(0, Math.min(255, Math.round(v)));
}

function buildBaselineBumpTexture(
  finish: BookMaterialFinish
): THREE.CanvasTexture {
  const size = 256;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const rand = makeSeededRand(finish.charCodeAt(0) * 9973);
    const imgData = ctx.createImageData(size, size);
    const d = imgData.data;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const clamped = sampleBaselineBump(finish, x, y, size, rand);
        const i = (y * size + x) * 4;
        d[i] = clamped;
        d[i + 1] = clamped;
        d[i + 2] = clamped;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(finish === "cloth" ? 3.5 : 2.5, finish === "cloth" ? 5 : 3.5);
  tex.needsUpdate = true;
  return tex;
}

function buildBaselinePageTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const rand = makeSeededRand(4111);
    ctx.fillStyle = "#f2ece0";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 2) {
      const tone = 222 + Math.round(rand() * 24);
      const r = Math.min(250, tone + 5);
      const g = Math.min(244, tone);
      const b = Math.max(198, tone - 14);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(i, 0, 1.6, h);
    }
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, "rgba(42, 34, 24, 0.16)");
    grad.addColorStop(0.08, "rgba(42, 34, 24, 0.02)");
    grad.addColorStop(0.92, "rgba(42, 34, 24, 0.02)");
    grad.addColorStop(1, "rgba(42, 34, 24, 0.16)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function buildShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.04,
      size * 0.5,
      size * 0.5,
      size * 0.48
    );
    grad.addColorStop(0, "rgba(0, 0, 0, 0.55)");
    grad.addColorStop(0.45, "rgba(0, 0, 0, 0.24)");
    grad.addColorStop(0.75, "rgba(0, 0, 0, 0.06)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createSharedBookAssets(
  maxAnisotropy: number,
  mode: LookdevMode
): SharedBookAssets {
  const whitePlaceholder = createWhitePlaceholderTexture();
  if (mode === "baseline") {
    const pageTex = buildBaselinePageTexture();
    return {
      baselineBumpMaps: {
        cloth: buildBaselineBumpTexture("cloth"),
        foil: buildBaselineBumpTexture("foil"),
        kraft: buildBaselineBumpTexture("kraft"),
        matte: buildBaselineBumpTexture("matte"),
        uncoated: buildBaselineBumpTexture("uncoated"),
      },
      microMaps: null,
      pageForeTex: pageTex,
      pageStrata: null,
      pageTopTex: pageTex,
      shadowTex: buildShadowTexture(),
      whitePlaceholder,
    };
  }

  const pageStrata = buildPageStrataMaps(maxAnisotropy);
  const finePaper = buildPaperFiberMaps(50_231, maxAnisotropy, false);
  return {
    baselineBumpMaps: null,
    microMaps: {
      cloth: buildClothWeaveMaps(maxAnisotropy),
      foil: finePaper,
      kraft: buildPaperFiberMaps(20_113, maxAnisotropy, true),
      matte: buildPaperFiberMaps(41_909, maxAnisotropy, false),
      uncoated: buildPaperFiberMaps(33_707, maxAnisotropy, false),
    },
    pageForeTex: pageStrata.albedoMap,
    pageStrata,
    pageTopTex: pageStrata.albedoMap,
    shadowTex: buildShadowTexture(),
    whitePlaceholder,
  };
}

export function disposeSharedBookAssets(assets: SharedBookAssets): void {
  if (assets.baselineBumpMaps) {
    for (const tex of Object.values(assets.baselineBumpMaps)) {
      tex.dispose();
    }
  }
  if (assets.microMaps) {
    const unique = new Set(Object.values(assets.microMaps));
    for (const pair of unique) {
      pair.dispose();
    }
  }
  if (assets.pageStrata) {
    assets.pageStrata.dispose();
  } else {
    assets.pageForeTex.dispose();
    if (assets.pageTopTex !== assets.pageForeTex) {
      assets.pageTopTex.dispose();
    }
  }
  assets.shadowTex.dispose();
  assets.whitePlaceholder.dispose();
}

export function createStudioEnvironmentHandle(
  renderer: THREE.WebGLRenderer,
  mode: LookdevMode
) {
  return createStudioEnvHandle(renderer, "shelf", mode);
}

// ── Curved Spine Geometry With Arc-Length UV Compensation ────────────────────

function createCurvedSpineGeometry(
  thickness: number,
  height: number,
  crown: number,
  arcLengthUvs: boolean
): THREE.BufferGeometry {
  const segsX = 16;
  const geo = new THREE.PlaneGeometry(thickness, height, segsX, 1);
  const { position: pos, uv } = geo.attributes;

  const xs: number[] = [];
  const zs: number[] = [];
  for (let col = 0; col <= segsX; col += 1) {
    const u = col / segsX;
    const x = (u - 0.5) * thickness;
    const t = x / (thickness * 0.5);
    const z = Math.cos(t * Math.PI * 0.5) * crown;
    xs.push(x);
    zs.push(z);
  }

  const cumLen: number[] = [0];
  for (let col = 1; col <= segsX; col += 1) {
    const seg = Math.hypot(xs[col] - xs[col - 1], zs[col] - zs[col - 1]);
    cumLen.push(cumLen[col - 1] + seg);
  }
  const totalLen = Math.max(1e-5, cumLen[segsX]);

  for (let i = 0; i < pos.count; i += 1) {
    const col = i % (segsX + 1);
    pos.setZ(i, zs[col]);
    if (arcLengthUvs) {
      uv.setX(i, cumLen[col] / totalLen);
    }
  }
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createCurvedSpineCap(
  thickness: number,
  crown: number,
  isTop: boolean
): THREE.BufferGeometry {
  const segs = 16;
  const shape = new THREE.Shape();
  shape.moveTo(-thickness * 0.5, 0);
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    const x = (u - 0.5) * thickness;
    const y = (isTop ? -1 : 1) * Math.cos((u - 0.5) * Math.PI) * crown;
    shape.lineTo(x, y);
  }
  shape.lineTo(thickness * 0.5, 0);
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(isTop ? -Math.PI / 2 : Math.PI / 2);
  return geo;
}

/**
 * Physically coupled recessed page block: convex spine rounding pulls the
 * opposing fore-edge (-Z) gently inward into a concave crescent (DS-02/03).
 */
function createConcavePageBlockGeometry(
  pageT: number,
  pageH: number,
  pageW: number,
  concaveSagitta: number
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(pageT, pageH, pageW, 10, 1, 1);
  if (concaveSagitta > 0.0005) {
    const pos = geo.attributes.position;
    const halfT = pageT * 0.5;
    const foreThreshold = -pageW * 0.45;
    for (let i = 0; i < pos.count; i += 1) {
      const z = pos.getZ(i);
      if (z < foreThreshold) {
        const x = pos.getX(i);
        const t = Math.max(-1, Math.min(1, x / Math.max(1e-4, halfT)));
        const indent = Math.cos(t * Math.PI * 0.5) * concaveSagitta;
        pos.setZ(i, z + indent);
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Developable zero-stretch Xerox PARC conical curl (Hong, Card & Chen 2004)
 * for the tucked Kyobo bookstore thermal receipt.
 */
function applyConicalReceiptCurl(
  geo: THREE.BufferGeometry,
  curlStrength: number
): void {
  const pos = geo.attributes.position;
  const h = 0.94;
  const halfH = h * 0.5;
  const theta = 1.24 - curlStrength * 0.34;
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const apexY = -halfH - 0.65;

  for (let i = 0; i < pos.count; i += 1) {
    const origX = (geo.userData.origX as Float32Array)[i];
    const origY = (geo.userData.origY as Float32Array)[i];
    const norm = (origY + halfH) / h; // 0 bottom .. 1 top
    const dy = origY - apexY;
    const radius = Math.hypot(origX, dy);
    const r = radius * sinT;
    const beta = Math.asin(Math.max(-1, Math.min(1, origX / radius))) / sinT;
    const bend =
      Math.sin(norm * Math.PI * 0.85) * (0.042 + curlStrength * 0.028);
    const vx = r * Math.sin(beta);
    const vy = origY - (1 - Math.cos(beta)) * r * sinT * 0.08;
    const vz = r * (1 - Math.cos(beta)) * cosT * 0.35 + bend;
    pos.setXYZ(i, vx, vy, vz);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

function createCurvedReceiptGeometry(
  useConical: boolean
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.46, 0.94, useConical ? 4 : 1, 14);
  const pos = geo.attributes.position;
  const origX = new Float32Array(pos.count);
  const origY = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i += 1) {
    origX[i] = pos.getX(i);
    origY[i] = pos.getY(i);
  }
  geo.userData.origX = origX;
  geo.userData.origY = origY;

  if (useConical) {
    applyConicalReceiptCurl(geo, 0.45);
  } else {
    for (let i = 0; i < pos.count; i += 1) {
      const y = pos.getY(i);
      const norm = (y + 0.47) / 0.94;
      pos.setZ(i, Math.sin(norm * Math.PI * 0.85) * 0.055);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return geo;
}

export function updateReceiptCurl(
  receiptMesh: THREE.Mesh,
  openAmount: number
): void {
  const geo = receiptMesh.geometry;
  if (!geo.userData.origX) {
    return;
  }
  applyConicalReceiptCurl(geo, Math.max(0.1, Math.min(1, openAmount)));
}

// ── Foil Gold-Ink HSV Mask + Micro-Deboss Bevel (Dune Vol. 1) ───────────────

function buildGoldFoilMaps(
  img: HTMLImageElement,
  maxAnisotropy: number
): {
  bumpMap: THREE.CanvasTexture;
  ormMap: THREE.CanvasTexture;
} | null {
  const w = Math.min(256, Math.max(64, img.naturalWidth || 256));
  const h = Math.min(384, Math.max(64, img.naturalHeight || 384));
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return null;
  }

  ctx.drawImage(img, 0, 0, w, h);
  const src = ctx.getImageData(0, 0, w, h);
  const d = src.data;
  const goldMask = new Float32Array(w * h);

  for (let p = 0; p < w * h; p += 1) {
    const i = p * 4;
    const r = d[i] / 255;
    const g = d[i + 1] / 255;
    const b = d[i + 2] / 255;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const delta = maxC - minC;
    const sat = maxC > 0.001 ? delta / maxC : 0;

    const warmGold =
      r > g * 1.02 && g > b * 1.18 && maxC > 0.24 && sat > 0.28
        ? Math.max(
            0,
            Math.min(1, ((maxC - 0.22) / 0.25) * ((sat - 0.26) / 0.22))
          )
        : 0;
    goldMask[p] = warmGold;

    // ORM packing: R = AO (1.0), G = Roughness (0.84 matte stock -> 0.28 satin gold foil),
    // B = Metalness (0 -> 0.80 keeps 20% warm diffuse base so angled foil stays golden)
    const rough = 0.84 - warmGold * 0.56;
    const metal = warmGold * 0.8;
    d[i] = 255;
    d[i + 1] = Math.round(rough * 255);
    d[i + 2] = Math.round(metal * 255);
    d[i + 3] = 255;
  }

  ctx.putImageData(src, 0, 0);
  const ormMap = new THREE.CanvasTexture(canvas);
  ormMap.colorSpace = THREE.NoColorSpace;
  ormMap.anisotropy = maxAnisotropy;
  ormMap.needsUpdate = true;

  // Companion hot-stamped recess + paper-lip micro-bevel height map
  const bumpCanvas = createCanvas(w, h);
  const bCtx = bumpCanvas.getContext("2d");
  if (!bCtx) {
    return { bumpMap: ormMap, ormMap };
  }
  const bImg = bCtx.createImageData(w, h);
  const bd = bImg.data;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const idx = y * w + x;
      const g = goldMask[idx];
      const nMax = Math.max(
        goldMask[Math.max(0, y - 1) * w + x],
        goldMask[Math.min(h - 1, y + 1) * w + x],
        goldMask[y * w + Math.max(0, x - 1)],
        goldMask[y * w + Math.min(w - 1, x + 1)]
      );
      const lip = Math.max(0, nMax - g);
      const height = Math.max(0, Math.min(1, 0.58 + lip * 0.26 - g * 0.28));
      const v = Math.round(height * 255);
      const o = idx * 4;
      bd[o] = v;
      bd[o + 1] = v;
      bd[o + 2] = v;
      bd[o + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.needsUpdate = true;

  return { bumpMap, ormMap };
}

/**
 * Packs a WebP image's alpha channel into RGB (.g channel) because Three.js r187
 * `alphamap_fragment` reads `texture2D(alphaMap, vAlphaMapUv).g`, not `.a`.
 */
function buildReceiptAlphaMaskTexture(
  img: HTMLImageElement,
  maxAnisotropy: number
): THREE.CanvasTexture | null {
  const w = Math.min(256, Math.max(64, img.naturalWidth || 256));
  const h = Math.min(512, Math.max(64, img.naturalHeight || 512));
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return null;
  }
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    d[i] = a;
    d[i + 1] = a;
    d[i + 2] = a;
    d[i + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function decodeImageSafe(img: HTMLImageElement): Promise<HTMLImageElement> {
  if (typeof img.decode !== "function") {
    return Promise.resolve(img);
  }
  return img.decode().then(
    () => img,
    () => img
  );
}

function attachFoilMaps(
  material: THREE.MeshStandardMaterial,
  img: HTMLImageElement,
  maxAnisotropy: number
): boolean {
  const foilMaps = buildGoldFoilMaps(img, maxAnisotropy);
  if (!foilMaps) {
    return false;
  }
  let needsRecompile = !(material.roughnessMap && material.metalnessMap);
  material.roughnessMap = foilMaps.ormMap;
  material.metalnessMap = foilMaps.ormMap;
  material.userData.ownedOrmMap = foilMaps.ormMap;
  if (foilMaps.bumpMap !== foilMaps.ormMap) {
    if (!material.bumpMap) {
      needsRecompile = true;
    }
    material.bumpMap = foilMaps.bumpMap;
    material.bumpScale = 0.0022;
    material.userData.ownedBumpMap = foilMaps.bumpMap;
  }
  return needsRecompile;
}

function attachReceiptAlphaMask(
  target: THREE.MeshStandardMaterial,
  img: HTMLImageElement,
  maxAnisotropy: number
): void {
  const alphaMask = buildReceiptAlphaMaskTexture(img, maxAnisotropy);
  if (!alphaMask) {
    return;
  }
  const hadAlphaMap = Boolean(target.alphaMap);
  target.alphaMap = alphaMask;
  target.userData.ownedAlphaMap = alphaMask;
  if (!hadAlphaMap) {
    target.needsUpdate = true;
  }
}

function applyTextureAsync(options: {
  alphaMaskTarget?: THREE.MeshStandardMaterial;
  disposedRef: { current: boolean };
  generateFoilOrm: boolean;
  material: THREE.MeshStandardMaterial;
  maxAnisotropy: number;
  mode: LookdevMode;
  onReady: () => void;
  src: string;
}): void {
  if (options.mode === "furnace") {
    return;
  }
  loadCachedImage(options.src)
    .then(decodeImageSafe)
    .then((img) => {
      if (options.disposedRef.current) {
        return;
      }
      let needsRecompile = !options.material.map;
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = options.maxAnisotropy;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.needsUpdate = true;
      options.material.map = tex;
      options.material.userData.ownedMap = tex;
      options.material.color.set(0xff_ff_ff);

      if (
        options.generateFoilOrm &&
        attachFoilMaps(options.material, img, options.maxAnisotropy)
      ) {
        needsRecompile = true;
      }
      if (options.alphaMaskTarget) {
        attachReceiptAlphaMask(
          options.alphaMaskTarget,
          img,
          options.maxAnisotropy
        );
      }
      if (needsRecompile) {
        options.material.needsUpdate = true;
      }
      options.onReady();
    })
    .catch(() => {
      // Keep base color fallback if texture fails to load.
    });
}

// ── Hardcover Anatomy: Curved Silk Headbands, French Groove & Verlet Ribbon ──

function createArchedHeadbandGeometry(
  width: number,
  crown: number
): THREE.BufferGeometry {
  const segs = 12;
  const geo = new THREE.CylinderGeometry(0.011, 0.011, width, 8, segs, false);
  geo.rotateZ(Math.PI * 0.5);
  const pos = geo.attributes.position;
  const halfW = Math.max(1e-4, width * 0.5);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const t = Math.max(-1, Math.min(1, x / halfW));
    const arch = Math.cos(t * Math.PI * 0.5) * crown * 0.72;
    pos.setZ(i, pos.getZ(i) + arch);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createBookRibbonVerlet(
  ribbonColor: string,
  w: number,
  envTex: THREE.Texture,
  mode: LookdevMode
): RibbonVerletState {
  const nodeCount = 6;
  const totalLen = 0.135;
  const segLen = totalLen / (nodeCount - 1);
  const ribbonWidth = 0.036;
  const geo = new THREE.PlaneGeometry(ribbonWidth, totalLen, 1, nodeCount - 1);

  const ribbonMat =
    mode === "baseline"
      ? new THREE.MeshStandardMaterial({
          color: new THREE.Color(ribbonColor),
          roughness: 0.45,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshPhysicalMaterial({
          anisotropy: 0.72,
          color: mode === "furnace" ? 0xff_ff_ff : new THREE.Color(ribbonColor),
          dithering: true,
          roughness: 0.34,
          sheen: 0.45,
          sheenColor: new THREE.Color(ribbonColor).lerp(
            new THREE.Color(0xff_ff_ff),
            0.35
          ),
          sheenRoughness: 0.42,
          side: THREE.DoubleSide,
        });

  if (ribbonMat instanceof THREE.MeshPhysicalMaterial) {
    bindMaterialEnv(ribbonMat, envTex, 0.78, mode);
    applyPhysicalLookdevPatch(ribbonMat, { specularAA: true });
  }

  const mesh = new THREE.Mesh(geo, ribbonMat);
  const anchorX = 0.014;
  const anchorY = 0.105;
  const anchorZ = w * 0.18;
  const nodes: RibbonVerletState["nodes"] = [];

  for (let i = 0; i < nodeCount; i += 1) {
    const y = anchorY - i * segLen;
    const z = anchorZ + Math.sin((i / (nodeCount - 1)) * 1.35) * 0.022;
    nodes.push({ ox: anchorX, oy: y, oz: z, x: anchorX, y, z });
  }

  const state: RibbonVerletState = {
    anchorX,
    anchorY,
    anchorZ,
    mesh,
    nodes,
    segLen,
  };
  for (let step = 0; step < 18; step += 1) {
    stepBookRibbonVerlet(state, 0, 0, 1 / 60);
  }
  for (const n of state.nodes) {
    n.ox = n.x;
    n.oy = n.y;
    n.oz = n.z;
  }
  writeRibbonGeometry(state);
  return state;
}

function writeRibbonGeometry(state: RibbonVerletState): void {
  const pos = state.mesh.geometry.attributes.position;
  const halfW = 0.018;
  for (let i = 0; i < state.nodes.length; i += 1) {
    const n = state.nodes[i];
    const rowIdx = i * 2;
    pos.setXYZ(rowIdx, n.x - halfW, n.y, n.z);
    pos.setXYZ(rowIdx + 1, n.x + halfW, n.y, n.z);
  }
  pos.needsUpdate = true;
  state.mesh.geometry.computeVertexNormals();
}

export function stepBookRibbonVerlet(
  ribbon: RibbonVerletState,
  lateralAccelX: number,
  lateralAccelZ: number,
  dt: number
): number {
  const { nodes, segLen } = ribbon;
  // Frame-rate-independent damping (~0.90 per 16.67ms frame at 60Hz, identical across 60/120/240Hz)
  const damping = 0.0018 ** dt;
  const dt2 = dt * dt;

  nodes[0].x = ribbon.anchorX;
  nodes[0].y = ribbon.anchorY;
  nodes[0].z = ribbon.anchorZ;

  for (let i = 1; i < nodes.length; i += 1) {
    const n = nodes[i];
    const vx = (n.x - n.ox) * damping;
    const vy = (n.y - n.oy) * damping;
    const vz = (n.z - n.oz) * damping;
    n.ox = n.x;
    n.oy = n.y;
    n.oz = n.z;
    n.x += vx + lateralAccelX * dt2;
    n.y += vy - 4.8 * dt2;
    n.z += vz + (0.65 + lateralAccelZ) * dt2;
  }

  for (let iter = 0; iter < 6; iter += 1) {
    nodes[0].x = ribbon.anchorX;
    nodes[0].y = ribbon.anchorY;
    nodes[0].z = ribbon.anchorZ;
    for (let i = 1; i < nodes.length; i += 1) {
      const prev = nodes[i - 1];
      const cur = nodes[i];
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const dz = cur.z - prev.z;
      const dist = Math.max(1e-5, Math.hypot(dx, dy, dz));
      const diff = (dist - segLen) / dist;
      if (i === 1) {
        cur.x -= dx * diff;
        cur.y -= dy * diff;
        cur.z -= dz * diff;
      } else {
        prev.x += dx * diff * 0.35;
        prev.y += dy * diff * 0.35;
        prev.z += dz * diff * 0.35;
        cur.x -= dx * diff * 0.65;
        cur.y -= dy * diff * 0.65;
        cur.z -= dz * diff * 0.65;
      }
      if (cur.y < 0.004) {
        cur.y = 0.004;
      }
    }
  }

  let maxDelta = 0;
  for (let i = 1; i < nodes.length; i += 1) {
    const n = nodes[i];
    const delta = Math.hypot(n.x - n.ox, n.y - n.oy, n.z - n.oz);
    if (delta > maxDelta) {
      maxDelta = delta;
    }
  }

  const extDrive = Math.abs(lateralAccelX) + Math.abs(lateralAccelZ);
  if (extDrive < 1e-3 && maxDelta < 0.0005) {
    for (const n of nodes) {
      n.ox = n.x;
      n.oy = n.y;
      n.oz = n.z;
    }
    return 0;
  }

  if (maxDelta > 1e-5 || extDrive > 1e-4) {
    writeRibbonGeometry(ribbon);
  }
  return maxDelta;
}

function addHardcoverDetails(options: {
  book: ShelfBook;
  crown: number;
  edgeColor: THREE.Color;
  envTex: THREE.Texture;
  group: THREE.Group;
  h: number;
  mode: LookdevMode;
  overhang: number;
  shared: SharedBookAssets;
  t: number;
  w: number;
}): RibbonVerletState | null {
  const {
    book,
    crown,
    edgeColor,
    envTex,
    group,
    h,
    mode,
    overhang,
    shared,
    t,
    w,
  } = options;

  if (mode === "baseline") {
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0x1e_18_18,
      roughness: 0.92,
    });
    const bandGeo = new THREE.BoxGeometry(t - 0.036, 0.016, 0.032);
    const topBand = new THREE.Mesh(bandGeo, bandMat);
    topBand.position.set(0, h - overhang - 0.008, w * 0.5 - 0.02);
    group.add(topBand);
    const botBand = new THREE.Mesh(bandGeo, bandMat);
    botBand.position.set(0, overhang + 0.008, w * 0.5 - 0.02);
    group.add(botBand);

    if (book.ribbonColor) {
      const ribbonGeo = new THREE.PlaneGeometry(0.036, 0.12, 1, 4);
      const rPos = ribbonGeo.attributes.position;
      for (let i = 0; i < rPos.count; i += 1) {
        const y = rPos.getY(i);
        const frac = (0.06 - y) / 0.12;
        rPos.setZ(i, Math.sin(frac * 1.4) * 0.025);
      }
      rPos.needsUpdate = true;
      ribbonGeo.computeVertexNormals();
      const ribbonMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(book.ribbonColor),
        roughness: 0.45,
        side: THREE.DoubleSide,
      });
      const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
      ribbon.position.set(0.015, 0.045, w * 0.18);
      ribbon.rotation.set(0.18, 0.4, 0.08);
      group.add(ribbon);
    }
    return null;
  }

  // 1. Arched woven silk headbands (꽃천) following the rounded spine crown
  const bandMat = new THREE.MeshPhysicalMaterial({
    color: mode === "furnace" ? 0xff_ff_ff : 0xc6_a6_6d,
    diffuseRoughness: 0.4,
    dithering: true,
    metalness: 0.08,
    roughness: 0.62,
    sheen: 0.48,
    sheenColor: new THREE.Color(0xf2_e2_c4),
    sheenRoughness: 0.62,
  });
  bindMaterialEnv(bandMat, envTex, 0.68, mode);
  applyPhysicalLookdevPatch(bandMat, { specularAA: true });

  const bandGeo = createArchedHeadbandGeometry(t - 0.042, crown);
  const topBand = new THREE.Mesh(bandGeo, bandMat);
  topBand.position.set(0, h - overhang - 0.007, w * 0.5 - 0.018);
  group.add(topBand);

  const botBand = new THREE.Mesh(bandGeo, bandMat);
  botBand.position.set(0, overhang + 0.007, w * 0.5 - 0.018);
  group.add(botBand);

  // 2. Casebound French Hinge Groove (AO-darkened 0.44x cloth strip along spine shoulder)
  const clothMicro = shared.microMaps?.cloth;
  const grooveColor =
    mode === "furnace"
      ? new THREE.Color(0xff_ff_ff)
      : edgeColor.clone().multiplyScalar(0.44);
  const grooveMat = new THREE.MeshPhysicalMaterial({
    bumpMap: clothMicro?.bumpMap ?? null,
    bumpScale: 0.016,
    color: grooveColor,
    diffuseRoughness: 0.78,
    dithering: true,
    metalness: 0,
    roughness: 0.92,
    roughnessMap: clothMicro?.roughnessMap ?? null,
    sheen: 0.25,
    sheenColor: edgeColor.clone().multiplyScalar(0.65),
    sheenRoughness: 0.75,
    specularIntensity: 0.22,
  });
  bindMaterialEnv(grooveMat, envTex, 0.36, mode);
  applyPhysicalLookdevPatch(grooveMat, { specularAA: true });

  const grooveGeo = new THREE.BoxGeometry(0.004, h - 0.006, 0.022);
  const frontGroove = new THREE.Mesh(grooveGeo, grooveMat);
  frontGroove.position.set(t * 0.5 + 0.0005, h * 0.5, w * 0.5 - 0.056);
  group.add(frontGroove);

  const backGroove = new THREE.Mesh(grooveGeo, grooveMat);
  backGroove.position.set(-t * 0.5 - 0.0005, h * 0.5, w * 0.5 - 0.056);
  group.add(backGroove);

  // 3. Book-local Verlet satin ribbon bookmark
  if (book.ribbonColor) {
    const ribbon = createBookRibbonVerlet(book.ribbonColor, w, envTex, mode);
    group.add(ribbon.mesh);
    return ribbon;
  }
  return null;
}

// ── Material Builder (Baseline Standard vs r187 Calibrated Physical) ─────────

function createBaselineBookCoverMaterial(options: {
  baseColor: THREE.Color;
  envIntensityOverride?: number;
  finish: BookMaterialFinish;
  shared: SharedBookAssets;
  side?: THREE.Side;
}): THREE.MeshStandardMaterial {
  const { baseColor, envIntensityOverride, finish, shared, side } = options;
  const spec = BASELINE_SPECS[finish];
  const bumpMap = shared.baselineBumpMaps?.[finish] ?? null;
  return new THREE.MeshStandardMaterial({
    bumpMap,
    bumpScale: spec.bumpScale,
    color: baseColor,
    envMapIntensity: envIntensityOverride ?? (finish === "foil" ? 0.95 : 0.45),
    metalness: spec.metalness,
    roughness: spec.roughness,
    side: side ?? THREE.FrontSide,
  });
}

function createBookCoverMaterial(options: {
  baseColor: THREE.Color;
  envIntensityOverride?: number;
  envTex: THREE.Texture;
  finish: BookMaterialFinish;
  hasAsyncMap?: boolean;
  mode: LookdevMode;
  shared: SharedBookAssets;
  side?: THREE.Side;
  slotAO: SlotAOUniforms | null;
}): THREE.MeshStandardMaterial {
  const {
    baseColor,
    envTex,
    finish,
    hasAsyncMap = false,
    mode,
    shared,
    side,
    slotAO,
  } = options;

  if (mode === "baseline") {
    return createBaselineBookCoverMaterial(options);
  }

  const isFurnace = mode === "furnace";
  const isFoil = finish === "foil";
  const spec = PHYSICAL_SPECS[finish];
  const micro = shared.microMaps?.[finish] ?? null;
  const sheenTint = isFurnace
    ? new THREE.Color(0x88_88_88)
    : baseColor.clone().lerp(new THREE.Color(0xf6_f2_ea), 0.32);

  const mat = new THREE.MeshPhysicalMaterial({
    bumpMap: micro?.bumpMap ?? null,
    bumpScale: spec.bumpScale,
    color: isFurnace ? 0xff_ff_ff : baseColor,
    diffuseRoughness: spec.diffuseRoughness,
    dithering: true,
    map: hasAsyncMap && !isFurnace ? shared.whitePlaceholder : null,
    metalness: isFoil ? 0.0 : spec.metalness,
    roughness: isFoil ? 0.82 : spec.roughness,
    roughnessMap: isFoil ? null : (micro?.roughnessMap ?? null),
    sheen: spec.sheen,
    sheenColor: sheenTint,
    sheenRoughness: spec.sheenRoughness,
    side: side ?? THREE.FrontSide,
    specularIntensity: spec.specularIntensity,
  });

  if (isFoil && !isFurnace) {
    // Base multipliers = 1 so Canvas ORM roughnessMap/metalnessMap drive exact 0..1 values
    mat.metalness = 1;
    mat.roughness = 1;
  }

  bindMaterialEnv(
    mat,
    envTex,
    options.envIntensityOverride ?? spec.envIntensity,
    mode
  );
  applyPhysicalLookdevPatch(mat, {
    f82Tint: isFoil ? GOLD_F82 : undefined,
    slotAO: slotAO ?? undefined,
    specularAA: true,
  });

  return mat;
}

function createPageBlockMaterials(options: {
  book: ShelfBook;
  envTex: THREE.Texture;
  mode: LookdevMode;
  shared: SharedBookAssets;
  slotAO: SlotAOUniforms | null;
}): {
  pageForeMat: THREE.MeshStandardMaterial;
  pageSideMat: THREE.MeshStandardMaterial;
  pageTopMat: THREE.MeshStandardMaterial;
} {
  const { book, envTex, mode, shared, slotAO } = options;

  if (mode === "baseline") {
    return {
      pageForeMat: new THREE.MeshStandardMaterial({
        color: 0xff_ff_ff,
        map: shared.pageForeTex,
        roughness: 0.93,
      }),
      pageSideMat: new THREE.MeshStandardMaterial({
        color: 0xea_e3_d4,
        roughness: 0.95,
      }),
      pageTopMat: new THREE.MeshStandardMaterial({
        color: 0xff_ff_ff,
        map: shared.pageTopTex,
        roughness: 0.93,
      }),
    };
  }

  const isGilt = Boolean(book.pageEdgeTint) && mode !== "furnace";
  const giltColor = book.pageEdgeTint
    ? new THREE.Color(book.pageEdgeTint)
    : new THREE.Color(0xff_ff_ff);

  const buildPageFace = (): THREE.MeshPhysicalMaterial => {
    const mat = isGilt
      ? new THREE.MeshPhysicalMaterial({
          anisotropy: 0.52,
          bumpMap: shared.pageStrata?.bumpMap ?? null,
          bumpScale: 0.0028,
          color: giltColor,
          dithering: true,
          metalness: 0.86,
          roughness: 0.26,
        })
      : new THREE.MeshPhysicalMaterial({
          anisotropy: 0.35,
          bumpMap: shared.pageStrata?.bumpMap ?? null,
          bumpScale: 0.0026,
          color: 0xff_ff_ff,
          diffuseRoughness: 0.72,
          dithering: true,
          map: mode === "furnace" ? null : shared.pageForeTex,
          metalness: 0,
          roughness: 0.9,
          sheen: 0.2,
          sheenColor: new THREE.Color(0xf8_f2_e7),
          sheenRoughness: 0.82,
          specularIntensity: 0.24,
        });
    bindMaterialEnv(mat, envTex, isGilt ? 1.38 : 0.45, mode);
    applyPhysicalLookdevPatch(mat, {
      f82Tint: isGilt ? GOLD_F82 : undefined,
      slotAO: slotAO ?? undefined,
      specularAA: true,
    });
    return mat;
  };

  const pageSideMat = new THREE.MeshPhysicalMaterial({
    color: mode === "furnace" ? 0xff_ff_ff : 0xea_e3_d4,
    diffuseRoughness: 0.75,
    dithering: true,
    metalness: 0,
    roughness: 0.94,
    specularIntensity: 0.22,
  });
  bindMaterialEnv(pageSideMat, envTex, 0.38, mode);
  applyPhysicalLookdevPatch(pageSideMat, { specularAA: true });

  return {
    pageForeMat: buildPageFace(),
    pageSideMat,
    pageTopMat: buildPageFace(),
  };
}

function resolveBaselineEnv(
  mode: LookdevMode,
  finish: BookMaterialFinish,
  foilVal: number,
  otherVal: number
): number | undefined {
  if (mode !== "baseline") {
    return undefined;
  }
  return finish === "foil" ? foilVal : otherVal;
}

function buildReceiptBookmark(options: {
  disposedRef: { current: boolean };
  envTex: THREE.Texture;
  group: THREE.Group;
  h: number;
  maxAnisotropy: number;
  mode: LookdevMode;
  onTextureReady: () => void;
  shared: SharedBookAssets;
}): THREE.Mesh {
  const {
    disposedRef,
    envTex,
    group,
    h,
    maxAnisotropy,
    mode,
    onTextureReady,
    shared,
  } = options;
  const backlit =
    mode === "v2"
      ? { color: [1, 0.69, 0.44] as [number, number, number], strength: 0.34 }
      : undefined;
  const isBaseline = mode === "baseline";
  const isFurnace = mode === "furnace";

  // Thermal receipt front: coated semi-gloss side + real photographed cutter alpha cutout
  const receiptFrontMat = isBaseline
    ? new THREE.MeshStandardMaterial({
        color: 0xfb_fa_f6,
        roughness: 0.88,
        side: THREE.FrontSide,
      })
    : new THREE.MeshPhysicalMaterial({
        alphaTest: isFurnace ? 0 : 0.42,
        alphaToCoverage: !isFurnace,
        clearcoat: 0.22,
        clearcoatRoughness: 0.36,
        color: isFurnace ? 0xff_ff_ff : 0xfb_fa_f6,
        diffuseRoughness: 0.42,
        dithering: true,
        map: isFurnace ? null : shared.whitePlaceholder,
        metalness: 0,
        roughness: 0.52,
        sheen: 0.16,
        sheenColor: new THREE.Color(0xff_f8_eb),
        sheenRoughness: 0.7,
        side: THREE.FrontSide,
        specularIntensity: 0.36,
      });

  // Uncoated cellulose back matched to exact serrated silhouette via r187 .g alphaMap
  const receiptBackMat = isBaseline
    ? new THREE.MeshStandardMaterial({
        color: 0xf3_f1_ea,
        roughness: 0.93,
        side: THREE.BackSide,
      })
    : new THREE.MeshPhysicalMaterial({
        alphaMap: isFurnace ? null : shared.whitePlaceholder,
        alphaTest: isFurnace ? 0 : 0.42,
        alphaToCoverage: !isFurnace,
        clearcoat: 0,
        color: isFurnace ? 0xff_ff_ff : 0xf4_f0_e6,
        diffuseRoughness: 0.68,
        dithering: true,
        metalness: 0,
        roughness: 0.88,
        side: THREE.BackSide,
        specularIntensity: 0.24,
      });

  if (receiptFrontMat instanceof THREE.MeshPhysicalMaterial) {
    bindMaterialEnv(receiptFrontMat, envTex, 0.52, mode);
    applyPhysicalLookdevPatch(receiptFrontMat, {
      backlitPaper: backlit,
      specularAA: true,
    });
  }
  if (receiptBackMat instanceof THREE.MeshPhysicalMaterial) {
    bindMaterialEnv(receiptBackMat, envTex, 0.42, mode);
    applyPhysicalLookdevPatch(receiptBackMat, {
      backlitPaper: backlit,
      specularAA: true,
    });
  }

  applyTextureAsync({
    alphaMaskTarget: isBaseline || isFurnace ? undefined : receiptBackMat,
    disposedRef,
    generateFoilOrm: false,
    material: receiptFrontMat,
    maxAnisotropy,
    mode,
    onReady: onTextureReady,
    src: KYOBO_RECEIPT_BOOKMARK.src,
  });

  const receiptGeo = createCurvedReceiptGeometry(!isBaseline);
  const receiptMesh = new THREE.Mesh(receiptGeo, receiptFrontMat);
  const receiptBack = new THREE.Mesh(receiptGeo, receiptBackMat);
  receiptMesh.add(receiptBack);
  receiptMesh.rotation.order = "YXZ";
  receiptMesh.position.set(0, h - 0.14, 0.04);
  receiptMesh.rotation.set(0, Math.PI * 0.5, -0.1);
  group.add(receiptMesh);
  return receiptMesh;
}

export function buildSculptedBook(options: {
  book: ShelfBook;
  disposedRef: { current: boolean };
  envTex: THREE.Texture;
  maxAnisotropy: number;
  mode: LookdevMode;
  onTextureReady: () => void;
  shared: SharedBookAssets;
}): BookRig {
  const {
    book,
    disposedRef,
    envTex,
    maxAnisotropy,
    mode,
    onTextureReady,
    shared,
  } = options;

  const w = book.widthMm * MM_TO_WORLD;
  const h = book.heightMm * MM_TO_WORLD;
  const t = book.thicknessMm * MM_TO_WORLD;
  const isHardcover = Boolean(book.hardcover);
  const boardThick = isHardcover ? 0.025 : 0.012;
  const overhang = isHardcover ? 0.026 : 0.004;
  const crown = Math.min(0.036, t * (isHardcover ? 0.16 : 0.11));

  const group = new THREE.Group();
  const edgeColor = new THREE.Color(book.spineBg);
  const slotAO = mode === "v2" ? createSlotAOUniforms() : null;

  const coverEdgeMat = createBookCoverMaterial({
    baseColor: edgeColor,
    envIntensityOverride: mode === "baseline" ? undefined : 0.46,
    envTex,
    finish: book.finish === "foil" ? "uncoated" : book.finish,
    mode,
    shared,
    side: THREE.DoubleSide,
    slotAO,
  });

  const innerEndpaperColor =
    mode === "baseline" && book.pageEdgeTint
      ? new THREE.Color(book.pageEdgeTint)
      : new THREE.Color(0xef_e9_db);
  const innerBoardMat = new THREE.MeshStandardMaterial({
    color: mode === "furnace" ? 0xff_ff_ff : innerEndpaperColor,
    dithering: mode !== "baseline",
    roughness: 0.9,
  });
  bindMaterialEnv(innerBoardMat, envTex, 0.38, mode);

  const isFoilV2 = book.finish === "foil" && mode === "v2";

  // 1. FRONT COVER BOARD (outer face +X, spine at +Z, fore-edge at -Z)
  const frontFaceMat = createBookCoverMaterial({
    baseColor: edgeColor,
    envIntensityOverride: resolveBaselineEnv(mode, book.finish, 0.95, 0.45),
    envTex,
    finish: book.finish,
    hasAsyncMap: true,
    mode,
    shared,
    slotAO,
  });
  applyTextureAsync({
    disposedRef,
    generateFoilOrm: isFoilV2,
    material: frontFaceMat,
    maxAnisotropy,
    mode,
    onReady: onTextureReady,
    src: book.coverSrc,
  });

  const boardGeo = new THREE.BoxGeometry(boardThick, h, w);
  const frontBoard = new THREE.Mesh(boardGeo, [
    frontFaceMat,
    innerBoardMat,
    coverEdgeMat,
    coverEdgeMat,
    coverEdgeMat,
    coverEdgeMat,
  ]);
  frontBoard.position.set(t * 0.5 - boardThick * 0.5, h * 0.5, 0);
  group.add(frontBoard);

  // 2. BACK COVER BOARD (outer face -X, spine at +Z, fore-edge at -Z)
  const backFaceMat = createBookCoverMaterial({
    baseColor: new THREE.Color(book.backTone),
    envIntensityOverride: resolveBaselineEnv(mode, book.finish, 0.9, 0.42),
    envTex,
    finish: book.finish,
    hasAsyncMap: true,
    mode,
    shared,
    slotAO,
  });
  applyTextureAsync({
    disposedRef,
    generateFoilOrm: isFoilV2,
    material: backFaceMat,
    maxAnisotropy,
    mode,
    onReady: onTextureReady,
    src: book.backSrc,
  });

  const backBoard = new THREE.Mesh(boardGeo, [
    innerBoardMat,
    backFaceMat,
    coverEdgeMat,
    coverEdgeMat,
    coverEdgeMat,
    coverEdgeMat,
  ]);
  backBoard.position.set(-t * 0.5 + boardThick * 0.5, h * 0.5, 0);
  group.add(backBoard);

  // 3. CURVED SPINE (+Z face) + TOP/BOTTOM CROWN CAPS
  const spineFaceMat = createBookCoverMaterial({
    baseColor: edgeColor,
    envIntensityOverride: resolveBaselineEnv(mode, book.finish, 0.95, 0.48),
    envTex,
    finish: book.finish,
    hasAsyncMap: true,
    mode,
    shared,
    slotAO,
  });
  applyTextureAsync({
    disposedRef,
    generateFoilOrm: isFoilV2,
    material: spineFaceMat,
    maxAnisotropy,
    mode,
    onReady: onTextureReady,
    src: book.spineSrc,
  });

  const spineGeo = createCurvedSpineGeometry(t, h, crown, mode !== "baseline");
  const spineMesh = new THREE.Mesh(spineGeo, spineFaceMat);
  spineMesh.position.set(0, h * 0.5, w * 0.5);
  group.add(spineMesh);

  const topCap = new THREE.Mesh(
    createCurvedSpineCap(t, crown, true),
    coverEdgeMat
  );
  topCap.position.set(0, h, w * 0.5);
  group.add(topCap);

  const botCap = new THREE.Mesh(
    createCurvedSpineCap(t, crown, false),
    coverEdgeMat
  );
  botCap.position.set(0, 0, w * 0.5);
  group.add(botCap);

  // 4. RECESSED STRIATED PAGE BLOCK (concave fore-edge + Dune gilt edge fix)
  const pageT = Math.max(0.02, t - boardThick * 2);
  const pageH = h - overhang * 2;
  const pageW = w - overhang - 0.008;
  const { pageForeMat, pageSideMat, pageTopMat } = createPageBlockMaterials({
    book,
    envTex,
    mode,
    shared,
    slotAO,
  });
  const concaveSagitta = mode === "baseline" ? 0 : crown * 0.45;
  const pageBlockGeo = createConcavePageBlockGeometry(
    pageT,
    pageH,
    pageW,
    concaveSagitta
  );
  const pageBlock = new THREE.Mesh(pageBlockGeo, [
    pageSideMat,
    pageSideMat,
    pageTopMat,
    pageTopMat,
    pageSideMat,
    pageForeMat,
  ]);
  pageBlock.position.set(0, h * 0.5, overhang * 0.5);
  group.add(pageBlock);

  const ribbon = isHardcover
    ? addHardcoverDetails({
        book,
        crown,
        edgeColor,
        envTex,
        group,
        h,
        mode,
        overhang,
        shared,
        t,
        w,
      })
    : null;

  const receiptMesh = book.hasReceiptBookmark
    ? buildReceiptBookmark({
        disposedRef,
        envTex,
        group,
        h,
        maxAnisotropy,
        mode,
        onTextureReady,
        shared,
      })
    : null;

  // 6. GROUND CONTACT SHADOW (Baseline circular blob vs Upgraded 2-layer analytic ERF box shadow)
  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat =
    mode === "baseline"
      ? new THREE.MeshBasicMaterial({
          depthWrite: false,
          map: shared.shadowTex,
          opacity: 0.42,
          transparent: true,
        })
      : createAnalyticShadowMaterial(t * 0.5, w * 0.5, 0);
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.002;
  if (mode === "furnace") {
    shadowMesh.visible = false;
  }

  return {
    book,
    coverAlbedoColor: edgeColor.clone(),
    group,
    height: h,
    maxHalfSpan: Math.hypot(w * 0.5, t * 0.5),
    receiptBaseZ: null,
    receiptMesh,
    ribbon,
    shadowMesh,
    slotAO,
    thickness: t,
    width: w,
  };
}

export function updateBookShadow(options: {
  dark: boolean;
  mode: LookdevMode;
  rig: BookRig;
  rotY: number;
  x: number;
  y: number;
  z: number;
}): void {
  const { dark, mode, rig, rotY, x, y, z } = options;

  if (mode === "baseline") {
    const cosR = Math.abs(Math.cos(rotY));
    const sinR = Math.abs(Math.sin(rotY));
    const footW = rig.thickness * cosR + rig.width * sinR + 0.22;
    const footD = rig.width * cosR + rig.thickness * sinR + 0.26;
    rig.shadowMesh.position.set(x, 0.002, z);
    rig.shadowMesh.rotation.y = 0;
    rig.shadowMesh.scale.set(footW, 1, footD);
    const shadowMat = rig.shadowMesh.material as THREE.MeshBasicMaterial;
    shadowMat.opacity = (dark ? 0.72 : 0.34) * (1 - y * 1.4);
    return;
  }

  if (mode === "furnace") {
    rig.shadowMesh.visible = false;
    return;
  }

  // Rotate shadow quad with book footprint so 3-lobe ERF matches standing cover & spine
  const sigmaAmb = 0.095 + y * 1.1;
  const sigmaSkirt = sigmaAmb * 1.85;
  const pad = 0.34 + y * 1.6;
  const planeW = rig.thickness + pad;
  const planeD = rig.width + pad;
  rig.shadowMesh.position.set(x + 0.015, 0.002, z - 0.01);
  rig.shadowMesh.rotation.y = rotY;
  rig.shadowMesh.scale.set(planeW, 1, planeD);

  const shaderMat = rig.shadowMesh.material as THREE.ShaderMaterial;
  const u = shaderMat.uniforms as AnalyticShadowUniforms;
  u.uHalfSize.value.set(rig.thickness * 0.5, rig.width * 0.5);
  u.uPlaneSize.value.set(planeW, planeD);
  u.uSigmaCore.value = 0.02 + y * 0.42;
  u.uSigmaAmb.value = sigmaAmb;
  u.uSigmaSkirt.value = sigmaSkirt;
  u.uKeyOffset.value.set(0.02, -0.025);
  u.uBounceStrength.value = 0;
  u.uOpacity.value = (dark ? 0.64 : 0.32) * Math.max(0.25, 1 - y * 1.5);
  u.uColor.value.set(dark ? 0x04_04_05 : 0x26_21_1c);
}

const SCRATCH_QUAD_PT = new THREE.Vector3();

function writeNeighborCoverQuad(
  neighbor: BookRig,
  sideSign: 1 | -1,
  outQuad: THREE.Vector3[]
): void {
  const x = sideSign * (neighbor.thickness * 0.5 + 0.002);
  const hw = neighbor.width * 0.5;
  const h = neighbor.height;
  neighbor.group.updateMatrixWorld(false);
  const m = neighbor.group.matrixWorld;

  SCRATCH_QUAD_PT.set(x, 0, -hw).applyMatrix4(m);
  outQuad[0].copy(SCRATCH_QUAD_PT);
  SCRATCH_QUAD_PT.set(x, 0, hw).applyMatrix4(m);
  outQuad[1].copy(SCRATCH_QUAD_PT);
  SCRATCH_QUAD_PT.set(x, h, hw).applyMatrix4(m);
  outQuad[2].copy(SCRATCH_QUAD_PT);
  SCRATCH_QUAD_PT.set(x, h, -hw).applyMatrix4(m);
  outQuad[3].copy(SCRATCH_QUAD_PT);
}

function clearQuad(outQuad: THREE.Vector3[]): void {
  for (const v of outQuad) {
    v.set(0, -100, 0);
  }
}

export function syncShelfSlotAO(
  rigs: readonly BookRig[],
  mode: LookdevMode
): void {
  if (mode !== "v2") {
    return;
  }
  for (let i = 0; i < rigs.length; i += 1) {
    const { slotAO } = rigs[i];
    if (!slotAO) {
      continue;
    }
    const left = i > 0 ? rigs[i - 1] : null;
    const right = i < rigs.length - 1 ? rigs[i + 1] : null;

    if (left) {
      writeNeighborCoverQuad(left, 1, slotAO.uLkSlotQuadL.value);
      slotAO.uLkSlotColorL.value.copy(left.coverAlbedoColor);
    } else {
      clearQuad(slotAO.uLkSlotQuadL.value);
    }

    if (right) {
      writeNeighborCoverQuad(right, -1, slotAO.uLkSlotQuadR.value);
      slotAO.uLkSlotColorR.value.copy(right.coverAlbedoColor);
    } else {
      clearQuad(slotAO.uLkSlotQuadR.value);
    }
    slotAO.uLkSlotStrength.value = 0.72;
  }
}

export function disposeObjectTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      geometries.add(node.geometry);
      if (Array.isArray(node.material)) {
        for (const m of node.material) {
          materials.add(m);
        }
      } else {
        materials.add(node.material);
      }
    }
  });

  for (const g of geometries) {
    g.dispose();
  }
  for (const m of materials) {
    if (m instanceof THREE.MeshStandardMaterial) {
      for (const key of [
        "ownedMap",
        "ownedOrmMap",
        "ownedBumpMap",
        "ownedAlphaMap",
      ] as const) {
        const owned = m.userData[key];
        if (owned instanceof THREE.Texture) {
          owned.dispose();
        }
      }
    }
    m.dispose();
  }
}
