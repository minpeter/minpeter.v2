import * as THREE from "three";

export type LookdevMode = "v2" | "baseline" | "furnace";

const SWIFTSHADER_RE =
  /swiftshader|llvmpipe|softpipe|software rasterizer|basic render driver/iu;

export function createWhitePlaceholderTexture(): THREE.DataTexture {
  const tex = new THREE.DataTexture(
    new Uint8Array([255, 255, 255, 255]),
    1,
    1,
    THREE.RGBAFormat
  );
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function readLookdevMode(): LookdevMode {
  if (typeof window === "undefined") {
    return "v2";
  }
  const param = new URLSearchParams(window.location.search).get("lookdev");
  if (param === "baseline" || param === "furnace" || param === "v2") {
    return param;
  }
  return "v2";
}

function isSwiftShaderRenderer(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (!dbg) {
      return false;
    }
    const raw = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
    return typeof raw === "string" && SWIFTSHADER_RE.test(raw);
  } catch {
    return false;
  }
}

export function computeEffectiveAnisotropy(
  renderer: THREE.WebGLRenderer
): number {
  const cap = renderer.capabilities.getMaxAnisotropy();
  if (isSwiftShaderRenderer(renderer)) {
    return Math.max(1, Math.min(4, cap || 1));
  }
  return Math.max(1, Math.min(16, cap || 1));
}

export function computeBudgetDpr(
  width: number,
  height: number,
  mode: LookdevMode
): number {
  const rawDpr =
    typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  if (mode === "baseline") {
    return Math.min(rawDpr, 2.5);
  }
  const isCoarse =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches;
  const maxDpr = isCoarse ? 1.5 : 2;
  const area = Math.max(1, width * height);
  const budgetDpr = Math.sqrt(2_800_000 / area);
  return Math.min(rawDpr, maxDpr, Math.max(1, budgetDpr));
}

// ── Exact Closed-Form Damped Harmonic Oscillator (Juckett / Apple WWDC18) ────

export interface SpringState {
  pos: number;
  vel: number;
}

export function createSpringState(initialPos: number): SpringState {
  return { pos: initialPos, vel: 0 };
}

export function snapSpring(state: SpringState, target: number): void {
  state.pos = target;
  state.vel = 0;
}

/**
 * Analytically integrates a damped harmonic oscillator over arbitrary `dt`.
 * Unconditionally stable at any frame rate (60Hz / 120Hz / throttled CI).
 */
export function stepSpringDHO(
  state: SpringState,
  target: number,
  responseSec: number,
  dampingRatio: number,
  mass: number,
  dt: number
): number {
  const safeResp = Math.max(0.05, responseSec);
  const safeMass = Math.max(0.15, mass);
  const omega = (2 * Math.PI) / (safeResp * Math.sqrt(safeMass));
  const zeta = Math.max(0.08, dampingRatio);
  const x0 = state.pos - target;
  const v0 = state.vel;
  const decay = Math.exp(-zeta * omega * dt);

  let x1: number;
  let v1: number;

  if (zeta < 1 - 1e-4) {
    const omegaD = omega * Math.sqrt(1 - zeta * zeta);
    const cosD = Math.cos(omegaD * dt);
    const sinD = Math.sin(omegaD * dt) / omegaD;
    x1 = decay * (x0 * (cosD + zeta * omega * sinD) + v0 * sinD);
    v1 =
      decay * (v0 * (cosD - zeta * omega * sinD) - x0 * omega * omega * sinD);
  } else if (zeta > 1 + 1e-4) {
    const r = omega * Math.sqrt(zeta * zeta - 1);
    const r1 = -zeta * omega + r;
    const r2 = -zeta * omega - r;
    const c2 = (v0 - r1 * x0) / (r2 - r1);
    const c1 = x0 - c2;
    const e1 = Math.exp(r1 * dt);
    const e2 = Math.exp(r2 * dt);
    x1 = c1 * e1 + c2 * e2;
    v1 = c1 * r1 * e1 + c2 * r2 * e2;
  } else {
    x1 = decay * (x0 * (1 + omega * dt) + v0 * dt);
    v1 = decay * (v0 * (1 - omega * dt) - x0 * omega * omega * dt);
  }

  state.pos = target + x1;
  state.vel = v1;
  return Math.max(Math.abs(x1), Math.abs(v1) * 0.045);
}

// ── Seeded Deterministic PRNG & Canvas Helper ────────────────────────────────

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function makeSeededRand(seedInit: number): () => number {
  const mod = 4_294_967_296;
  let state = Math.abs(Math.floor(seedInit)) % mod;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % mod;
    return state / mod;
  };
}

// ── Dark-Chamber HDR Negative-Fill Studio PMREM (Leak-Free RT Handle) ────────

export interface StudioEnvHandle {
  dispose: () => void;
  envRT: THREE.WebGLRenderTarget;
  texture: THREE.Texture;
}

function createFeatheredSoftboxTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const d = img.data;
    for (let y = 0; y < size; y += 1) {
      const v = (y + 0.5) / size;
      const dv = Math.abs(2 * v - 1);
      for (let x = 0; x < size; x += 1) {
        const u = (x + 0.5) / size;
        const du = Math.abs(2 * u - 1);
        const edge = Math.max(du, dv);
        const t = Math.max(0, Math.min(1, (1 - edge) / 0.55));
        const smooth = t * t * (3 - 2 * t);
        const val = Math.round(smooth ** 1.35 * 255);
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
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

interface StudioPanelSpec {
  feathered: boolean;
  pos: [number, number, number];
  rgb: [number, number, number];
  rot: [number, number, number];
  scale: [number, number, number];
}

function getBaselinePanels(variant: "shelf" | "wallet"): {
  bg: number;
  panels: StudioPanelSpec[];
  sigma: number;
} {
  if (variant === "wallet") {
    return {
      bg: 0x7e_80_86,
      panels: [
        {
          feathered: false,
          pos: [0, 7.5, 2.5],
          rgb: [1, 1, 1],
          rot: [Math.PI * 0.46, 0, 0],
          scale: [14, 9, 1],
        },
        {
          feathered: false,
          pos: [-6.5, 3.8, 5.2],
          rgb: [1, 0.98, 0.95],
          rot: [0.18, Math.PI * 0.34, -0.25],
          scale: [3.2, 10, 1],
        },
        {
          feathered: false,
          pos: [7.2, 2.2, -1.6],
          rgb: [0.85, 0.89, 0.97],
          rot: [0, -Math.PI * 0.58, 0],
          scale: [5.5, 8.5, 1],
        },
        {
          feathered: false,
          pos: [0, -5.2, 3.2],
          rgb: [0.38, 0.36, 0.34],
          rot: [-Math.PI / 2, 0, 0],
          scale: [14, 14, 1],
        },
      ],
      sigma: 0.035,
    };
  }
  return {
    bg: 0x20_22_26,
    panels: [
      {
        feathered: false,
        pos: [0, 7, 1],
        rgb: [1, 1, 1],
        rot: [Math.PI / 2, 0, 0],
        scale: [12, 8, 1],
      },
      {
        feathered: false,
        pos: [-7, 2.5, 5],
        rgb: [1, 0.97, 0.92],
        rot: [0, Math.PI / 3, 0],
        scale: [6, 8, 1],
      },
      {
        feathered: false,
        pos: [7, 2, -2],
        rgb: [0.86, 0.9, 0.96],
        rot: [0, -Math.PI * 0.6, 0],
        scale: [5, 7, 1],
      },
      {
        feathered: false,
        pos: [0, -5, 2],
        rgb: [0.32, 0.3, 0.27],
        rot: [-Math.PI / 2, 0, 0],
        scale: [14, 14, 1],
      },
    ],
    sigma: 0.04,
  };
}

function getUpgradedStudioPanels(
  variant: "shelf" | "wallet"
): StudioPanelSpec[] {
  const isWallet = variant === "wallet";
  return [
    // Overhead broad warm-neutral gallery skylight
    {
      feathered: true,
      pos: [-0.8, 6.8, 3.0],
      rgb: isWallet ? [5.0, 4.9, 4.75] : [4.4, 4.3, 4.15],
      rot: [Math.PI * 0.44, 0, 0],
      scale: [8.4, 4.8, 1],
    },
    // Narrow diagonal metallic / clearcoat sweep strip (crisp specular ribbon)
    {
      feathered: true,
      pos: [-5.2, 3.3, 5.2],
      rgb: isWallet ? [6.4, 6.15, 5.75] : [6.2, 6.0, 5.6],
      rot: [0.16, Math.PI * 0.34, -0.22],
      scale: [1.9, 8.8, 1],
    },
    // Vertical spine & left-edge catchlight strip
    {
      feathered: true,
      pos: [-2.4, 2.1, 6.0],
      rgb: isWallet ? [3.6, 3.55, 3.45] : [5.2, 5.05, 4.85],
      rot: [0.06, Math.PI * 0.16, 0],
      scale: [1.1, 7.6, 1],
    },
    // Cool opposing rear-right rim strip (separates black spines/passes in dark mode)
    {
      feathered: true,
      pos: [5.6, 2.9, -3.8],
      rgb: isWallet ? [4.4, 5.0, 6.0] : [4.2, 4.7, 5.8],
      rot: [0, -Math.PI * 0.62, 0],
      scale: [2.4, 7.4, 1],
    },
    // Subtle rear-left cool rim card for balanced chamfer highlights
    {
      feathered: true,
      pos: [-5.8, 2.6, -4.2],
      rgb: [2.6, 2.95, 3.6],
      rot: [0, Math.PI * 0.64, 0],
      scale: [2.2, 6.8, 1],
    },
    // Feathered front-right eye-level warm gallery scrim — spans y=0 reflection lobe of open Dune gold foil & stacked YVY titanium
    {
      feathered: true,
      pos: [2.7, 0.7, 5.8],
      rgb: isWallet ? [2.9, 2.82, 2.7] : [5.6, 5.15, 4.3],
      rot: [0.06, -Math.PI * 0.16, 0.08],
      scale: [4.8, 7.8, 1],
    },
    ...(isWallet
      ? [
          // Wallet-only feathered right-front side bounce — illuminates left-angled metallic cards (+30deg rotY -> R ~= (+0.90, 0, +0.44))
          {
            feathered: true,
            pos: [6.4, 1.4, 2.8] as [number, number, number],
            rgb: [3.2, 3.12, 3.02] as [number, number, number],
            rot: [0, -Math.PI * 0.36, 0] as [number, number, number],
            scale: [4.2, 7.2, 1] as [number, number, number],
          },
        ]
      : []),
    // Soft warm-neutral studio floor bounce (prevents black-crushed undersides)
    {
      feathered: true,
      pos: [0, -4.8, 1.4],
      rgb: [0.34, 0.32, 0.3],
      rot: [-Math.PI / 2, 0, 0],
      scale: [12, 12, 1],
    },
    // Pure-black negative-fill flag (left) — creates dark bevel definition on white cards
    {
      feathered: false,
      pos: [-4.8, 0.1, 0.6],
      rgb: [0, 0, 0],
      rot: [0, Math.PI * 0.48, 0],
      scale: [3.8, 6.2, 1],
    },
    // Pure-black negative-fill flag (grazing right) — bisects metallic tilt sweep without darkening rest poses
    {
      feathered: false,
      pos: [6.0, -0.8, -0.4],
      rgb: [0, 0, 0],
      rot: [0, -Math.PI * 0.48, 0],
      scale: [3.4, 6.0, 1],
    },
  ];
}

export function createStudioEnvHandle(
  renderer: THREE.WebGLRenderer,
  variant: "shelf" | "wallet",
  mode: LookdevMode
): StudioEnvHandle {
  const envScene = new THREE.Scene();
  const planeGeo = new THREE.PlaneGeometry(1, 1);
  const mats: THREE.MeshBasicMaterial[] = [];
  let featherTex: THREE.CanvasTexture | null = null;
  let sigma = 0.008;

  if (mode === "furnace") {
    envScene.background = new THREE.Color().setRGB(
      0.5,
      0.5,
      0.5,
      THREE.LinearSRGBColorSpace
    );
    sigma = 0;
  } else if (mode === "baseline") {
    const { bg, panels, sigma: baseSigma } = getBaselinePanels(variant);
    envScene.background = new THREE.Color(bg);
    sigma = baseSigma;
    for (const p of panels) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(p.rgb[0], p.rgb[1], p.rgb[2]),
        side: THREE.DoubleSide,
      });
      mats.push(mat);
      const mesh = new THREE.Mesh(planeGeo, mat);
      mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
      mesh.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
      mesh.scale.set(p.scale[0], p.scale[1], p.scale[2]);
      envScene.add(mesh);
    }
  } else {
    // Dark-chamber neutral studio background with HDR linear softboxes + black flags
    envScene.background = new THREE.Color(
      variant === "wallet" ? 0x0b_0d_11 : 0x09_0b_0e
    );
    featherTex = createFeatheredSoftboxTexture();
    const panels = getUpgradedStudioPanels(variant);
    for (const p of panels) {
      const col = new THREE.Color().setRGB(
        p.rgb[0],
        p.rgb[1],
        p.rgb[2],
        THREE.LinearSRGBColorSpace
      );
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        map: p.feathered ? featherTex : null,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      mats.push(mat);
      const mesh = new THREE.Mesh(planeGeo, mat);
      mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
      mesh.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
      mesh.scale.set(p.scale[0], p.scale[1], p.scale[2]);
      envScene.add(mesh);
    }
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(envScene, sigma);
  pmrem.dispose();
  planeGeo.dispose();
  for (const m of mats) {
    m.dispose();
  }
  featherTex?.dispose();

  return {
    dispose() {
      envRT.dispose();
    },
    envRT,
    texture: envRT.texture,
  };
}

