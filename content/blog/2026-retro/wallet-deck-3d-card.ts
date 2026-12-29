import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type {
  AnalyticShadowUniforms,
  LookdevMode,
  MicroSurfacePair,
  StudioEnvHandle,
} from "./lookdev-3d-core";
import {
  applyPhysicalLookdevPatch,
  bindMaterialEnv,
  buildBrushedMetalMaps,
  buildPaperFiberMaps,
  createAnalyticShadowMaterial,
  createStudioEnvHandle,
  createWhitePlaceholderTexture,
  makeSeededRand,
} from "./lookdev-3d-core";
import type {
  WalletMaterialKind,
  WalletPassItem,
  WalletPassShape,
} from "./wallet-deck-data";

export const CARD_WORLD_WIDTH = 2.08;

const TITANIUM_F82: [number, number, number] = [0.68, 0.65, 0.61];

export interface SharedWalletAssets {
  baselineBrushedBump: THREE.CanvasTexture | null;
  baselinePaperBump: THREE.CanvasTexture | null;
  magstripeAnisotropyMap: THREE.CanvasTexture | null;
  magstripeClearcoatMap: THREE.CanvasTexture | null;
  magstripeRoughnessMap: THREE.CanvasTexture | null;
  metalMicro: MicroSurfacePair | null;
  paperMicro: MicroSurfacePair | null;
  pvcClearcoatRoughnessMap: THREE.CanvasTexture | null;
  pvcOilThicknessMap: THREE.CanvasTexture | null;
  shadowTex: THREE.CanvasTexture;
  whitePlaceholder: THREE.DataTexture;
}

export interface WalletCardRig {
  backMat: THREE.MeshPhysicalMaterial;
  backTexLoaded: boolean;
  bounceChroma: number;
  bounceColor: THREE.Color;
  depth: number;
  edgeMat: THREE.MeshPhysicalMaterial;
  frontMat: THREE.MeshPhysicalMaterial;
  group: THREE.Group;
  height: number;
  mode: LookdevMode;
  pass: WalletPassItem;
  shadowMesh: THREE.Mesh;
  width: number;
}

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

function buildBaselineBrushedBump(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const rand = makeSeededRand(31_415);
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y += 1) {
      const rowBias = (rand() - 0.5) * 44;
      for (let x = 0; x < w; x += 1) {
        const fine = Math.sin((x / w) * Math.PI * 12) * 8 + (rand() - 0.5) * 14;
        const val = Math.max(
          0,
          Math.min(255, Math.round(128 + rowBias + fine))
        );
        const i = (y * w + x) * 4;
        d[i] = val;
        d[i + 1] = val;
        d[i + 2] = val;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 4);
  tex.needsUpdate = true;
  return tex;
}