// ── Explicit Material EnvMap Binding (Fixes r187 envMapIntensity Wipeout) ────

export function bindMaterialEnv(
  mat: THREE.MeshStandardMaterial,
  envTex: THREE.Texture,
  baseEnvIntensity: number,
  mode: LookdevMode
): void {
  mat.userData.baseEnvIntensity = baseEnvIntensity;
  if (mode === "baseline") {
    mat.envMapIntensity = baseEnvIntensity;
    return;
  }
  mat.envMap = envTex;
  mat.envMapIntensity = mode === "furnace" ? 1 : baseEnvIntensity;
  mat.dithering = true;
}

export function collectSceneEnvMaterials(
  scene: THREE.Scene
): THREE.MeshStandardMaterial[] {
  const seen = new Set<THREE.MeshStandardMaterial>();
  scene.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) {
      return;
    }
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    for (const m of mats) {
      if (m instanceof THREE.MeshStandardMaterial) {
        seen.add(m);
      }
    }
  });
  return Array.from(seen);
}

export function syncMaterialsEnv(
  materials: readonly THREE.MeshStandardMaterial[],
  scene: THREE.Scene,
  envTex: THREE.Texture,
  themeScale: number,
  mode: LookdevMode
): void {
  if (mode === "baseline") {
    scene.environment = envTex;
    scene.environmentIntensity = themeScale;
    return;
  }
  scene.environment = null;
  const effScale = mode === "furnace" ? 1 : themeScale;
  for (const m of materials) {
    m.envMap = envTex;
    const base =
      typeof m.userData.baseEnvIntensity === "number"
        ? m.userData.baseEnvIntensity
        : 0.65;
    m.envMapIntensity = mode === "furnace" ? 1 : base * effScale;
    m.dithering = true;
  }
}

// ── Analytic Evan Wallace / Raph Levien 3-Lobe ERF Rounded-Box Shadow ───────

export interface AnalyticShadowUniforms {
  uBounceColor: THREE.IUniform<THREE.Color>;
  uBounceStrength: THREE.IUniform<number>;
  uColor: THREE.IUniform<THREE.Color>;
  uHalfSize: THREE.IUniform<THREE.Vector2>;
  uKeyOffset: THREE.IUniform<THREE.Vector2>;
  uOpacity: THREE.IUniform<number>;
  uPlaneSize: THREE.IUniform<THREE.Vector2>;
  uRadius: THREE.IUniform<number>;
  uSigmaAmb: THREE.IUniform<number>;
  uSigmaCore: THREE.IUniform<number>;
  uSigmaSkirt: THREE.IUniform<number>;
  [uniform: string]: THREE.IUniform<unknown>;
}

const SHADOW_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SHADOW_FRAG = `
precision highp float;
varying vec2 vUv;

uniform vec2 uHalfSize;
uniform vec2 uPlaneSize;
uniform vec2 uKeyOffset;
uniform float uRadius;
uniform float uSigmaCore;
uniform float uSigmaAmb;
uniform float uSigmaSkirt;
uniform float uOpacity;
uniform vec3 uColor;
uniform vec3 uBounceColor;
uniform float uBounceStrength;

vec4 erfApprox(vec4 x) {
  vec4 s = sign(x);
  vec4 a = abs(x);
  x = 1.0 + (0.278393 + (0.230389 + 0.078108 * a * a) * a) * a;
  x *= x;
  return s - s / (x * x);
}

vec2 erfApprox2(vec2 x) {
  vec2 s = sign(x);
  vec2 a = abs(x);
  x = 1.0 + (0.278393 + (0.230389 + 0.078108 * a * a) * a) * a;
  x *= x;
  return s - s / (x * x);
}

float boxShadow1(vec2 p, vec2 halfSize, float sigma) {
  float invS = 0.70710678 / max(sigma, 0.002);
  vec4 q = vec4(p + halfSize, halfSize - p) * invS;
  vec4 i = 0.5 + 0.5 * erfApprox(q);
  return clamp((i.z - i.x) * (i.w - i.y), 0.0, 1.0);
}

float roundedBoxShadowX(float x, float y, float sigma, float corner, vec2 halfSize) {
  float delta = min(halfSize.y - corner - abs(y), 0.0);
  float curved = halfSize.x - corner + sqrt(max(0.0, corner * corner - delta * delta));
  vec2 integral = 0.5 + 0.5 * erfApprox2((x + vec2(-curved, curved)) * (0.70710678 / max(sigma, 0.002)));
  return integral.y - integral.x;
}

float roundedBoxShadow(vec2 p, vec2 halfSize, float sigma, float corner) {
  if (corner <= 0.002) {
    return boxShadow1(p, halfSize, sigma);
  }
  float c = min(corner, min(halfSize.x, halfSize.y));
  float low = p.y - halfSize.y;
  float high = p.y + halfSize.y;
  float start = clamp(-3.0 * sigma, low, high);
  float end = clamp(3.0 * sigma, low, high);
  float stepLen = (end - start) * 0.25;
  float y = start + stepLen * 0.5;
  float accum = 0.0;
  float invSigma = 1.0 / max(sigma, 0.002);
  for (int i = 0; i < 4; i++) {
    float g = exp(-0.5 * (y * invSigma) * (y * invSigma)) * (0.39894228 * invSigma);
    accum += roundedBoxShadowX(p.x, p.y - y, sigma, c, halfSize) * g * stepLen;
    y += stepLen;
  }
  return clamp(accum, 0.0, 1.0);
}

vec3 linearToSrgbOut(vec3 c) {
  vec3 cl = max(c, vec3(0.0));
  vec3 hi = 1.055 * pow(cl, vec3(1.0 / 2.4)) - 0.055;
  vec3 lo = cl * 12.92;
  return mix(lo, hi, step(vec3(0.0031308), cl));
}

float ignDither(vec2 fragCoord) {
  vec3 magic = vec3(0.06711056, 0.00583715, 52.9829189);
  return fract(magic.z * fract(dot(fragCoord, magic.xy))) - 0.5;
}

void main() {
  vec2 p = (vUv - 0.5) * uPlaneSize;
  float core = roundedBoxShadow(p, uHalfSize, uSigmaCore, uRadius);
  float amb = roundedBoxShadow(p - uKeyOffset, uHalfSize, uSigmaAmb, uRadius);
  float skirt = roundedBoxShadow(
    p - uKeyOffset * 1.45,
    uHalfSize,
    max(uSigmaSkirt, uSigmaAmb * 1.85),
    uRadius
  );
  float density = core * 0.50 + amb * 0.34 + skirt * 0.16;
  float rawAlpha = clamp(density * uOpacity, 0.0, 0.88);
  if (rawAlpha < 0.002) {
    discard;
  }
  float bounceMask = smoothstep(0.08, 0.62, amb) * (1.0 - smoothstep(0.08, 0.45, core));
  vec3 linearTint = mix(
    uColor,
    mix(uColor, uBounceColor, 0.48),
    bounceMask * clamp(uBounceStrength * 7.5, 0.0, 0.28)
  );
  vec3 outRgb = linearToSrgbOut(linearTint);
  float dither = ignDither(gl_FragCoord.xy) * (0.75 / 255.0) * smoothstep(0.0, 0.08, rawAlpha);
  float alpha = clamp(rawAlpha + dither, 0.0, 1.0);
  gl_FragColor = vec4(outRgb, alpha);
}
`;