function buildBaselinePaperBump(): THREE.CanvasTexture {
  const size = 256;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const rand = makeSeededRand(90_210);
    const img = ctx.createImageData(size, size);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const val = Math.max(
        0,
        Math.min(255, Math.round(128 + (rand() - 0.5) * 30))
      );
      d[i] = val;
      d[i + 1] = val;
      d[i + 2] = val;
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2.2);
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
      size * 0.05,
      size * 0.5,
      size * 0.5,
      size * 0.49
    );
    grad.addColorStop(0, "rgba(0, 0, 0, 0.52)");
    grad.addColorStop(0.45, "rgba(0, 0, 0, 0.22)");
    grad.addColorStop(0.76, "rgba(0, 0, 0, 0.06)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Organic handling roughness map (0.08 crisp edges -> 0.17 subtle thumb-grip center). */
function buildPvcClearcoatRoughnessMap(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const rand = makeSeededRand(51_024);
    const img = ctx.createImageData(size, size);
    const d = img.data;
    for (let y = 0; y < size; y += 1) {
      const ny = y / size - 0.54;
      for (let x = 0; x < size; x += 1) {
        const nx = x / size - 0.62;
        const grip = Math.exp(-(nx * nx * 6.5 + ny * ny * 8.5));
        const microScuff = (rand() - 0.5) * 0.018;
        const rough = Math.max(
          0.075,
          Math.min(0.22, 0.095 + grip * 0.075 + microScuff)
        );
        const val = Math.round(rough * 255);
        const idx = (y * size + x) * 4;
        d[idx] = val;
        d[idx + 1] = val;
        d[idx + 2] = val;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/** Smooth thin-film thickness map (0..1 mapped to 240..340nm via iridescenceThicknessMin/Max). */
function buildPvcOilThicknessMap(maxAniso: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const d = img.data;
    for (let y = 0; y < size; y += 1) {
      const v = y / size;
      for (let x = 0; x < size; x += 1) {
        const u = x / size;
        const wave =
          Math.sin(u * Math.PI * 3.2 + v * 2.1) * 0.35 +
          Math.cos(v * Math.PI * 2.6 - u * 1.8) * 0.25 +
          0.5;
        const val = Math.max(0, Math.min(255, Math.round(wave * 255)));
        const idx = (y * size + x) * 4;
        d[idx] = val;
        d[idx + 1] = val;
        d[idx + 2] = val;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Paired PVC card-back maps aligned with ISO/IEC 7811-2 magstripe [62..195]/605
 * and matte uncoated signature strip [334..424]/605.
 * Critical r187 invariant: non-anisotropic pixels encode R=255, G=128, B=0 so
 * normalize(2.0 * rg - 1.0) never receives (0, 0) and never emits NaN.
 */
function createDataCanvasTexture(
  canvas: HTMLCanvasElement,
  maxAniso: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function getMagstripeValues(
  inStripe: boolean,
  inSig: boolean
): { coatVal: number; roughVal: number } {
  if (inStripe) {
    return { coatVal: 36, roughVal: Math.round(0.28 * 255) };
  }
  if (inSig) {
    return { coatVal: 0, roughVal: Math.round(0.88 * 255) };
  }
  return { coatVal: 236, roughVal: Math.round(0.32 * 255) };
}

function buildMagstripeMaps(maxAniso: number): {
  anisotropyMap: THREE.CanvasTexture;
  clearcoatMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const anisoCanvas = createCanvas(size, size);
  const coatCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const aCtx = anisoCanvas.getContext("2d");
  const cCtx = coatCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");

  const magTop = Math.round((62 / 605) * size);
  const magBot = Math.round((195 / 605) * size);
  const sigTop = Math.round((334 / 605) * size);
  const sigBot = Math.round((424 / 605) * size);
  const sigLeft = Math.round((64 / 960) * size);
  const sigRight = Math.round((896 / 960) * size);

  if (aCtx && cCtx && rCtx) {
    const aImg = aCtx.createImageData(size, size);
    const cImg = cCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const ad = aImg.data;
    const cd = cImg.data;
    const rd = rImg.data;
    for (let y = 0; y < size; y += 1) {
      const inStripe = y >= magTop && y <= magBot;
      const inSigRow = y >= sigTop && y <= sigBot;
      const bStrength = inStripe ? 218 : 0;
      for (let x = 0; x < size; x += 1) {
        const inSig = inSigRow && x >= sigLeft && x <= sigRight;
        const { coatVal, roughVal } = getMagstripeValues(inStripe, inSig);
        const idx = (y * size + x) * 4;
        ad[idx] = 255;
        ad[idx + 1] = 128;
        ad[idx + 2] = bStrength;
        ad[idx + 3] = 255;

        cd[idx] = coatVal;
        cd[idx + 1] = coatVal;
        cd[idx + 2] = coatVal;
        cd[idx + 3] = 255;

        rd[idx] = roughVal;
        rd[idx + 1] = roughVal;
        rd[idx + 2] = roughVal;
        rd[idx + 3] = 255;
      }
    }
    aCtx.putImageData(aImg, 0, 0);
    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
  }

  return {
    anisotropyMap: createDataCanvasTexture(anisoCanvas, maxAniso),
    clearcoatMap: createDataCanvasTexture(coatCanvas, maxAniso),
    roughnessMap: createDataCanvasTexture(roughCanvas, maxAniso),
  };
}

/**
 * Generates coupled Roughness (G), NaN-safe Anisotropy (RG=(255,128), B=strength),
 * and Bump (height) maps from YVY titanium laser-ablated house & wordmark dark oxide pits.
 */
function buildTitaniumEngravingMaps(
  img: HTMLImageElement,
  maxAniso: number
): {
  anisotropyMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} | null {
  const w = 512;
  const h = Math.round(w / (860 / 541));
  const srcCanvas = createCanvas(w, h);
  const sCtx = srcCanvas.getContext("2d", { willReadFrequently: true });
  if (!sCtx) {
    return null;
  }
  sCtx.drawImage(img, 0, 0, w, h);
  const src = sCtx.getImageData(0, 0, w, h).data;

  const pit = new Float32Array(w * h);
  for (let y = 0; y < h; y += 1) {
    const ny = y / h;
    const inY = ny > 0.04 && ny < 0.96;
    for (let x = 0; x < w; x += 1) {
      const nx = x / w;
      const idx = y * w + x;
      if (!(inY && nx > 0.03 && nx < 0.97)) {
        pit[idx] = 0;
        continue;
      }
      const lum =
        (src[idx * 4] * 0.299 +
          src[idx * 4 + 1] * 0.587 +
          src[idx * 4 + 2] * 0.114) /
        255;
      pit[idx] = Math.max(0, Math.min(1, (0.61 - lum) / 0.16));
    }
  }

  const roughCanvas = createCanvas(w, h);
  const anisoCanvas = createCanvas(w, h);
  const bumpCanvas = createCanvas(w, h);
  const rCtx = roughCanvas.getContext("2d");
  const aCtx = anisoCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");
  if (!(rCtx && aCtx && bCtx)) {
    return null;
  }

  const rImg = rCtx.createImageData(w, h);
  const aImg = aCtx.createImageData(w, h);
  const bImg = bCtx.createImageData(w, h);
  const rand = makeSeededRand(20_260);

  for (let y = 0; y < h; y += 1) {
    let brushRun = 0;
    const rowGroove = (rand() - 0.5) * 0.18;
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      const p = pit[i];
      const nMax = Math.max(
        pit[Math.max(0, y - 1) * w + x],
        pit[Math.min(h - 1, y + 1) * w + x],
        pit[y * w + Math.max(0, x - 1)],
        pit[y * w + Math.min(w - 1, x + 1)]
      );
      const lip = Math.max(0, nMax - p);

      brushRun = brushRun * 0.9 + (rand() - 0.5) * 0.1;
      const brushH = (0.5 + rowGroove + brushRun) * (1 - p * 0.85);

      const height = Math.max(
        0,
        Math.min(1, 0.58 + brushH * 0.18 + lip * 0.14 - p * 0.44)
      );
      const rough = Math.max(
        0.14,
        Math.min(0.72, 0.24 + (0.5 - brushH) * 0.06 - lip * 0.08 + p * 0.34)
      );
      const anisoB = Math.round(255 * (1 - p * 0.85));

      const o = i * 4;
      const rv = Math.round(rough * 255);
      const bv = Math.round(height * 255);
      rImg.data[o] = rv;
      rImg.data[o + 1] = rv;
      rImg.data[o + 2] = rv;
      rImg.data[o + 3] = 255;

      bImg.data[o] = bv;
      bImg.data[o + 1] = bv;
      bImg.data[o + 2] = bv;
      bImg.data[o + 3] = 255;

      // CRITICAL r187 invariant: RG = (255, 128) everywhere so normalize(2*rg - 1) NEVER emits NaN!
      aImg.data[o] = 255;
      aImg.data[o + 1] = 128;
      aImg.data[o + 2] = anisoB;
      aImg.data[o + 3] = 255;
    }
  }
  rCtx.putImageData(rImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  aCtx.putImageData(aImg, 0, 0);

  const wrapLinear = (c: HTMLCanvasElement) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = maxAniso;
    t.needsUpdate = true;
    return t;
  };
  return {
    anisotropyMap: wrapLinear(anisoCanvas),
    bumpMap: wrapLinear(bumpCanvas),
    roughnessMap: wrapLinear(roughCanvas),
  };
}

export function createSharedWalletAssets(
  maxAniso = 8,
  mode: LookdevMode = "v2"
): SharedWalletAssets {
  const shadowTex = buildShadowTexture();
  const whitePlaceholder = createWhitePlaceholderTexture();
  if (mode === "baseline") {
    return {
      baselineBrushedBump: buildBaselineBrushedBump(),
      baselinePaperBump: buildBaselinePaperBump(),
      magstripeAnisotropyMap: null,
      magstripeClearcoatMap: null,
      magstripeRoughnessMap: null,
      metalMicro: null,
      paperMicro: null,
      pvcClearcoatRoughnessMap: null,
      pvcOilThicknessMap: null,
      shadowTex,
      whitePlaceholder,
    };
  }
  const mag = buildMagstripeMaps(maxAniso);
  return {
    baselineBrushedBump: null,
    baselinePaperBump: null,
    magstripeAnisotropyMap: mag.anisotropyMap,
    magstripeClearcoatMap: mag.clearcoatMap,
    magstripeRoughnessMap: mag.roughnessMap,
    metalMicro: buildBrushedMetalMaps(maxAniso),
    paperMicro: buildPaperFiberMaps(90_210, maxAniso, false),
    pvcClearcoatRoughnessMap: buildPvcClearcoatRoughnessMap(maxAniso),
    pvcOilThicknessMap: buildPvcOilThicknessMap(maxAniso),
    shadowTex,
    whitePlaceholder,
  };
}

export function disposeSharedWalletAssets(assets: SharedWalletAssets): void {
  assets.baselineBrushedBump?.dispose();
  assets.baselinePaperBump?.dispose();
  assets.magstripeAnisotropyMap?.dispose();
  assets.magstripeClearcoatMap?.dispose();
  assets.magstripeRoughnessMap?.dispose();
  assets.metalMicro?.dispose();
  assets.paperMicro?.dispose();
  assets.pvcClearcoatRoughnessMap?.dispose();
  assets.pvcOilThicknessMap?.dispose();
  assets.shadowTex.dispose();
  assets.whitePlaceholder.dispose();
}

export function createWalletStudioEnvironmentHandle(
  renderer: THREE.WebGLRenderer,
  mode: LookdevMode
): StudioEnvHandle {
  return createStudioEnvHandle(renderer, "wallet", mode);
}

function buildPassShape(
  shapeKind: WalletPassShape,
  innerW: number,
  innerH: number,
  outerW: number,
  outerH: number
): THREE.Shape {
  const hw = innerW * 0.5;
  const hh = innerH * 0.5;
  const r = Math.min(outerW * 0.029, hw * 0.2, hh * 0.2);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.absarc(hw - r, -hh + r, r, -Math.PI * 0.5, 0, false);

  if (shapeKind === "boarding") {
    const notchY = outerH * (0.5 - 0.476);
    const nr = outerW * 0.0175;
    shape.lineTo(hw, notchY - nr);
    shape.absarc(hw, notchY, nr, -Math.PI * 0.5, Math.PI * 0.5, true);
  }

  shape.lineTo(hw, hh - r);
  shape.absarc(hw - r, hh - r, r, 0, Math.PI * 0.5, false);

  if (shapeKind === "event") {
    // Smooth C2 raised-cosine S-curve matching Apple Wallet event-pass notch without shoulder kinks
    const halfSpan = outerW * 0.118;
    const depth = outerW * 0.0415;
    const samples = 24;
    shape.lineTo(halfSpan, hh);
    for (let s = 1; s <= samples; s += 1) {
      const u = s / samples;
      const x = halfSpan * (1 - 2 * u);
      const bell = 0.5 * (1 + Math.cos((Math.PI * x) / halfSpan));
      const shaped = bell * bell * (3 - 2 * bell);
      shape.lineTo(x, hh - depth * shaped);
    }
  }

  shape.lineTo(-hw + r, hh);
  shape.absarc(-hw + r, hh - r, r, Math.PI * 0.5, Math.PI, false);

  if (shapeKind === "boarding") {
    const notchY = outerH * (0.5 - 0.476);
    const nr = outerW * 0.0175;
    shape.lineTo(-hw, notchY + nr);
    shape.absarc(-hw, notchY, nr, Math.PI * 0.5, -Math.PI * 0.5, true);
  }

  shape.lineTo(-hw, -hh + r);
  shape.absarc(-hw + r, -hh + r, r, Math.PI, Math.PI * 1.5, false);
  shape.closePath();
  return shape;
}

interface TriangleBucket {
  norms: number[];
  pos: number[];
  uvs: number[];
}

function pushFaceTriangle(
  bucket: TriangleBucket,
  posAttr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  normAttr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  idx0: number,
  w: number,
  h: number,
  mirrorU: boolean,
  forcedNormalZ: number | null
): void {
  for (let k = 0; k < 3; k += 1) {
    const vi = idx0 + k;
    const x = posAttr.getX(vi);
    const y = posAttr.getY(vi);
    const z = posAttr.getZ(vi);
    bucket.pos.push(x, y, z);
    if (forcedNormalZ === null) {
      bucket.norms.push(
        normAttr.getX(vi),
        normAttr.getY(vi),
        normAttr.getZ(vi)
      );
    } else {
      bucket.norms.push(0, 0, forcedNormalZ);
    }
    const rawU = Math.max(0, Math.min(1, x / w + 0.5));
    const u = mirrorU ? 1 - rawU : rawU;
    const v = Math.max(0, Math.min(1, y / h + 0.5));
    bucket.uvs.push(u, v);
  }
}

/**
 * Unwrapped perimeter x depth UVs for extruded side walls & bevels so det(dUV) != 0
 * everywhere and atan2 branch cuts wrap cleanly without tearing.
 */
function pushRimTriangle(
  bucket: TriangleBucket,
  posAttr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  normAttr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  idx0: number,
  halfTotalDepth: number
): void {
  const rawU: [number, number, number] = [0, 0, 0];
  const rawV: [number, number, number] = [0, 0, 0];
  for (let k = 0; k < 3; k += 1) {
    const vi = idx0 + k;
    const x = posAttr.getX(vi);
    const y = posAttr.getY(vi);
    const z = posAttr.getZ(vi);
    bucket.pos.push(x, y, z);
    bucket.norms.push(normAttr.getX(vi), normAttr.getY(vi), normAttr.getZ(vi));
    rawU[k] = (Math.atan2(y, x) + Math.PI) / (Math.PI * 2);
    rawV[k] = Math.max(
      0,
      Math.min(1, (z + halfTotalDepth) / Math.max(0.002, halfTotalDepth * 2))
    );
  }
  const minU = Math.min(rawU[0], rawU[1], rawU[2]);
  const maxU = Math.max(rawU[0], rawU[1], rawU[2]);
  const crossesSeam = maxU - minU > 0.5;
  for (let k = 0; k < 3; k += 1) {
    const uUnwrapped = crossesSeam && rawU[k] < 0.5 ? rawU[k] + 1 : rawU[k];
    bucket.uvs.push(uUnwrapped * 4, rawV[k]);
  }
}

/**
 * Compute smooth welded creased bevel normals at 1e-4 world precision.
 * Scales temporary positions x100 before BufferGeometryUtils.toCreasedNormals
 * (whose internal hashMultiplier = 100 would otherwise quantize 0.006 bevels).
 */
function computeWeldedEdgeNormals(edgePositions: number[]): number[] {
  const scaled = new Float32Array(edgePositions.length);
  for (let i = 0; i < edgePositions.length; i += 1) {
    scaled[i] = edgePositions[i] * 100;
  }
  const tempGeo = new THREE.BufferGeometry();
  tempGeo.setAttribute("position", new THREE.BufferAttribute(scaled, 3));
  const creased = toCreasedNormals(tempGeo, Math.PI * 0.45);
  const normArr = Array.from(creased.attributes.normal.array as Float32Array);
  if (creased !== tempGeo) {
    creased.dispose();
  }
  tempGeo.dispose();
  return normArr;
}

/**
 * Extruded watertight 3D card/pass geometry with 3 clean material groups:
 *   0 = front face (exact 0..1 UVs, forced +Z normal in v2)
 *   1 = beveled side walls & notch rims (welded smooth normals + unwrapped rim UVs in v2)
 *   2 = back face (mirrored UVs so text reads left-to-right from -Z, forced -Z normal in v2)
 */
function resolveCardBevel(
  materialKind: WalletMaterialKind,
  isUpgraded: boolean
): { bevelSize: number; bevelThickness: number } {
  if (!isUpgraded) {
    return { bevelSize: 0.0055, bevelThickness: 0.006 };
  }
  if (materialKind === "metal") {
    return { bevelSize: 0.008, bevelThickness: 0.0082 };
  }
  if (materialKind === "boarding") {
    return { bevelSize: 0.0038, bevelThickness: 0.004 };
  }
  return { bevelSize: 0.0058, bevelThickness: 0.0062 };
}

function createWalletCardGeometry(
  shapeKind: WalletPassShape,
  materialKind: WalletMaterialKind,
  w: number,
  h: number,
  bodyDepth: number,
  mode: LookdevMode
): THREE.BufferGeometry {
  const isUpgraded = mode !== "baseline";
  const { bevelSize, bevelThickness } = resolveCardBevel(
    materialKind,
    isUpgraded
  );
  const innerW = Math.max(0.2, w - bevelSize * 2);
  const innerH = Math.max(0.2, h - bevelSize * 2);
  const shape = buildPassShape(shapeKind, innerW, innerH, w, h);

  const raw = new THREE.ExtrudeGeometry(shape, {
    bevelEnabled: true,
    bevelSegments: isUpgraded ? 4 : 3,
    bevelSize,
    bevelThickness,
    curveSegments: isUpgraded ? 28 : 22,
    depth: bodyDepth,
    steps: 1,
  });
  raw.translate(0, 0, -bodyDepth * 0.5);

  const posAttr = raw.attributes.position;
  const normAttr = raw.attributes.normal;
  const front: TriangleBucket = { norms: [], pos: [], uvs: [] };
  const edge: TriangleBucket = { norms: [], pos: [], uvs: [] };
  const back: TriangleBucket = { norms: [], pos: [], uvs: [] };

  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const faceNormal = new THREE.Vector3();
  const halfTotalDepth = bodyDepth * 0.5 + bevelThickness;

  for (let i = 0; i < posAttr.count; i += 3) {
    v0.fromBufferAttribute(posAttr, i);
    v1.fromBufferAttribute(posAttr, i + 1);
    v2.fromBufferAttribute(posAttr, i + 2);
    e1.subVectors(v1, v0);
    e2.subVectors(v2, v0);
    faceNormal.crossVectors(e1, e2).normalize();

    if (faceNormal.z > 0.995) {
      pushFaceTriangle(
        front,
        posAttr,
        normAttr,
        i,
        w,
        h,
        false,
        isUpgraded ? 1 : null
      );
    } else if (faceNormal.z < -0.995) {
      pushFaceTriangle(
        back,
        posAttr,
        normAttr,
        i,
        w,
        h,
        true,
        isUpgraded ? -1 : null
      );
    } else if (isUpgraded) {
      pushRimTriangle(edge, posAttr, normAttr, i, halfTotalDepth);
    } else {
      pushFaceTriangle(edge, posAttr, normAttr, i, w, h, false, null);
    }
  }

  raw.dispose();

  const edgeNorms =
    isUpgraded && edge.pos.length > 0
      ? computeWeldedEdgeNormals(edge.pos)
      : edge.norms;

  const totalPos = [...front.pos, ...edge.pos, ...back.pos];
  const totalNorms = [...front.norms, ...edgeNorms, ...back.norms];
  const totalUvs = [...front.uvs, ...edge.uvs, ...back.uvs];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(totalPos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(totalNorms, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(totalUvs, 2));

  const frontVerts = front.pos.length / 3;
  const edgeVerts = edge.pos.length / 3;
  const backVerts = back.pos.length / 3;
  geo.addGroup(0, frontVerts, 0);
  geo.addGroup(frontVerts, edgeVerts, 1);
  geo.addGroup(frontVerts + edgeVerts, backVerts, 2);
  geo.computeBoundingSphere();
  return geo;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
      }
      current = word;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
}

function drawContactlessIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string,
  s: number
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4 * s;
  ctx.lineCap = "round";
  for (const radius of [12, 22, 32]) {
    ctx.beginPath();
    ctx.arc(cx - 10 * s, cy, radius * s, -Math.PI * 0.28, Math.PI * 0.28);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMetalCardBack(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pass: WalletPassItem
): void {
  const s = w / 960;
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#cbc4b9");
  grad.addColorStop(0.5, "#dfd9cf");
  grad.addColorStop(1, "#b8b0a4");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle etched hairline inset frame (no painted white bands)
  ctx.strokeStyle = "rgba(64, 58, 51, 0.22)";
  ctx.lineWidth = 1.6 * s;
  ctx.strokeRect(48 * s, 48 * s, w - 96 * s, h - 96 * s);

  // Corner registration hairlines
  ctx.strokeStyle = "rgba(56, 50, 44, 0.34)";
  ctx.lineWidth = 1.5 * s;
  const tick = 14 * s;
  for (const [cx, cy, dx, dy] of [
    [66 * s, 66 * s, 1, 1],
    [w - 66 * s, 66 * s, -1, 1],
    [66 * s, h - 66 * s, 1, -1],
    [w - 66 * s, h - 66 * s, -1, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + tick * dy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + tick * dx, cy);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(52, 47, 41, 0.76)";
  ctx.font = `600 ${Math.round(21 * s)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText("APPLE HOME KEY · NFC", 80 * s, 114 * s);

  drawContactlessIcon(ctx, w - 104 * s, 106 * s, "rgba(52, 47, 41, 0.56)", s);

  // Recessed laser-etched dark oxide rule
  ctx.fillStyle = "rgba(58, 52, 46, 0.2)";
  ctx.fillRect(80 * s, 144 * s, w - 160 * s, 1.5 * s);

  ctx.fillStyle = "rgba(40, 36, 32, 0.88)";
  ctx.font = `600 ${Math.round(44 * s)}px system-ui, -apple-system, sans-serif`;
  ctx.fillText("VYV HOUSE", 80 * s, h * 0.46);

  ctx.fillStyle = "rgba(58, 53, 47, 0.74)";
  ctx.font = `500 ${Math.round(23 * s)}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(pass.note, 80 * s, h * 0.57);

  ctx.fillStyle = "rgba(68, 62, 55, 0.64)";
  ctx.font = `500 ${Math.round(19 * s)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText("CHEONGDAM · SEOUL · GRADE 5 TI", 80 * s, h - 82 * s);
  ctx.textAlign = "right";
  ctx.fillText(`SPECIMEN · ${pass.date}`, w - 80 * s, h - 82 * s);
  ctx.textAlign = "left";
}

function drawTransitCardBack(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pass: WalletPassItem,
  isUpgraded: boolean
): void {
  const s = w / 960;
  ctx.fillStyle = "#f4f3ef";
  ctx.fillRect(0, 0, w, h);

  // Exact ISO/IEC 7811-2 iron-oxide magnetic stripe [62..195]/605
  ctx.fillStyle = isUpgraded ? "#1d1917" : "#222428";
  const magY = Math.round((62 / 605) * h);
  const magH = Math.round((133 / 605) * h);
  ctx.fillRect(0, magY, w, magH);

  ctx.fillStyle = pass.accentColor;
  ctx.fillRect(0, magY + magH, w, Math.round(7 * s));

  const isJapaneseIc = pass.id === "suica-tokyo" || pass.id === "pasmo-tokyo";
  ctx.fillStyle = "#1d1f23";
  ctx.font = `600 ${Math.round(31 * s)}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(pass.title, 64 * s, 260 * s);

  ctx.fillStyle = "#5c5f66";
  ctx.font = `500 ${Math.round(21 * s)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText(pass.meta, 64 * s, 300 * s);

  drawContactlessIcon(ctx, w - 92 * s, 270 * s, "#5c5f66", s);

  // Uncoated matte signature panel [334..424]/605 aligned with magstripeRoughnessMap
  const sigY = Math.round((334 / 605) * h);
  const sigH = Math.round((90 / 605) * h);
  const sigX = Math.round(64 * s);
  const sigW = w - sigX * 2;
  ctx.fillStyle = "#eae7df";
  ctx.fillRect(sigX, sigY, sigW, sigH);

  // Subtle safety micro-guilloche wave inside signature panel
  ctx.save();
  ctx.beginPath();
  ctx.rect(sigX, sigY, sigW, sigH);
  ctx.clip();
  ctx.strokeStyle = "rgba(88, 92, 98, 0.11)";
  ctx.lineWidth = 1.2 * s;
  for (let row = 0; row < 4; row += 1) {
    ctx.beginPath();
    const baseY = sigY + (row + 0.8) * (sigH / 4.4);
    for (let x = sigX; x <= sigX + sigW; x += 12 * s) {
      const y = baseY + Math.sin((x - sigX) * 0.04 + row * 1.1) * 4 * s;
      if (x === sigX) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = "rgba(42, 44, 48, 0.14)";
  ctx.lineWidth = 1.2 * s;
  ctx.strokeRect(sigX, sigY, sigW, sigH);

  ctx.fillStyle = "#3f4147";
  ctx.font = `500 ${Math.round(22 * s)}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(pass.note, sigX + 20 * s, sigY + sigH * 0.58);

  ctx.fillStyle = "#7a7d84";
  ctx.font = `500 ${Math.round(18 * s)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText(
    isJapaneseIc
      ? "FELICA · EXPRESS TRANSIT ARCHIVE"
      : "CLIPPER · EXPRESS TRANSIT ARCHIVE",
    64 * s,
    h - 58 * s
  );
  ctx.textAlign = "right";
  ctx.fillText(`${pass.date} · 2026`, w - 64 * s, h - 58 * s);
  ctx.textAlign = "left";
}

function drawArchivalBarcodeSilhouette(
  ctx: CanvasRenderingContext2D,
  seedStr: string,
  x: number,
  y: number,
  width: number,
  height: number
): void {
  let hash = 131_542_391;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash = (hash * 33 + seedStr.charCodeAt(i)) % 2_147_483_647;
  }
  const rand = makeSeededRand(hash);
  ctx.fillStyle = "rgba(28, 30, 34, 0.62)";
  let cur = x;
  const end = x + width;
  while (cur < end - 4) {
    const barW = (rand() > 0.58 ? 3.2 : 1.7) * (width / 190);
    const gapW = (rand() > 0.52 ? 2.8 : 1.5) * (width / 190);
    ctx.fillRect(cur, y, Math.min(barW, end - cur), height);
    cur += barW + gapW;
  }
}

function drawBoardingPassBack(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pass: WalletPassItem
): void {
  const s = w / 960;
  ctx.fillStyle = "#f7f6f2";
  ctx.fillRect(0, 0, w, h);

  const bandH = 108 * s;
  ctx.fillStyle = pass.accentColor;
  ctx.fillRect(0, 0, w, bandH);

  ctx.fillStyle = pass.backLightText
    ? "rgba(255, 255, 255, 0.92)"
    : "rgba(24, 24, 24, 0.88)";
  ctx.font = `600 ${Math.round(22 * s)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText(pass.backCode, 60 * s, bandH - 35 * s);
  ctx.textAlign = "right";
  ctx.fillText(pass.date, w - 60 * s, bandH - 35 * s);
  ctx.textAlign = "left";

  const contentTop = bandH + 68 * s;
  ctx.fillStyle = "#191a1d";
  ctx.font = `600 ${Math.round(35 * s)}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(pass.title, 60 * s, contentTop);

  ctx.fillStyle = "#5c5e64";
  ctx.font = `500 ${Math.round(23 * s)}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(pass.subtitle, 60 * s, contentTop + 42 * s);

  // Align perforation line strictly to physical side tear notches (0.476 * H)
  const perfY = Math.round(h * 0.476);
  ctx.fillStyle = "rgba(28, 28, 30, 0.24)";
  const step = 18 * s;
  for (let x = 58 * s; x < w - 58 * s; x += step) {
    ctx.fillRect(x, perfY - 1 * s, 9 * s, 2 * s);
  }

  ctx.fillStyle = "#7a7c82";
  ctx.font = `600 ${Math.round(17 * s)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText("FLIGHT MANIFEST", 60 * s, perfY + 46 * s);

  ctx.fillStyle = "#222428";
  ctx.font = `500 ${Math.round(22 * s)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText(pass.meta, 60 * s, perfY + 82 * s);

  ctx.fillStyle = "#7a7c82";
  ctx.font = `600 ${Math.round(17 * s)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText("FIELD NOTE", 60 * s, perfY + 136 * s);

  ctx.fillStyle = "#36383e";
  ctx.font = `500 ${Math.round(23 * s)}px system-ui, -apple-system, sans-serif`;
  const lines = wrapTextLines(ctx, pass.note, w - 120 * s);
  for (let i = 0; i < Math.min(2, lines.length); i += 1) {
    ctx.fillText(lines[i], 60 * s, perfY + 174 * s + i * 34 * s);
  }

  ctx.strokeStyle = "rgba(28, 28, 30, 0.13)";
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.moveTo(60 * s, h - 98 * s);
  ctx.lineTo(w - 60 * s, h - 98 * s);
  ctx.stroke();

  // Non-PII IATA Res 792 archival barcode silhouette (replaces redaction placeholder)
  drawArchivalBarcodeSilhouette(
    ctx,
    pass.id,
    60 * s,
    h - 78 * s,
    210 * s,
    34 * s
  );

  ctx.fillStyle = "#787a81";
  ctx.font = `500 ${Math.round(18 * s)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = "right";
  ctx.fillText("IATA ARCHIVE SPECIMEN · 2026", w - 60 * s, h - 54 * s);
  ctx.textAlign = "left";
}

function drawEventPassBack(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pass: WalletPassItem
): void {
  const s = w / 960;
  ctx.fillStyle = "#f7f6f2";
  ctx.fillRect(0, 0, w, h);

  const bandH = 134 * s;
  ctx.fillStyle = pass.accentColor;
  ctx.fillRect(0, 0, w, bandH);

  ctx.fillStyle = pass.backLightText
    ? "rgba(255, 255, 255, 0.92)"
    : "rgba(24, 24, 24, 0.88)";
  ctx.font = `600 ${Math.round(21 * s)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText(pass.backCode, 60 * s, bandH - 32 * s);
  ctx.textAlign = "right";
  ctx.fillText(pass.date, w - 60 * s, bandH - 32 * s);
  ctx.textAlign = "left";

  const contentTop = bandH + 72 * s;
  ctx.fillStyle = "#191a1d";
  ctx.font = `600 ${Math.round(35 * s)}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(pass.title, 60 * s, contentTop);

  ctx.fillStyle = "#5c5e64";
  ctx.font = `500 ${Math.round(23 * s)}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(pass.subtitle, 60 * s, contentTop + 42 * s);

  // Clean Swiss archival rule (no boarding-pass tear perforation on event tickets)
  const ruleY = contentTop + 76 * s;
  ctx.strokeStyle = "rgba(28, 28, 30, 0.14)";
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.moveTo(60 * s, ruleY);
  ctx.lineTo(w - 60 * s, ruleY);
  ctx.stroke();

  ctx.fillStyle = "#7a7c82";
  ctx.font = `600 ${Math.round(17 * s)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText("VENUE & CREDENTIAL", 60 * s, ruleY + 46 * s);

  ctx.fillStyle = "#222428";
  ctx.font = `500 ${Math.round(22 * s)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText(pass.meta, 60 * s, ruleY + 82 * s);

  ctx.fillStyle = "#7a7c82";
  ctx.font = `600 ${Math.round(17 * s)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText("FIELD NOTE", 60 * s, ruleY + 138 * s);

  ctx.fillStyle = "#36383e";
  ctx.font = `500 ${Math.round(23 * s)}px system-ui, -apple-system, sans-serif`;
  const lines = wrapTextLines(ctx, pass.note, w - 210 * s);
  for (let i = 0; i < Math.min(2, lines.length); i += 1) {
    ctx.fillText(lines[i], 60 * s, ruleY + 176 * s + i * 35 * s);
  }

  // Subtle blind-debossed circular archival colophon mark
  const sealX = w - 104 * s;
  const sealY = h - 146 * s;
  const sealR = 34 * s;
  ctx.strokeStyle = "rgba(28, 28, 30, 0.16)";
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.arc(sealX, sealY, sealR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(28, 28, 30, 0.34)";
  ctx.font = `600 ${Math.round(14 * s)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = "center";
  ctx.fillText("2026", sealX, sealY + 5 * s);
  ctx.textAlign = "left";

  ctx.strokeStyle = "rgba(28, 28, 30, 0.12)";
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.moveTo(60 * s, h - 84 * s);
  ctx.lineTo(w - 60 * s, h - 84 * s);
  ctx.stroke();

  ctx.fillStyle = "#787a81";
  ctx.font = `500 ${Math.round(18 * s)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText("COLOPHON · NON-TRANSFERABLE PASS", 60 * s, h - 46 * s);
  ctx.textAlign = "right";
  ctx.fillText("APPLE WALLET · 2026 ARCHIVE", w - 60 * s, h - 46 * s);
  ctx.textAlign = "left";
}

function buildPassBackTexture(
  pass: WalletPassItem,
  maxAniso: number,
  mode: LookdevMode
): THREE.CanvasTexture {
  const isUpgraded = mode !== "baseline";
  const w = isUpgraded ? 1440 : 960;
  const h = Math.round(w / pass.aspect);
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    if (pass.material === "metal") {
      drawMetalCardBack(ctx, w, h, pass);
    } else if (pass.material === "pvc") {
      drawTransitCardBack(ctx, w, h, pass, isUpgraded);
    } else if (pass.shape === "boarding") {
      drawBoardingPassBack(ctx, w, h, pass);
    } else {
      drawEventPassBack(ctx, w, h, pass);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function ensureWalletCardBackTexture(
  rig: WalletCardRig,
  maxAniso: number
): boolean {
  if (rig.backTexLoaded || rig.mode === "furnace") {
    return false;
  }
  const hadMap = Boolean(rig.backMat.map);
  const backTex = buildPassBackTexture(rig.pass, maxAniso, rig.mode);
  rig.backMat.map = backTex;
  rig.backMat.color.set(0xff_ff_ff);
  rig.backMat.userData.ownedMap = backTex;
  if (!hadMap) {
    rig.backMat.needsUpdate = true;
  }
  rig.backTexLoaded = true;
  return true;
}

function getCardWorldWidth(
  material: WalletMaterialKind,
  mode: LookdevMode
): number {
  if (mode === "baseline") {
    return CARD_WORLD_WIDTH;
  }
  if (material === "boarding") {
    return 2.16;
  }
  if (material === "event") {
    return 2.04;
  }
  return 1.92;
}

function getBodyDepth(material: WalletMaterialKind, mode: LookdevMode): number {
  if (material === "metal") {
    return mode === "baseline" ? 0.032 : 0.044;
  }
  if (material === "pvc") {
    return 0.025;
  }
  if (material === "badge") {
    return 0.022;
  }
  if (material === "boarding") {
    return mode === "baseline" ? 0.018 : 0.013;
  }
  return 0.019;
}

function createBaselineFrontMaterial(
  pass: WalletPassItem,
  shared: SharedWalletAssets
): THREE.MeshPhysicalMaterial {
  const baseColor = new THREE.Color(pass.edgeColor);
  if (pass.material === "metal") {
    return new THREE.MeshPhysicalMaterial({
      bumpMap: shared.baselineBrushedBump,
      bumpScale: 0.006,
      clearcoat: 0.32,
      clearcoatRoughness: 0.24,
      color: baseColor,
      envMapIntensity: 1.4,
      metalness: 0.38,
      roughness: 0.28,
    });
  }
  if (pass.material === "pvc") {
    return new THREE.MeshPhysicalMaterial({
      clearcoat: 0.82,
      clearcoatRoughness: 0.14,
      color: baseColor,
      envMapIntensity: 0.95,
      metalness: 0.04,
      roughness: 0.26,
    });
  }
  if (pass.material === "badge") {
    return new THREE.MeshPhysicalMaterial({
      clearcoat: 0.42,
      clearcoatRoughness: 0.26,
      color: baseColor,
      envMapIntensity: 0.72,
      metalness: 0.04,
      roughness: 0.36,
    });
  }
  return new THREE.MeshPhysicalMaterial({
    bumpMap: shared.baselinePaperBump,
    bumpScale: 0.0025,
    clearcoat: pass.material === "event" ? 0.14 : 0.06,
    clearcoatRoughness: 0.52,
    color: baseColor,
    envMapIntensity: 0.5,
    metalness: 0.02,
    roughness: pass.material === "event" ? 0.48 : 0.58,
  });
}

function createUpgradedPaperFrontMaterial(options: {
  baseColor: THREE.Color;
  envTex: THREE.Texture;
  isEvent: boolean;
  isFurnace: boolean;
  mode: LookdevMode;
  shared: SharedWalletAssets;
  textLodBias: number;
}): THREE.MeshPhysicalMaterial {
  const { baseColor, envTex, isEvent, isFurnace, mode, shared, textLodBias } =
    options;
  let sheenStrength = 0;
  if (!isFurnace) {
    sheenStrength = isEvent ? 0.14 : 0.24;
  }
  const mat = new THREE.MeshPhysicalMaterial({
    bumpMap: shared.paperMicro?.bumpMap ?? null,
    bumpScale: 0.0022,
    clearcoat: isEvent ? 0.08 : 0,
    clearcoatRoughness: 0.46,
    color: baseColor,
    diffuseRoughness: isEvent ? 0.36 : 0.64,
    metalness: 0,
    roughness: isEvent ? 0.54 : 0.74,
    roughnessMap: shared.paperMicro?.roughnessMap ?? null,
    sheen: sheenStrength,
    sheenColor: new THREE.Color(0xea_e6_de),
    sheenRoughness: isEvent ? 0.72 : 0.84,
    specularIntensity: isEvent ? 0.44 : 0.3,
  });
  bindMaterialEnv(mat, envTex, isEvent ? 0.56 : 0.46, mode);
  applyPhysicalLookdevPatch(mat, { specularAA: true, textLodBias });
  return mat;
}

function createFrontMaterial(
  pass: WalletPassItem,
  shared: SharedWalletAssets,
  envTex: THREE.Texture,
  maxAniso: number,
  mode: LookdevMode
): THREE.MeshPhysicalMaterial {
  if (mode === "baseline") {
    return createBaselineFrontMaterial(pass, shared);
  }
  const isFurnace = mode === "furnace";
  const placeholderMap = isFurnace ? null : shared.whitePlaceholder;
  const baseColor = isFurnace
    ? new THREE.Color(0xff_ff_ff)
    : new THREE.Color(pass.edgeColor);
  const textLodBias = !isFurnace && maxAniso < 8 ? -0.45 : 0;

  if (pass.material === "metal") {
    const mat = new THREE.MeshPhysicalMaterial({
      anisotropy: 0.82,
      anisotropyRotation: Math.PI * 0.5,
      bumpMap: shared.metalMicro?.bumpMap ?? null,
      bumpScale: 0.0045,
      clearcoat: 0,
      color: baseColor,
      map: placeholderMap,
      metalness: 0.96,
      roughness: 0.26,
      roughnessMap: shared.metalMicro?.roughnessMap ?? null,
    });
    bindMaterialEnv(mat, envTex, 1.04, mode);
    applyPhysicalLookdevPatch(mat, {
      f82Tint: isFurnace ? undefined : TITANIUM_F82,
      specularAA: true,
      textLodBias,
    });
    return mat;
  }

  if (pass.material === "pvc") {
    const mat = new THREE.MeshPhysicalMaterial({
      clearcoat: 0.86,
      clearcoatRoughness: 1,
      clearcoatRoughnessMap: shared.pvcClearcoatRoughnessMap,
      color: baseColor,
      iridescence: isFurnace ? 0 : 0.14,
      iridescenceIOR: 1.45,
      iridescenceThicknessMap: shared.pvcOilThicknessMap,
      iridescenceThicknessMaximum: 340,
      iridescenceThicknessMinimum: 240,
      map: placeholderMap,
      metalness: 0,
      roughness: 0.34,
      specularIntensity: 0.42,
    });
    bindMaterialEnv(mat, envTex, 1.04, mode);
    applyPhysicalLookdevPatch(mat, { specularAA: true, textLodBias });
    return mat;
  }

  if (pass.material === "badge") {
    const mat = new THREE.MeshPhysicalMaterial({
      clearcoat: 0.38,
      clearcoatRoughness: 0.24,
      color: baseColor,
      diffuseRoughness: 0.18,
      iridescence: isFurnace ? 0 : 0.06,
      iridescenceIOR: 1.45,
      iridescenceThicknessMaximum: 340,
      iridescenceThicknessMinimum: 240,
      map: placeholderMap,
      metalness: 0,
      roughness: 0.4,
      specularIntensity: 0.46,
    });
    bindMaterialEnv(mat, envTex, 0.82, mode);
    applyPhysicalLookdevPatch(mat, { specularAA: true, textLodBias });
    return mat;
  }

  const paperMat = createUpgradedPaperFrontMaterial({
    baseColor,
    envTex,
    isEvent: pass.material === "event",
    isFurnace,
    mode,
    shared,
    textLodBias,
  });
  paperMat.map = placeholderMap;
  return paperMat;
}

function createEdgeMaterial(
  pass: WalletPassItem,
  envTex: THREE.Texture,
  mode: LookdevMode
): THREE.MeshPhysicalMaterial {
  const edgeColor = new THREE.Color(pass.edgeColor);
  if (mode === "baseline") {
    if (pass.material === "metal") {
      return new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#ded8ce"),
        envMapIntensity: 1.5,
        metalness: 0.55,
        roughness: 0.24,
      });
    }
    if (pass.material === "pvc") {
      return new THREE.MeshPhysicalMaterial({
        clearcoat: 0.5,
        color: edgeColor.clone().lerp(new THREE.Color("#f0efe9"), 0.45),
        envMapIntensity: 0.85,
        metalness: 0.06,
        roughness: 0.3,
      });
    }
    return new THREE.MeshPhysicalMaterial({
      color: edgeColor.clone().lerp(new THREE.Color("#e8e6e0"), 0.28),
      envMapIntensity: 0.52,
      metalness: 0.03,
      roughness: 0.55,
    });
  }

  const isFurnace = mode === "furnace";
  if (pass.material === "metal") {
    // Zaratsu-grade diamond-cut chamfer (0.11 roughness un-blurred by map-only SAA fix)
    const mat = new THREE.MeshPhysicalMaterial({
      anisotropy: 0,
      color: isFurnace
        ? new THREE.Color(0xff_ff_ff)
        : new THREE.Color("#dad4ca"),
      metalness: 0.96,
      roughness: 0.11,
    });
    bindMaterialEnv(mat, envTex, 1.44, mode);
    applyPhysicalLookdevPatch(mat, {
      f82Tint: isFurnace ? undefined : TITANIUM_F82,
      specularAA: true,
    });
    return mat;
  }

  if (pass.material === "pvc") {
    const coreColor = edgeColor.clone().lerp(new THREE.Color("#dfddd7"), 0.55);
    const filmColor = new THREE.Color("#f2f1ec");
    const mat = new THREE.MeshPhysicalMaterial({
      anisotropy: 0,
      clearcoat: 0,
      color: isFurnace ? new THREE.Color(0xff_ff_ff) : coreColor,
      metalness: 0,
      roughness: 0.38,
      specularIntensity: 0.44,
    });
    bindMaterialEnv(mat, envTex, 0.78, mode);
    applyPhysicalLookdevPatch(mat, {
      rimProfile: isFurnace
        ? undefined
        : {
            coreColor,
            filmColor,
            pipeStrength: 0.14,
          },
      specularAA: true,
    });
    return mat;
  }

  // Die-cut paperboard/cardstock core inside notch & perimeter walls
  const coreColor = new THREE.Color(
    pass.material === "event" ? "#ddd8ce" : "#e6e2d9"
  );
  const filmColor = edgeColor.clone().lerp(coreColor, 0.2);
  const mat = new THREE.MeshPhysicalMaterial({
    anisotropy: 0,
    color: isFurnace ? new THREE.Color(0xff_ff_ff) : coreColor,
    diffuseRoughness: 0.68,
    metalness: 0,
    roughness: 0.8,
    specularIntensity: 0.28,
  });
  bindMaterialEnv(mat, envTex, 0.44, mode);
  applyPhysicalLookdevPatch(mat, {
    rimProfile: isFurnace
      ? undefined
      : {
          coreColor,
          filmColor,
          pipeStrength: 0,
        },
    specularAA: true,
  });
  return mat;
}

function createBaselineBackMaterial(
  pass: WalletPassItem,
  backTex: THREE.CanvasTexture | null,
  shared: SharedWalletAssets
): THREE.MeshPhysicalMaterial {
  if (pass.material === "metal") {
    return new THREE.MeshPhysicalMaterial({
      bumpMap: shared.baselineBrushedBump,
      bumpScale: 0.006,
      clearcoat: 0.28,
      clearcoatRoughness: 0.26,
      color: 0xff_ff_ff,
      envMapIntensity: 1.35,
      map: backTex,
      metalness: 0.36,
      roughness: 0.3,
    });
  }
  if (pass.material === "pvc") {
    return new THREE.MeshPhysicalMaterial({
      clearcoat: 0.6,
      clearcoatRoughness: 0.22,
      color: 0xff_ff_ff,
      envMapIntensity: 0.85,
      map: backTex,
      metalness: 0.04,
      roughness: 0.32,
    });
  }
  return new THREE.MeshPhysicalMaterial({
    bumpMap: shared.baselinePaperBump,
    bumpScale: 0.0025,
    color: 0xff_ff_ff,
    envMapIntensity: 0.45,
    map: backTex,
    metalness: 0.02,
    roughness: 0.62,
  });
}

interface PhysicalBackContext {
  activeMap: THREE.Texture | null;
  envTex: THREE.Texture;
  initialColor: THREE.Color;
  isFurnace: boolean;
  mode: LookdevMode;
  shared: SharedWalletAssets;
  textLodBias: number;
}

function createMetalBackMaterial(
  ctx: PhysicalBackContext
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    anisotropy: 0.8,
    anisotropyRotation: Math.PI * 0.5,
    bumpMap: ctx.shared.metalMicro?.bumpMap ?? null,
    bumpScale: 0.0045,
    clearcoat: 0,
    color: ctx.initialColor,
    map: ctx.activeMap,
    metalness: 0.96,
    roughness: 0.26,
    roughnessMap: ctx.shared.metalMicro?.roughnessMap ?? null,
  });
  bindMaterialEnv(mat, ctx.envTex, 1.04, ctx.mode);
  applyPhysicalLookdevPatch(mat, {
    f82Tint: ctx.isFurnace ? undefined : TITANIUM_F82,
    specularAA: true,
    textLodBias: ctx.textLodBias,
  });
  return mat;
}

function createPvcBackMaterial(
  ctx: PhysicalBackContext
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    anisotropy: ctx.isFurnace ? 0 : 0.72,
    anisotropyMap: ctx.isFurnace ? null : ctx.shared.magstripeAnisotropyMap,
    anisotropyRotation: Math.PI * 0.5,
    clearcoat: 0.84,
    clearcoatMap: ctx.isFurnace ? null : ctx.shared.magstripeClearcoatMap,
    clearcoatRoughness: 0.16,
    color: ctx.initialColor,
    map: ctx.activeMap,
    metalness: 0,
    roughness: 1,
    roughnessMap: ctx.isFurnace ? null : ctx.shared.magstripeRoughnessMap,
    specularIntensity: 0.42,
  });
  bindMaterialEnv(mat, ctx.envTex, 0.96, ctx.mode);
  applyPhysicalLookdevPatch(mat, {
    specularAA: true,
    textLodBias: ctx.textLodBias,
  });
  return mat;
}

function createPaperBackMaterial(
  ctx: PhysicalBackContext,
  isBoarding: boolean
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    bumpMap: ctx.shared.paperMicro?.bumpMap ?? null,
    bumpScale: 0.0024,
    color: ctx.initialColor,
    diffuseRoughness: isBoarding ? 0.74 : 0.62,
    map: ctx.activeMap,
    metalness: 0,
    roughness: isBoarding ? 0.86 : 0.74,
    roughnessMap: ctx.shared.paperMicro?.roughnessMap ?? null,
    sheen: ctx.isFurnace ? 0 : 0.2,
    sheenColor: new THREE.Color(0xea_e6_de),
    sheenRoughness: 0.82,
    specularIntensity: isBoarding ? 0.24 : 0.32,
  });
  bindMaterialEnv(mat, ctx.envTex, 0.46, ctx.mode);
  applyPhysicalLookdevPatch(mat, {
    specularAA: true,
    textLodBias: ctx.textLodBias,
  });
  return mat;
}

function createBackMaterial(
  pass: WalletPassItem,
  backTex: THREE.CanvasTexture | null,
  shared: SharedWalletAssets,
  envTex: THREE.Texture,
  maxAniso: number,
  mode: LookdevMode
): THREE.MeshPhysicalMaterial {
  if (mode === "baseline") {
    return createBaselineBackMaterial(pass, backTex, shared);
  }

  const isFurnace = mode === "furnace";
  const idleBackColor =
    pass.material === "metal"
      ? new THREE.Color("#d4cdc2")
      : new THREE.Color("#f4f3ef");
  const ctx: PhysicalBackContext = {
    activeMap: isFurnace ? null : (backTex ?? shared.whitePlaceholder),
    envTex,
    initialColor:
      backTex || isFurnace ? new THREE.Color(0xff_ff_ff) : idleBackColor,
    isFurnace,
    mode,
    shared,
    textLodBias: !isFurnace && maxAniso < 8 ? -0.45 : 0,
  };

  if (pass.material === "metal") {
    return createMetalBackMaterial(ctx);
  }
  if (pass.material === "pvc") {
    return createPvcBackMaterial(ctx);
  }
  return createPaperBackMaterial(ctx, pass.material === "boarding");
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

function applyFrontTextureAsync(
  pass: WalletPassItem,
  material: THREE.MeshPhysicalMaterial,
  maxAnisotropy: number,
  mode: LookdevMode,
  onReady: () => void,
  disposedRef: { current: boolean }
): void {
  loadCachedImage(pass.textureSrc)
    .then(decodeImageSafe)
    .then((img) => {
      if (disposedRef.current) {
        return;
      }
      const hadMap = Boolean(material.map);
      let needsRecompile = !hadMap;
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAnisotropy;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.needsUpdate = true;
      material.map = tex;
      material.userData.ownedMap = tex;
      material.color.set(0xff_ff_ff);

      if (pass.material === "metal" && mode === "v2") {
        const eng = buildTitaniumEngravingMaps(img, maxAnisotropy);
        if (eng) {
          if (
            !(
              material.anisotropyMap &&
              material.roughnessMap &&
              material.bumpMap
            )
          ) {
            needsRecompile = true;
          }
          material.roughness = 1;
          material.roughnessMap = eng.roughnessMap;
          material.anisotropyMap = eng.anisotropyMap;
          material.bumpMap = eng.bumpMap;
          material.bumpScale = 0.0055;
          material.userData.ownedMaps = [
            eng.roughnessMap,
            eng.anisotropyMap,
            eng.bumpMap,
          ];
        }
      }

      if (needsRecompile) {
        material.needsUpdate = true;
      }
      onReady();
    })
    .catch(() => {
      // Keep solid edgeColor fallback if texture fails to load.
    });
}

function computeColorChroma(color: THREE.Color): number {
  const hsl = { h: 0, l: 0, s: 0 };
  color.getHSL(hsl);
  return hsl.s;
}

export function buildWalletCardRig(
  pass: WalletPassItem,
  shared: SharedWalletAssets,
  envTex: THREE.Texture,
  maxAnisotropy: number,
  mode: LookdevMode,
  onTextureReady: () => void,
  disposedRef: { current: boolean },
  eagerBack = false
): WalletCardRig {
  const width = getCardWorldWidth(pass.material, mode);
  const height = width / pass.aspect;
  const bodyDepth = getBodyDepth(pass.material, mode);

  const group = new THREE.Group();
  const geo = createWalletCardGeometry(
    pass.shape,
    pass.material,
    width,
    height,
    bodyDepth,
    mode
  );
  const frontMat = createFrontMaterial(
    pass,
    shared,
    envTex,
    maxAnisotropy,
    mode
  );
  const edgeMat = createEdgeMaterial(pass, envTex, mode);
  const backTex =
    eagerBack && mode !== "furnace"
      ? buildPassBackTexture(pass, maxAnisotropy, mode)
      : null;
  const backMat = createBackMaterial(
    pass,
    backTex,
    shared,
    envTex,
    maxAnisotropy,
    mode
  );
  if (backTex) {
    backMat.userData.ownedMap = backTex;
  }

  if (mode !== "furnace") {
    applyFrontTextureAsync(
      pass,
      frontMat,
      maxAnisotropy,
      mode,
      onTextureReady,
      disposedRef
    );
  }

  const cardMesh = new THREE.Mesh(geo, [frontMat, edgeMat, backMat]);
  group.add(cardMesh);

  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  const shadowMat =
    mode === "baseline"
      ? new THREE.MeshBasicMaterial({
          depthWrite: false,
          map: shared.shadowTex,
          opacity: 0.34,
          transparent: true,
        })
      : createAnalyticShadowMaterial(width * 0.5, height * 0.5, width * 0.029);
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  if (mode === "furnace") {
    shadowMesh.visible = false;
  }

  const bounceColor = new THREE.Color(pass.accentColor);
  const bounceChroma = computeColorChroma(bounceColor);

  return {
    backMat,
    backTexLoaded: Boolean(backTex),
    bounceChroma,
    bounceColor,
    depth: bodyDepth + 0.012,
    edgeMat,
    frontMat,
    group,
    height,
    mode,
    pass,
    shadowMesh,
    width,
  };
}

export function updateAnalyticWalletShadow(options: {
  dark: boolean;
  isHero: boolean;
  pose: {
    rotX: number;
    rotY: number;
    rotZ: number;
    scale: number;
    x: number;
    y: number;
    z: number;
  };
  rig: WalletCardRig;
  scratchEuler: THREE.Euler;
  scratchNormal: THREE.Vector3;
  scratchUp: THREE.Vector3;
}): void {
  const { dark, isHero, pose, rig, scratchEuler, scratchNormal, scratchUp } =
    options;
  const mat = rig.shadowMesh.material;
  if (!(mat instanceof THREE.ShaderMaterial)) {
    return;
  }
  const u = mat.uniforms as AnalyticShadowUniforms;
  let baseOpacity = dark ? 0.38 : 0.19;
  if (isHero) {
    baseOpacity = dark ? 0.48 : 0.25;
  }
  u.uColor.value.set(dark ? 0x04_05_07 : 0x16_17_1b);
  u.uBounceColor.value.copy(rig.bounceColor);

  if (isHero) {
    const cosY = Math.abs(Math.cos(pose.rotY));
    const sinY = Math.abs(Math.sin(pose.rotY));
    const cosX = Math.abs(Math.cos(pose.rotX));
    const sinX = Math.abs(Math.sin(pose.rotX));
    const hw = rig.width * pose.scale * (0.14 + 0.86 * cosY) * 0.5;
    const hh = rig.height * pose.scale * (0.18 + 0.82 * cosX) * 0.5;
    const sigmaCore = 0.028 * (1 + 0.85 * sinY);
    const sigmaAmb = 0.11 * (1 + 0.48 * sinY);
    const sigmaSkirt = sigmaAmb * 1.95;
    const pad = sigmaSkirt * 4.4;
    const planeW = hw * 2 + pad;
    const planeH = hh * 2 + pad;

    u.uOpacity.value = baseOpacity * (1 - 0.3 * sinY);
    u.uHalfSize.value.set(hw, hh);
    u.uPlaneSize.value.set(planeW, planeH);
    u.uRadius.value = rig.width * pose.scale * 0.029 * (0.35 + 0.65 * cosY);
    u.uSigmaCore.value = sigmaCore;
    u.uSigmaAmb.value = sigmaAmb;
    u.uSigmaSkirt.value = sigmaSkirt;
    u.uKeyOffset.value.set(0.045 + 0.03 * sinY, -0.055 - 0.03 * sinY);
    u.uBounceStrength.value = !dark && rig.bounceChroma > 0.25 ? 0.03 : 0;

    const backOffset =
      rig.width * pose.scale * 0.54 * sinY +
      rig.height * pose.scale * 0.54 * sinX +
      0.24;
    rig.shadowMesh.position.set(
      pose.x + 0.06,
      pose.y - 0.13,
      pose.z - backOffset
    );
    rig.shadowMesh.rotation.set(0, 0, pose.rotZ * 0.35);
    rig.shadowMesh.scale.set(planeW, planeH, 1);
    return;
  }

  const hw = rig.width * pose.scale * 0.5;
  const hh = rig.height * pose.scale * 0.5;
  const sigmaCore = 0.018;
  const sigmaAmb = 0.068;
  const sigmaSkirt = sigmaAmb * 1.85;
  const pad = sigmaSkirt * 4.2;
  const planeW = hw * 2 + pad;
  const planeH = hh * 2 + pad;

  u.uOpacity.value = baseOpacity;
  u.uHalfSize.value.set(hw, hh);
  u.uPlaneSize.value.set(planeW, planeH);
  u.uRadius.value = rig.width * pose.scale * 0.029;
  u.uSigmaCore.value = sigmaCore;
  u.uSigmaAmb.value = sigmaAmb;
  u.uSigmaSkirt.value = sigmaSkirt;
  u.uKeyOffset.value.set(0.018, -0.022);
  u.uBounceStrength.value = 0;

  scratchEuler.set(pose.rotX, pose.rotY, pose.rotZ);
  scratchNormal.set(0, 0, 1).applyEuler(scratchEuler);
  scratchUp.set(0, 1, 0).applyEuler(scratchEuler);
  const gapOffset = 0.022;
  const dropOffset = 0.016;
  rig.shadowMesh.position.set(
    pose.x - scratchNormal.x * gapOffset - scratchUp.x * dropOffset,
    pose.y - scratchNormal.y * gapOffset - scratchUp.y * dropOffset,
    pose.z - scratchNormal.z * gapOffset - scratchUp.z * dropOffset
  );
  rig.shadowMesh.rotation.set(pose.rotX, pose.rotY, pose.rotZ);
  rig.shadowMesh.scale.set(planeW, planeH, 1);
}

function disposeOwnedMaterialTextures(mat: THREE.Material): void {
  if (!(mat instanceof THREE.MeshPhysicalMaterial)) {
    return;
  }
  const { ownedMap, ownedMaps } = mat.userData as {
    ownedMap?: unknown;
    ownedMaps?: unknown;
  };
  if (ownedMap instanceof THREE.Texture) {
    ownedMap.dispose();
  }
  if (Array.isArray(ownedMaps)) {
    for (const tex of ownedMaps) {
      if (tex instanceof THREE.Texture) {
        tex.dispose();
      }
    }
  }
}

function disposeObjectTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) {
      return;
    }
    geometries.add(node.geometry);
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    for (const m of mats) {
      materials.add(m);
    }
  });
  for (const g of geometries) {
    g.dispose();
  }
  for (const m of materials) {
    disposeOwnedMaterialTextures(m);
    m.dispose();
  }
}

export function disposeWalletCardRig(rig: WalletCardRig): void {
  disposeObjectTree(rig.group);
  disposeObjectTree(rig.shadowMesh);
}