export function createAnalyticShadowMaterial(
  halfW: number,
  halfH: number,
  radius: number
): THREE.ShaderMaterial {
  const uniforms: AnalyticShadowUniforms = {
    uBounceColor: { value: new THREE.Color(0x10_11_14) },
    uBounceStrength: { value: 0 },
    uColor: { value: new THREE.Color(0x0c_0b_0a) },
    uHalfSize: { value: new THREE.Vector2(halfW, halfH) },
    uKeyOffset: { value: new THREE.Vector2(0, 0) },
    uOpacity: { value: 0.36 },
    uPlaneSize: { value: new THREE.Vector2(halfW * 2.6, halfH * 2.6) },
    uRadius: { value: radius },
    uSigmaAmb: { value: 0.14 },
    uSigmaCore: { value: 0.032 },
    uSigmaSkirt: { value: 0.28 },
  };
  return new THREE.ShaderMaterial({
    depthWrite: false,
    fragmentShader: SHADOW_FRAG,
    side: THREE.DoubleSide,
    toneMapped: false,
    transparent: true,
    uniforms,
    vertexShader: SHADOW_VERT,
  });
}

// ── Guarded Three.js r187 Physical Lookdev Shader Patch ──────────────────────

export interface SlotAOUniforms {
  uLkSlotColorL: THREE.IUniform<THREE.Color>;
  uLkSlotColorR: THREE.IUniform<THREE.Color>;
  uLkSlotQuadL: THREE.IUniform<THREE.Vector3[]>;
  uLkSlotQuadR: THREE.IUniform<THREE.Vector3[]>;
  uLkSlotStrength: THREE.IUniform<number>;
}

export function createSlotAOUniforms(): SlotAOUniforms {
  return {
    uLkSlotColorL: { value: new THREE.Color(0x80_80_80) },
    uLkSlotColorR: { value: new THREE.Color(0x80_80_80) },
    uLkSlotQuadL: {
      value: [
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3(),
      ],
    },
    uLkSlotQuadR: {
      value: [
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3(),
      ],
    },
    uLkSlotStrength: { value: 0 },
  };
}

interface RimProfileOptions {
  coreColor: THREE.Color;
  filmColor: THREE.Color;
  pipeStrength: number;
}

export interface PhysicalLookdevOptions {
  backlitPaper?: {
    color: [number, number, number];
    strength: number;
  };
  f82Tint?: [number, number, number];
  rimProfile?: RimProfileOptions;
  slotAO?: SlotAOUniforms;
  specularAA?: boolean;
  textLodBias?: number;
}

const SLOT_AO_GLSL_HELPERS = `
varying vec3 vLkWorldPos;
varying vec3 vLkWorldNormal;
uniform vec3 uLkSlotQuadL[4];
uniform vec3 uLkSlotQuadR[4];
uniform vec3 uLkSlotColorL;
uniform vec3 uLkSlotColorR;
uniform float uLkSlotStrength;

float lkQuadEdgeFormFactor(vec3 n, vec3 a, vec3 b) {
  vec3 c = cross(a, b);
  float len = length(c);
  if (len < 1e-5) {
    return 0.0;
  }
  return dot(n, c / len) * acos(clamp(dot(a, b), -1.0, 1.0));
}

float lkFquadOcclusion(vec3 pos, vec3 nor, vec3 v0, vec3 v1, vec3 v2, vec3 v3) {
  vec3 d0 = normalize(v0 - pos);
  vec3 d1 = normalize(v1 - pos);
  vec3 d2 = normalize(v2 - pos);
  vec3 d3 = normalize(v3 - pos);
  float ff =
    lkQuadEdgeFormFactor(nor, d0, d1) +
    lkQuadEdgeFormFactor(nor, d1, d2) +
    lkQuadEdgeFormFactor(nor, d2, d3) +
    lkQuadEdgeFormFactor(nor, d3, d0);
  return clamp(abs(ff) * 0.15915494, 0.0, 0.92);
}
`;

function patchVertexForSlotAO(
  shader: THREE.WebGLProgramParametersWithUniforms
): void {
  shader.vertexShader = `varying vec3 vLkWorldPos;\nvarying vec3 vLkWorldNormal;\n${shader.vertexShader}`;
  shader.vertexShader = shader.vertexShader.replace(
    "#include <project_vertex>",
    `#include <project_vertex>
    vec4 lkWp = modelMatrix * vec4( transformed, 1.0 );
    vLkWorldPos = lkWp.xyz;
    vLkWorldNormal = normalize( mat3( modelMatrix ) * objectNormal );`
  );
}

function patchFragmentDfgAndLighting(
  shader: THREE.WebGLProgramParametersWithUniforms,
  options: PhysicalLookdevOptions
): void {
  // 1. SwiftShader #35530 guard: texture2D(dfgLUT, ...) -> textureLod(..., 0.0)
  const beginChunk = THREE.ShaderChunk.lights_fragment_begin.replace(
    "texture2D( dfgLUT, vec2( material.roughness, dotNVms ) )",
    "textureLod( dfgLUT, vec2( material.roughness, dotNVms ), 0.0 )"
  );
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <lights_fragment_begin>",
    beginChunk
  );

  let parsChunk = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
    "texture2D( dfgLUT, vec2( roughness, dotNV ) )",
    "textureLod( dfgLUT, vec2( roughness, dotNV ), 0.0 )"
  );

  // 2. Hoffman / Lazanyi-Schlick Conductor F82-Tint grazing Fresnel (direct BRDF + indirect PMREM IBL)
  if (options.f82Tint) {
    shader.uniforms.uLkF82Tint = {
      value: new THREE.Vector3(
        options.f82Tint[0],
        options.f82Tint[1],
        options.f82Tint[2]
      ),
    };
    parsChunk = `uniform vec3 uLkF82Tint;\n${parsChunk}`;
    parsChunk = parsChunk.replace(
      "vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {\n\tvec3 f0 = material.specularColorBlended;\n\tfloat f90 = material.specularF90;\n\tfloat roughness = max( material.roughness, 0.045 );\n\tfloat alpha = pow2( roughness );\n\tvec3 halfDir = normalize( lightDir + viewDir );\n\tfloat dotNL = saturate( dot( normal, lightDir ) );\n\tfloat dotNV = saturate( dot( normal, viewDir ) );\n\tfloat dotNH = saturate( dot( normal, halfDir ) );\n\tfloat dotVH = saturate( dot( viewDir, halfDir ) );\n\tvec3 F = F_Schlick( f0, f90, dotVH );",
      `vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
\tvec3 f0 = material.specularColorBlended;
\tfloat f90 = material.specularF90;
\tfloat roughness = max( material.roughness, 0.045 );
\tfloat alpha = pow2( roughness );
\tvec3 halfDir = normalize( lightDir + viewDir );
\tfloat dotNL = saturate( dot( normal, lightDir ) );
\tfloat dotNV = saturate( dot( normal, viewDir ) );
\tfloat dotNH = saturate( dot( normal, halfDir ) );
\tfloat dotVH = saturate( dot( viewDir, halfDir ) );
\tvec3 F = F_Schlick( f0, f90, dotVH );
\tif ( material.metalness > 0.01 ) {
\t\tfloat lkOm = 1.0 - dotVH;
\t\tfloat lkOm2 = lkOm * lkOm;
\t\tfloat lkW = ( dotVH * lkOm2 * lkOm2 * lkOm2 ) / 0.05665278;
\t\tvec3 lkS82 = f0 + ( vec3( f90 ) - f0 ) * 0.46266437;
\t\tvec3 lkF82 = max( vec3( 0.0 ), F - lkW * ( lkS82 - uLkF82Tint ) );
\t\tF = mix( F, lkF82, material.metalness );
\t}`
    );
    parsChunk = parsChunk.replace(
      "vec3 indirectSpecular = radiance * singleScattering;",
      `vec3 lkIblF82 = vec3( 1.0 );
\tif ( material.metalness > 0.01 ) {
\t\tfloat lkDotNV = saturate( dot( geometryNormal, geometryViewDir ) );
\t\tfloat lkOmI = 1.0 - lkDotNV;
\t\tfloat lkOmI2 = lkOmI * lkOmI;
\t\tfloat lkWI = ( lkDotNV * lkOmI2 * lkOmI2 * lkOmI2 ) / 0.05665278;
\t\tvec3 lkF0M = material.diffuseColor;
\t\tvec3 lkS82I = lkF0M + ( vec3( 1.0 ) - lkF0M ) * 0.46266437;
\t\tvec3 lkDip = max( vec3( 0.25 ), vec3( 1.0 ) - lkWI * max( vec3( 0.0 ), lkS82I - uLkF82Tint ) );
\t\tlkIblF82 = mix( vec3( 1.0 ), lkDip, material.metalness );
\t}
\tvec3 indirectSpecular = radiance * singleScattering * lkIblF82;`
    );
  }

  // 3. McAuley warm backlit thermal paper wrap lobe
  if (options.backlitPaper) {
    shader.uniforms.uLkBacklitColor = {
      value: new THREE.Vector3(
        options.backlitPaper.color[0],
        options.backlitPaper.color[1],
        options.backlitPaper.color[2]
      ),
    };
    shader.uniforms.uLkBacklitStrength = {
      value: options.backlitPaper.strength,
    };
    parsChunk = `uniform vec3 uLkBacklitColor;\nuniform float uLkBacklitStrength;\n${parsChunk}`;
    parsChunk = parsChunk.replace(
      "reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );",
      `reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
\t{
\t\tfloat lkRawNL = dot( geometryNormal, directLight.direction );
\t\tfloat lkBack = clamp( ( -lkRawNL + 0.16 ) / 1.16, 0.0, 1.0 );
\t\tfloat lkScatter = pow( saturate( dot( geometryViewDir, -( directLight.direction + geometryNormal * 0.25 ) ) ), 3.0 );
\t\treflectedLight.directDiffuse += directLight.color * material.diffuseColor * uLkBacklitColor * ( lkBack * 0.24 + lkScatter * 0.44 ) * uLkBacklitStrength * RECIPROCAL_PI;
\t}`
    );
  }

  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <lights_physical_pars_fragment>",
    parsChunk
  );
}

export function applyPhysicalLookdevPatch(
  material: THREE.MeshPhysicalMaterial,
  options: PhysicalLookdevOptions
): void {
  const keyParts = [
    "lk-r187",
    options.specularAA ? "saa2" : "",
    options.f82Tint ? "f82ibl" : "",
    options.backlitPaper ? "backlit" : "",
    options.rimProfile ? "rim" : "",
    options.slotAO ? "slotao" : "",
    options.textLodBias ? `lod${options.textLodBias.toFixed(2)}` : "",
  ];
  const cacheKey = keyParts.filter(Boolean).join(":");
  material.customProgramCacheKey = () => cacheKey;

  material.onBeforeCompile = (shader) => {
    try {
      patchFragmentDfgAndLighting(shader, options);

      if (options.specularAA) {
        // Measure ONLY bump/normal-map perturbation (`normal - nonPerturbedNormal`) so r187's
        // built-in `geometryRoughness` is NOT double-counted on curved card bevels.
        const physChunk = THREE.ShaderChunk.lights_physical_fragment.replace(
          "PhysicalMaterial material;",
          `{
\tvec3 lkMapDelta = normal - nonPerturbedNormal;
\tvec3 lkDndu = dFdx( lkMapDelta );
\tvec3 lkDndv = dFdy( lkMapDelta );
\tfloat lkVar = 0.25 * ( dot( lkDndu, lkDndu ) + dot( lkDndv, lkDndv ) );
\tfloat lkK2 = min( 2.0 * lkVar, 0.16 );
\tfloat lkR2 = roughnessFactor * roughnessFactor;
\troughnessFactor = sqrt( sqrt( clamp( lkR2 * lkR2 + lkK2, 0.000004, 1.0 ) ) );
}
PhysicalMaterial material;`
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <lights_physical_fragment>",
          physChunk
        );
      }

      if (options.rimProfile) {
        shader.uniforms.uLkRimCoreColor = {
          value: options.rimProfile.coreColor,
        };
        shader.uniforms.uLkRimFilmColor = {
          value: options.rimProfile.filmColor,
        };
        shader.uniforms.uLkRimPipeStrength = {
          value: options.rimProfile.pipeStrength,
        };
        // Custom varying avoids undefined vUv on map-less materials in three@0.187.0
        shader.vertexShader = `varying vec2 vLkRimUv;\n${shader.vertexShader}`;
        shader.vertexShader = shader.vertexShader.replace(
          "#include <uv_vertex>",
          `#include <uv_vertex>
          vLkRimUv = uv;`
        );
        shader.fragmentShader = `varying vec2 vLkRimUv;
uniform vec3 uLkRimCoreColor;
uniform vec3 uLkRimFilmColor;
uniform float uLkRimPipeStrength;\n${shader.fragmentShader}`;
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          {
            float lkRimAA = max( fwidth( vLkRimUv.y ), 0.015 );
            float lkFilmBand = 1.0 - smoothstep( 0.13 - lkRimAA, 0.17 + lkRimAA, min( vLkRimUv.y, 1.0 - vLkRimUv.y ) );
            diffuseColor.rgb = mix( uLkRimCoreColor, uLkRimFilmColor, lkFilmBand );
          }`
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `if ( uLkRimPipeStrength > 0.001 ) {
            float lkRimGrazing = pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 3.4 );
            float lkFilmMask = 1.0 - smoothstep( 0.08, 0.20, min( vLkRimUv.y, 1.0 - vLkRimUv.y ) );
            outgoingLight += uLkRimFilmColor * ( lkRimGrazing * lkFilmMask * uLkRimPipeStrength );
          }
          #include <opaque_fragment>`
        );
      }

      if (options.textLodBias && Math.abs(options.textLodBias) > 0.01) {
        shader.uniforms.uLkLodBias = { value: options.textLodBias };
        shader.fragmentShader = `uniform float uLkLodBias;\n${shader.fragmentShader}`;
        const mapChunk = THREE.ShaderChunk.map_fragment.replace(
          "texture2D( map, vMapUv )",
          "texture2D( map, vMapUv, uLkLodBias )"
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <map_fragment>",
          mapChunk
        );
      }

      if (options.slotAO) {
        shader.uniforms.uLkSlotQuadL = options.slotAO.uLkSlotQuadL;
        shader.uniforms.uLkSlotQuadR = options.slotAO.uLkSlotQuadR;
        shader.uniforms.uLkSlotColorL = options.slotAO.uLkSlotColorL;
        shader.uniforms.uLkSlotColorR = options.slotAO.uLkSlotColorR;
        shader.uniforms.uLkSlotStrength = options.slotAO.uLkSlotStrength;

        patchVertexForSlotAO(shader);
        shader.fragmentShader = `${SLOT_AO_GLSL_HELPERS}\n${shader.fragmentShader}`;
        const aoPatch = `${THREE.ShaderChunk.aomap_fragment}
if ( uLkSlotStrength > 0.001 ) {
\tvec3 lkWn = normalize( vLkWorldNormal );
\tfloat lkOccL = lkFquadOcclusion( vLkWorldPos, lkWn, uLkSlotQuadL[0], uLkSlotQuadL[1], uLkSlotQuadL[2], uLkSlotQuadL[3] );
\tfloat lkOccR = lkFquadOcclusion( vLkWorldPos, lkWn, uLkSlotQuadR[0], uLkSlotQuadR[1], uLkSlotQuadR[2], uLkSlotQuadR[3] );
\tfloat lkOcc = clamp( ( lkOccL + lkOccR ) * uLkSlotStrength, 0.0, 0.82 );
\tfloat lkVis = 1.0 - lkOcc;
\tvec3 lkBounceTint = ( uLkSlotColorL * lkOccL + uLkSlotColorR * lkOccR ) / max( lkOccL + lkOccR, 0.001 );
\tvec3 lkMultiBounce = vec3( lkVis ) / max( vec3( 0.25 ), vec3( 1.0 ) - ( 1.0 - lkVis ) * lkBounceTint * 0.62 );
\treflectedLight.indirectDiffuse *= lkMultiBounce;
\treflectedLight.indirectSpecular *= computeSpecularOcclusion( saturate( dot( geometryNormal, geometryViewDir ) ), lkVis, material.roughness );
}`;
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <aomap_fragment>",
          aoPatch
        );
      }
    } catch {
      // Gracefully keep unpatched stock r187 physical shader if a future chunk shifts.
    }
  };
}

// ── SSOT Procedural Micro-Surface Generators (Coupled Height -> Bump+Rough) ──

export interface MicroSurfacePair {
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
  roughnessMap: THREE.CanvasTexture;
}

function finalizeLinearRepeatTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAniso: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/** Kang/Yuen staggered over-under warp/weft linen heightfield -> paired bump & cavity roughness. */
export function buildClothWeaveMaps(maxAniso: number): MicroSurfacePair {
  const size = 256;
  const bumpCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const bCtx = bumpCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");

  if (bCtx && rCtx) {
    const rand = makeSeededRand(61_337);
    const bImg = bCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bd = bImg.data;
    const rd = rImg.data;
    const threads = 32;

    for (let y = 0; y < size; y += 1) {
      const ty = (y / size) * threads;
      const row = Math.floor(ty);
      const fy = ty - row;
      for (let x = 0; x < size; x += 1) {
        const tx = (x / size) * threads;
        const col = Math.floor(tx);
        const fx = tx - col;

        const warpOver = (row + col) % 2 === 0;
        const warpArch = Math.sin(fx * Math.PI) * (warpOver ? 1 : 0.42);
        const weftArch = Math.sin(fy * Math.PI) * (warpOver ? 0.42 : 1);
        const yarn = Math.max(warpArch, weftArch);
        const fiberNoise = (rand() - 0.5) * 0.16;
        const height = Math.max(
          0,
          Math.min(1, yarn * 0.85 + 0.08 + fiberNoise)
        );

        // Valleys between yarns trap micro-shadows and read rougher than yarn crests
        const rough = Math.max(0, Math.min(1, 0.98 - height * 0.24));
        const bv = Math.round(height * 255);
        const rv = Math.round(rough * 255);
        const idx = (y * size + x) * 4;
        bd[idx] = bv;
        bd[idx + 1] = bv;
        bd[idx + 2] = bv;
        bd[idx + 3] = 255;
        rd[idx] = rv;
        rd[idx + 1] = rv;
        rd[idx + 2] = rv;
        rd[idx + 3] = 255;
      }
    }
    bCtx.putImageData(bImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
  }

  const bumpMap = finalizeLinearRepeatTexture(bumpCanvas, 3.8, 5.4, maxAniso);
  const roughnessMap = finalizeLinearRepeatTexture(
    roughCanvas,
    3.8,
    5.4,
    maxAniso
  );
  return {
    bumpMap,
    dispose() {
      bumpMap.dispose();
      roughnessMap.dispose();
    },
    roughnessMap,
  };
}

/** Asymmetric Ssk > 0 cellulose pulp fiber generator for uncoated, kraft, matte & boarding passes. */
export function buildPaperFiberMaps(
  seed: number,
  maxAniso: number,
  isKraft: boolean
): MicroSurfacePair {
  const size = 256;
  const bumpCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const bCtx = bumpCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");

  if (bCtx && rCtx) {
    const rand = makeSeededRand(seed);
    const bImg = bCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bd = bImg.data;
    const rd = rImg.data;

    // Pre-generate subtle pulp flecks / laid ribs
    const colBias = new Float32Array(size);
    for (let x = 0; x < size; x += 1) {
      colBias[x] = isKraft
        ? Math.sin((x / size) * Math.PI * 36) * 0.18 + (rand() - 0.5) * 0.08
        : (rand() - 0.5) * 0.05;
    }

    for (let y = 0; y < size; y += 1) {
      const rowWave = Math.sin((y / size) * Math.PI * 14) * 0.04;
      for (let x = 0; x < size; x += 1) {
        // Positively skewed (Ssk > 0) organic cellulose fiber ridges over matte pits
        const u1 = rand();
        const skewed = u1 * u1;
        const height = Math.max(
          0,
          Math.min(1, 0.36 + skewed * 0.44 + colBias[x] + rowWave)
        );
        const rough = Math.max(0, Math.min(1, 0.96 - height * 0.16));
        const bv = Math.round(height * 255);
        const rv = Math.round(rough * 255);
        const idx = (y * size + x) * 4;
        bd[idx] = bv;
        bd[idx + 1] = bv;
        bd[idx + 2] = bv;
        bd[idx + 3] = 255;
        rd[idx] = rv;
        rd[idx + 1] = rv;
        rd[idx + 2] = rv;
        rd[idx + 3] = 255;
      }
    }
    bCtx.putImageData(bImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
  }

  const rx = isKraft ? 2.6 : 3;
  const ry = isKraft ? 3.8 : 3.2;
  const bumpMap = finalizeLinearRepeatTexture(bumpCanvas, rx, ry, maxAniso);
  const roughnessMap = finalizeLinearRepeatTexture(
    roughCanvas,
    rx,
    ry,
    maxAniso
  );
  return {
    bumpMap,
    dispose() {
      bumpMap.dispose();
      roughnessMap.dispose();
    },
    roughnessMap,
  };
}

/** High-resolution 1D horizontal brushed Grade-5 titanium heightfield -> bump + roughness. */
export function buildBrushedMetalMaps(maxAniso: number): MicroSurfacePair {
  const w = 512;
  const h = 256;
  const bumpCanvas = createCanvas(w, h);
  const roughCanvas = createCanvas(w, h);
  const bCtx = bumpCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");

  if (bCtx && rCtx) {
    const rand = makeSeededRand(31_415);
    const bImg = bCtx.createImageData(w, h);
    const rImg = rCtx.createImageData(w, h);
    const bd = bImg.data;
    const rd = rImg.data;

    for (let y = 0; y < h; y += 1) {
      const groove = (rand() - 0.5) * 0.42;
      const harmonic =
        Math.sin((y / h) * Math.PI * 58) * 0.08 +
        Math.sin((y / h) * Math.PI * 134) * 0.05;
      let runNoise = 0;
      for (let x = 0; x < w; x += 1) {
        // Long coherent horizontal brush tracks with subtle longitudinal variation
        runNoise = runNoise * 0.92 + (rand() - 0.5) * 0.18;
        const height = Math.max(
          0,
          Math.min(1, 0.5 + groove + harmonic + runNoise)
        );
        // Tight metallic roughness modulation (0.78..1.0 * base roughness 0.19)
        const rough = Math.max(0.74, Math.min(1, 0.88 + (0.5 - height) * 0.24));
        const bv = Math.round(height * 255);
        const rv = Math.round(rough * 255);
        const idx = (y * w + x) * 4;
        bd[idx] = bv;
        bd[idx + 1] = bv;
        bd[idx + 2] = bv;
        bd[idx + 3] = 255;
        rd[idx] = rv;
        rd[idx + 1] = rv;
        rd[idx + 2] = rv;
        rd[idx + 3] = 255;
      }
    }
    bCtx.putImageData(bImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
  }

  const bumpMap = finalizeLinearRepeatTexture(bumpCanvas, 1, 2.6, maxAniso);
  const roughnessMap = finalizeLinearRepeatTexture(
    roughCanvas,
    1,
    2.6,
    maxAniso
  );
  return {
    bumpMap,
    dispose() {
      bumpMap.dispose();
      roughnessMap.dispose();
    },
    roughnessMap,
  };
}

/** Sawtooth page-sheet strata heightfield -> paired cream albedo + bump relief. */
export function buildPageStrataMaps(maxAniso: number): {
  albedoMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
} {
  const w = 256;
  const h = 512;
  const colCanvas = createCanvas(w, h);
  const bumpCanvas = createCanvas(w, h);
  const cCtx = colCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && bCtx) {
    const rand = makeSeededRand(4111);
    const cImg = cCtx.createImageData(w, h);
    const bImg = bCtx.createImageData(w, h);
    const cd = cImg.data;
    const bd = bImg.data;

    // Precompute per-sheet-column sawtooth profile + subtle deckle tone
    const sheetTone = new Float32Array(w);
    const sheetHeight = new Float32Array(w);
    for (let x = 0; x < w; x += 1) {
      const sheetPhase = (x % 3) / 3;
      const deckle = (rand() - 0.5) * 0.16;
      const edgeProx = Math.min(x / 18, (w - 1 - x) / 18, 1);
      const boardShadow = 0.84 + 0.16 * edgeProx;
      sheetHeight[x] = Math.max(
        0,
        Math.min(1, 0.28 + sheetPhase * 0.56 + deckle)
      );
      sheetTone[x] = (0.91 + sheetPhase * 0.06 + deckle * 0.25) * boardShadow;
    }

    for (let y = 0; y < h; y += 1) {
      const microY = Math.sin((y / h) * Math.PI * 18) * 0.012;
      for (let x = 0; x < w; x += 1) {
        const t = Math.max(0.7, Math.min(1, sheetTone[x] + microY));
        const idx = (y * w + x) * 4;
        cd[idx] = Math.round(248 * t);
        cd[idx + 1] = Math.round(241 * t);
        cd[idx + 2] = Math.round(226 * t);
        cd[idx + 3] = 255;

        const bv = Math.round(sheetHeight[x] * 255);
        bd[idx] = bv;
        bd[idx + 1] = bv;
        bd[idx + 2] = bv;
        bd[idx + 3] = 255;
      }
    }
    cCtx.putImageData(cImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  const albedoMap = new THREE.CanvasTexture(colCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.wrapS = THREE.ClampToEdgeWrapping;
  albedoMap.wrapT = THREE.ClampToEdgeWrapping;
  albedoMap.anisotropy = maxAniso;
  albedoMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.ClampToEdgeWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = maxAniso;
  bumpMap.needsUpdate = true;

  return {
    albedoMap,
    bumpMap,
    dispose() {
      albedoMap.dispose();
      bumpMap.dispose();
    },
  };
}

// ── Pixel-Exact 3D OBB Raycasting & Anti-Ping-Pong Hover Resolution ──────────

export interface PickableOBB {
  localBox: THREE.Box3;
  matrixWorld: THREE.Matrix4;
}

export interface TransformPose {
  rotX: number;
  rotY: number;
  rotZ: number;
  scale: number;
  x: number;
  y: number;
  z: number;
}

const PICK_NDC = new THREE.Vector2();
const PICK_RAYCASTER = new THREE.Raycaster();
const PICK_INV_MAT = new THREE.Matrix4();
const PICK_LOCAL_RAY = new THREE.Ray();
const PICK_HIT_PT = new THREE.Vector3();
const COMPOSE_POS = new THREE.Vector3();
const COMPOSE_EULER = new THREE.Euler();
const COMPOSE_QUAT = new THREE.Quaternion();
const COMPOSE_SCALE = new THREE.Vector3();

/**
 * Composes a TRS world matrix directly from a pose without allocating.
 */
export function composeTransformMatrix(
  pose: TransformPose,
  out: THREE.Matrix4
): THREE.Matrix4 {
  COMPOSE_POS.set(pose.x, pose.y, pose.z);
  COMPOSE_EULER.set(pose.rotX, pose.rotY, pose.rotZ, "XYZ");
  COMPOSE_QUAT.setFromEuler(COMPOSE_EULER);
  COMPOSE_SCALE.setScalar(pose.scale);
  return out.compose(COMPOSE_POS, COMPOSE_QUAT, COMPOSE_SCALE);
}

/**
 * Converts a viewport client point to Three.js NDC coordinates inside `rect`.
 * Returns `null` if the point lies outside the rect or the rect is degenerate.
 */
export function clientPointToNdc(
  clientX: number,
  clientY: number,
  rect: Pick<DOMRect, "height" | "left" | "top" | "width">
): { x: number; y: number } | null {
  if (rect.width <= 0 || rect.height <= 0) {
    return null;
  }
  const x = ((clientX - rect.left) / rect.width) * 2 - 1;
  const y = -((clientY - rect.top) / rect.height) * 2 + 1;
  if (x < -1 || x > 1 || y < -1 || y > 1) {
    return null;
  }
  return { x, y };
}

/**
 * Intersects a camera ray at `(ndcX, ndcY)` against every 3D oriented bounding
 * box in `items` and returns the closest index along the ray (true depth order).
 * Zero per-call heap allocations.
 */
export function pickOBBIndex(
  ndcX: number,
  ndcY: number,
  camera: THREE.Camera,
  items: readonly PickableOBB[]
): number | null {
  PICK_NDC.set(ndcX, ndcY);
  PICK_RAYCASTER.setFromCamera(PICK_NDC, camera);
  const worldRay = PICK_RAYCASTER.ray;

  let closestIdx: number | null = null;
  let closestDistSq = Number.POSITIVE_INFINITY;

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (Math.abs(item.matrixWorld.determinant()) < 1e-10) {
      continue;
    }
    PICK_INV_MAT.copy(item.matrixWorld).invert();
    PICK_LOCAL_RAY.copy(worldRay).applyMatrix4(PICK_INV_MAT);
    if (PICK_LOCAL_RAY.intersectBox(item.localBox, PICK_HIT_PT) === null) {
      continue;
    }
    PICK_HIT_PT.applyMatrix4(item.matrixWorld);
    const distSq = PICK_HIT_PT.distanceToSquared(worldRay.origin);
    if (distSq < closestDistSq) {
      closestDistSq = distSq;
      closestIdx = i;
    }
  }
  return closestIdx;
}

/**
 * Resolves the hovered non-active item with rest-slot hysteresis so that a
 * hover peek animation shifting an object slightly under a stationary cursor
 * NEVER triggers a hover-enter / hover-leave ping-pong oscillation.
 */
export function resolveStableHoverIndex(options: {
  activeIndex: number;
  currentHover: number | null;
  liveHit: number | null;
  restHit: number | null;
}): number | null {
  const { activeIndex, currentHover, liveHit, restHit } = options;

  if (
    currentHover !== null &&
    currentHover !== activeIndex &&
    liveHit !== currentHover &&
    restHit === currentHover
  ) {
    return currentHover;
  }

  if (liveHit !== null && liveHit !== activeIndex) {
    return liveHit;
  }

  return null;
}
