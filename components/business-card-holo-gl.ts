export const SIGNATURE_OUTER_PATH =
  "M117.4 41.5801C115.68 36.9931 109.659 34.4129 104.069 31.8326C98.0484 28.9657 89.591 27.5323 81.8503 27.3889C76.6899 23.3753 69.5226 18.7882 60.6352 16.4947C58.915 10.1875 56.6215 6.31713 52.6078 2.01676C50.7443 0.153267 49.4542 -0.276769 46.5873 0.153268C41.4269 1.01334 39.8501 2.4468 36.6965 4.45364C28.3824 9.0407 15.1946 20.6517 6.45055 36.8497C2.72357 44.3037 0 52.0444 0 60.3584C0 81.1435 17.6315 102.645 52.3211 103.075C70.6694 103.075 81.5636 95.7648 89.0176 84.0104C97.905 77.7032 109.373 66.6656 116.11 53.4778C118.26 48.8908 118.403 43.8737 117.4 41.5801Z";

export const SIGNATURE_EYES_PATH =
  "M22.7919 35.2729C14.9079 35.2729 5.30376 45.0204 5.16041 59.6417C5.01706 74.2629 12.7577 77.9899 18.4915 77.9899C27.5223 78.1333 36.2664 68.2424 36.5531 55.0546C36.8398 41.8668 30.5326 35.1296 22.7919 35.2729ZM65.2222 46.7406C54.6146 46.7406 43.577 56.6314 43.577 70.5359C43.7204 82.4336 51.6044 93.0412 63.7888 93.0412C75.9731 93.0412 84.5739 81.8602 84.5739 70.5359C84.7172 58.0649 76.9765 46.7406 65.2222 46.7406Z";

const TEX_SIZE = 512;
const DRAW_SCALE = 3.4;
const DRAW_W = 118 * DRAW_SCALE;
const DRAW_H = 104 * DRAW_SCALE;
const DRAW_X = (TEX_SIZE - DRAW_W) * 0.5;
const DRAW_Y = (TEX_SIZE - DRAW_H) * 0.5;
const EDT_INF = 1e9;

function isBaselineLookdev(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return (
    new URLSearchParams(window.location.search).get("lookdev") === "baseline"
  );
}

function buildVertexShader(isWebGL2: boolean): string {
  if (isWebGL2) {
    return `#version 300 es
in vec2 aPosition;
out vec2 vUv;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;
  }
  return `
attribute vec2 aPosition;
varying vec2 vUv;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;
}

const FRAGMENT_SHADER_BASELINE = `
precision highp float;

varying vec2 vUv;

uniform sampler2D uLogoTex;
uniform vec2 uResolution;
uniform vec2 uTilt;
uniform vec2 uPointer;
uniform float uPointerActive;
uniform vec4 uBrandRect;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

vec2 toLogoTexUv(vec2 localUv) {
  return vec2(
    (${DRAW_X.toFixed(2)} + localUv.x * ${DRAW_W.toFixed(2)}) / ${TEX_SIZE.toFixed(1)},
    (${DRAW_Y.toFixed(2)} + localUv.y * ${DRAW_H.toFixed(2)}) / ${TEX_SIZE.toFixed(1)}
  );
}

float sampleHeight(vec2 texUv) {
  vec4 s = texture2D(uLogoTex, texUv);
  return s.r * 0.46 + s.g * 0.32 + s.b * 0.22;
}

vec3 evalStudioChrome(vec3 refl) {
  float studioAxis = refl.y * 0.76 - refl.x * 0.52 + refl.z * 0.12;

  vec3 deepSteel = vec3(0.14, 0.165, 0.205);
  vec3 midTitanium = vec3(0.45, 0.495, 0.56);
  vec3 brushedSilver = vec3(0.72, 0.77, 0.84);
  vec3 brightChrome = vec3(0.985, 0.992, 1.0);

  float baseGrad = smoothstep(-0.55, 0.45, studioAxis);
  vec3 env = mix(midTitanium, brushedSilver, baseGrad);

  float horizonTerm = (studioAxis + 0.05) * 5.0;
  float horizonDip = exp(-(horizonTerm * horizonTerm));
  env = mix(env, deepSteel, horizonDip * 0.88);

  float keyTerm = (studioAxis - 0.23) * 5.6;
  float keyRibbon = exp(-(keyTerm * keyTerm));
  env = mix(env, brightChrome, keyRibbon * 0.95);

  float secondaryTerm = (studioAxis + 0.33) * 6.4;
  float secondaryRibbon = exp(-(secondaryTerm * secondaryTerm));
  env = mix(env, vec3(0.86, 0.90, 0.96), secondaryRibbon * 0.64);

  return env;
}

void main() {
  vec2 cardUv = vec2(vUv.x, 1.0 - vUv.y);

  if (uBrandRect.z <= 0.0001 || uBrandRect.w <= 0.0001) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec2 localUv = (cardUv - uBrandRect.xy) / uBrandRect.zw;
  if (localUv.x < -0.08 || localUv.x > 1.08 || localUv.y < -0.08 || localUv.y > 1.08) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec2 texUv = toLogoTexUv(localUv);
  vec4 centerSample = texture2D(uLogoTex, texUv);
  float mask = centerSample.a;

  float bevelScale = 5.0;
  float eps = 2.1 / ${TEX_SIZE.toFixed(1)};
  float dhDx = sampleHeight(texUv + vec2(eps, 0.0)) - sampleHeight(texUv - vec2(eps, 0.0));
  float dhDy = sampleHeight(texUv + vec2(0.0, eps)) - sampleHeight(texUv - vec2(0.0, eps));

  float outerGroove = smoothstep(0.12, 0.48, centerSample.r) * (1.0 - mask);
  float paperLip = clamp((-dhDx + dhDy) * 2.4, -1.0, 1.0);
  vec3 grooveColor = mix(vec3(0.015, 0.018, 0.024), vec3(0.28, 0.30, 0.34), paperLip * 0.5 + 0.5);
  float grooveAlpha = outerGroove * (0.34 + 0.16 * abs(paperLip));

  if (mask <= 0.004) {
    gl_FragColor = vec4(grooveColor, grooveAlpha);
    return;
  }

  vec2 brushSpace = vec2(
    localUv.x * 0.883 - localUv.y * 0.469,
    localUv.x * 0.469 + localUv.y * 0.883
  );
  float brushGrain = valueNoise(vec2(brushSpace.x * 18.0, brushSpace.y * 380.0)) - 0.5;
  vec2 coinDome = (localUv - vec2(0.48, 0.52)) * 0.56;

  vec3 localNormal = normalize(vec3(
    -dhDx * bevelScale + coinDome.x + brushGrain * 0.06,
    dhDy * bevelScale - coinDome.y + brushGrain * 0.032,
    1.0
  ));

  float yaw = uTilt.x;
  float pitch = uTilt.y;
  float cy = cos(yaw);
  float sy = sin(yaw);
  float cp = cos(pitch);
  float sp = sin(pitch);

  vec3 pitched = vec3(
    localNormal.x,
    localNormal.y * cp + localNormal.z * sp,
    -localNormal.y * sp + localNormal.z * cp
  );
  vec3 worldNormal = normalize(vec3(
    pitched.x * cy + pitched.z * sy,
    pitched.y,
    -pitched.x * sy + pitched.z * cy
  ));

  float aspect = uResolution.x / max(1.0, uResolution.y);
  vec2 viewOffset = vec2((cardUv.x - 0.5) * aspect, -(cardUv.y - 0.5));
  vec3 viewDir = normalize(vec3(-viewOffset * 0.55, 1.0));

  vec3 keyLight = normalize(vec3(
    -0.28 + uPointer.x * 1.25 + sy * 0.65,
    0.42 - uPointer.y * 1.20 + sp * 0.55,
    0.82
  ));
  vec3 fillLight = normalize(vec3(0.58 - uPointer.x * 0.7, -0.36 + uPointer.y * 0.6, 0.74));

  vec3 refl = reflect(-viewDir, worldNormal);
  refl = normalize(refl + vec3(uPointer.x * 0.42, -uPointer.y * 0.42, 0.0));
  vec3 envColor = evalStudioChrome(refl);

  vec3 halfKey = normalize(keyLight + viewDir);
  vec3 halfFill = normalize(fillLight + viewDir);
  vec3 brushTangent = normalize(vec3(0.883 * cy, 0.469 * cp, -0.883 * sy));
  vec3 brushBitangent = normalize(cross(worldNormal, brushTangent));

  float bitangentHalf = dot(brushBitangent, halfKey);
  float anisoBand = exp(-(bitangentHalf * bitangentHalf) * 18.0)
                  * max(0.0, dot(worldNormal, keyLight));
  float sharpSpec = pow(max(0.0, dot(worldNormal, halfKey)), 88.0);
  float rimSpec = pow(max(0.0, dot(worldNormal, halfFill)), 32.0);

  float ndotv = clamp(dot(worldNormal, viewDir), 0.0, 1.0);
  vec3 f0 = vec3(0.75, 0.78, 0.83);
  vec3 fresnel = f0 + (vec3(1.0) - f0) * pow(1.0 - ndotv, 4.0);

  float bevelSlope = clamp(length(vec2(dhDx, dhDy)) * bevelScale * 0.92, 0.0, 1.0);

  vec3 chromeMetal = envColor * fresnel * 0.88
                   + vec3(0.94, 0.97, 1.0) * anisoBand * (0.20 + 0.14 * uPointerActive)
                   + vec3(1.0) * sharpSpec * 0.60
                   + vec3(0.78, 0.84, 0.93) * rimSpec * 0.18
                   + vec3(0.96, 0.98, 1.0) * bevelSlope * pow(max(0.0, dot(worldNormal, halfKey)), 3.0) * 0.56;

  float edgeCrease = smoothstep(0.32, 0.64, centerSample.r);
  chromeMetal *= mix(0.48, 1.0, edgeCrease);

  float outAlpha = clamp(mask + grooveAlpha, 0.0, 1.0);
  vec3 outColor = mix(grooveColor, clamp(chromeMetal, 0.0, 1.0), mask / max(outAlpha, 0.001));
  gl_FragColor = vec4(outColor, outAlpha);
}
`;

function buildFragmentShaderV2(
  isWebGL2: boolean,
  useStandardDerivatives: boolean
): string {
  const hasDerivatives = isWebGL2 || useStandardDerivatives;
  const header = isWebGL2
    ? "#version 300 es\nprecision highp float;\nin vec2 vUv;\nout vec4 fragColor;\n"
    : `${useStandardDerivatives ? "#extension GL_OES_standard_derivatives : enable\n" : ""}precision highp float;\nvarying vec2 vUv;\n`;
  const texSample = isWebGL2 ? "texture" : "texture2D";
  const outVar = isWebGL2 ? "fragColor" : "gl_FragColor";

  const grooveBlock = hasDerivatives
    ? `
  float grooveRaw = valueNoise(vec2(brushSpace.x * 16.0, brushSpace.y * 78.0)) - 0.5;
  float grooveFilter = clamp(1.0 - fwidth(brushSpace.y * 78.0) * 0.75, 0.0, 1.0);
  float brushGrain = grooveRaw * grooveFilter;`
    : `
  float brushGrain = (valueNoise(vec2(brushSpace.x * 16.0, brushSpace.y * 78.0)) - 0.5) * 0.65;`;

  const saaBlock = hasDerivatives
    ? `
  vec3 dndu = dFdx(worldNormal);
  vec3 dndv = dFdy(worldNormal);
  float nVar = 0.25 * (dot(dndu, dndu) + dot(dndv, dndv));
  float kernel = min(2.0 * nVar, 0.16);
  float at = sqrt(clamp(0.34 * 0.34 + kernel, 0.01, 0.95));
  float ab = sqrt(clamp(0.13 * 0.13 + kernel, 0.01, 0.95));`
    : `
  float at = 0.34;
  float ab = 0.14;`;

  return `${header}
uniform sampler2D uLogoTex;
uniform vec2 uResolution;
uniform vec2 uTilt;
uniform vec2 uPointer;
uniform float uPointerActive;
uniform vec4 uBrandRect;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float ignDither(vec2 fragCoord) {
  vec3 magic = vec3(0.06711056, 0.00583715, 52.9829189);
  return fract(magic.z * fract(dot(fragCoord, magic.xy))) - 0.5;
}

vec2 toLogoTexUv(vec2 localUv) {
  return vec2(
    (${DRAW_X.toFixed(2)} + localUv.x * ${DRAW_W.toFixed(2)}) / ${TEX_SIZE.toFixed(1)},
    (${DRAW_Y.toFixed(2)} + localUv.y * ${DRAW_H.toFixed(2)}) / ${TEX_SIZE.toFixed(1)}
  );
}

float sampleHeight(vec2 texUv) {
  vec4 s = ${texSample}(uLogoTex, texUv);
  return s.r * 0.50 + s.g * 0.30 + s.b * 0.20;
}

// Hoffman / Lazanyi-Schlick Chromium F82-tint conductor Fresnel
vec3 fresnelChromiumF82(float cosTheta) {
  vec3 f0 = vec3(0.550, 0.556, 0.554);
  vec3 f82 = vec3(0.86, 0.89, 0.92);
  float om = 1.0 - clamp(cosTheta, 0.0, 1.0);
  float om2 = om * om;
  float om5 = om2 * om2 * om;
  vec3 schlick = f0 + (vec3(1.0) - f0) * om5;
  vec3 s82 = f0 + (vec3(1.0) - f0) * 0.46266437;
  float w = (cosTheta * om2 * om2 * om2) / 0.05665278;
  return max(vec3(0.0), schlick - w * (s82 - f82));
}

// Anisotropic GGX NDF for brushed stamped chromium foil
float evalAnisoGGX(vec3 N, vec3 T, vec3 B, vec3 H, float at, float ab) {
  float NoH = max(dot(N, H), 0.0001);
  float ToH = dot(T, H);
  float BoH = dot(B, H);
  float denom = (ToH * ToH) / (at * at) + (BoH * BoH) / (ab * ab) + NoH * NoH;
  return 1.0 / max(3.14159265 * at * ab * denom * denom, 0.001);
}

// Dark-chamber high-contrast architectural chrome environment
vec3 evalStudioChrome(vec3 refl) {
  float studioAxis = refl.y * 0.78 - refl.x * 0.50 + refl.z * 0.14;

  vec3 darkFlag = vec3(0.055, 0.065, 0.082);
  vec3 midChrome = vec3(0.42, 0.46, 0.52);
  vec3 silverStrip = vec3(0.76, 0.80, 0.86);
  vec3 keyStrip = vec3(1.05, 1.05, 1.06);

  float baseGrad = smoothstep(-0.52, 0.44, studioAxis);
  vec3 env = mix(midChrome, silverStrip, baseGrad);

  float flagTerm = (studioAxis + 0.04) * 5.6;
  env = mix(env, darkFlag, exp(-(flagTerm * flagTerm)) * 0.92);

  float keyTerm = (studioAxis - 0.24) * 6.2;
  env = mix(env, keyStrip, exp(-(keyTerm * keyTerm)) * 0.96);

  float coolRimTerm = (studioAxis + 0.34) * 6.8;
  env = mix(env, vec3(0.84, 0.89, 0.97), exp(-(coolRimTerm * coolRimTerm)) * 0.68);

  return env;
}

void main() {
  vec2 cardUv = vec2(vUv.x, 1.0 - vUv.y);

  if (uBrandRect.z <= 0.0001 || uBrandRect.w <= 0.0001) {
    ${outVar} = vec4(0.0);
    return;
  }

  vec2 localUv = (cardUv - uBrandRect.xy) / uBrandRect.zw;
  if (localUv.x < -0.08 || localUv.x > 1.08 || localUv.y < -0.08 || localUv.y > 1.08) {
    ${outVar} = vec4(0.0);
    return;
  }

  vec2 texUv = toLogoTexUv(localUv);
  vec4 centerSample = ${texSample}(uLogoTex, texUv);
  float mask = centerSample.a;

  float bevelScale = 5.4;
  float eps = 1.75 / ${TEX_SIZE.toFixed(1)};
  float dhDx = sampleHeight(texUv + vec2(eps, 0.0)) - sampleHeight(texUv - vec2(eps, 0.0));
  float dhDy = sampleHeight(texUv + vec2(0.0, eps)) - sampleHeight(texUv - vec2(0.0, eps));

  // Crisp C2 EDT hot-foil deboss groove around the stamped emblem
  float outerGroove = smoothstep(0.08, 0.48, centerSample.r) * (1.0 - mask);
  float paperLip = clamp((-dhDx + dhDy) * 2.5, -1.0, 1.0);
  vec3 grooveColor = mix(vec3(0.02, 0.022, 0.028), vec3(0.32, 0.34, 0.38), paperLip * 0.5 + 0.5);
  float grooveAlpha = outerGroove * (0.34 + 0.16 * abs(paperLip));

  if (mask <= 0.004) {
    // Premultiplied alpha output eliminates WebKit #200026 dark edge fringe
    ${outVar} = vec4(grooveColor * grooveAlpha, grooveAlpha);
    return;
  }

  vec2 brushSpace = vec2(
    localUv.x * 0.883 - localUv.y * 0.469,
    localUv.x * 0.469 + localUv.y * 0.883
  );
${grooveBlock}
  vec2 coinDome = (localUv - vec2(0.48, 0.52)) * 0.52;

  vec3 localNormal = normalize(vec3(
    -dhDx * bevelScale + coinDome.x + brushGrain * 0.055,
    dhDy * bevelScale - coinDome.y + brushGrain * 0.030,
    1.0
  ));

  float yaw = uTilt.x;
  float pitch = uTilt.y;
  float cy = cos(yaw);
  float sy = sin(yaw);
  float cp = cos(pitch);
  float sp = sin(pitch);

  vec3 pitched = vec3(
    localNormal.x,
    localNormal.y * cp + localNormal.z * sp,
    -localNormal.y * sp + localNormal.z * cp
  );
  vec3 worldNormal = normalize(vec3(
    pitched.x * cy + pitched.z * sy,
    pitched.y,
    -pitched.x * sy + pitched.z * cy
  ));

  float aspect = uResolution.x / max(1.0, uResolution.y);
  vec2 viewOffset = vec2((cardUv.x - 0.5) * aspect, -(cardUv.y - 0.5));
  vec3 viewDir = normalize(vec3(-viewOffset * 0.55, 1.0));

  // World-anchored fixed-room studio rig: identical card angles yield identical reflections
  vec3 keyLight = normalize(vec3(-0.34, 0.48, 0.81));
  vec3 fillLight = normalize(vec3(0.56, -0.34, 0.75));
  vec3 refl = reflect(-viewDir, worldNormal);
  vec3 envColor = evalStudioChrome(refl);

  vec3 halfKey = normalize(keyLight + viewDir);
  vec3 halfFill = normalize(fillLight + viewDir);
  vec3 brushTangent = normalize(vec3(0.883 * cy, 0.469 * cp, -0.883 * sy));
  vec3 brushBitangent = normalize(cross(worldNormal, brushTangent));
  brushTangent = normalize(cross(brushBitangent, worldNormal));
${saaBlock}

  float ndotlKey = max(0.0, dot(worldNormal, keyLight));
  float ndotlFill = max(0.0, dot(worldNormal, fillLight));
  float ndotv = clamp(dot(worldNormal, viewDir), 0.0, 1.0);
  float vdoth = clamp(dot(viewDir, halfKey), 0.0, 1.0);

  vec3 fresnelEnv = fresnelChromiumF82(ndotv);
  vec3 fresnelKey = fresnelChromiumF82(vdoth);

  float ggxKey = evalAnisoGGX(worldNormal, brushTangent, brushBitangent, halfKey, at, ab) * ndotlKey;
  float ggxFill = evalAnisoGGX(worldNormal, brushTangent, brushBitangent, halfFill, at * 1.35, ab * 1.35) * ndotlFill;
  float bevelSlope = clamp(length(vec2(dhDx, dhDy)) * bevelScale * 0.9, 0.0, 1.0);

  // Restrained optical-path spectral tint strictly driven by surface angle (0 pointer pop)
  float gratingPhase = dot(brushBitangent, keyLight + viewDir) * 3.1;
  vec3 subtleSpectral = 0.5 + 0.5 * cos(gratingPhase + vec3(0.0, 0.45, 0.95));
  vec3 mutedTint = mix(vec3(1.0), subtleSpectral, 0.09 * (1.0 - ndotv));

  vec3 chromeMetal = envColor * fresnelEnv * 0.98 * mutedTint
                   + fresnelKey * clamp(ggxKey, 0.0, 4.0) * 0.24
                   + vec3(0.82, 0.87, 0.95) * clamp(ggxFill, 0.0, 2.5) * 0.075
                   + vec3(0.97, 0.985, 1.0) * bevelSlope * pow(max(0.0, dot(worldNormal, halfKey)), 3.2) * 0.48;

  // Soft Khronos-style shoulder compression so highlights stay luminous without harsh clipping
  chromeMetal = chromeMetal / (vec3(1.0) + max(chromeMetal - vec3(0.86), vec3(0.0)) * 0.65);

  float edgeCrease = smoothstep(0.46, 0.68, centerSample.r);
  chromeMetal *= mix(0.54, 1.0, edgeCrease);

  float outAlpha = clamp(mask + grooveAlpha, 0.0, 1.0);
  vec3 outColor = mix(grooveColor, clamp(chromeMetal, 0.0, 1.0), mask / max(outAlpha, 0.001));
  outColor = clamp(outColor + ignDither(gl_FragCoord.xy) * (0.75 / 255.0), 0.0, 1.0);

  // Premultiplied alpha output (WebKit Bug #200026 fix)
  ${outVar} = vec4(outColor * outAlpha, outAlpha);
}
`;
}

export type NormalizedRect = readonly [number, number, number, number];

interface MetalLogoUniforms {
  brandRect: NormalizedRect;
  pitchRad: number;
  pointerActive: boolean;
  pointerX: number;
  pointerY: number;
  yawRad: number;
}

export interface HoloRenderer {
  dispose: () => void;
  render: (uniforms: MetalLogoUniforms) => void;
}

function compileShader(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) {
    return null;
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

// ── Felzenszwalb & Huttenlocher O(N) 1D Squared Euclidean Distance Transform ─

function edt1D(
  f: Float32Array,
  n: number,
  v: Int32Array,
  z: Float32Array,
  out: Float32Array
): void {
  let k = 0;
  v[0] = 0;
  z[0] = -EDT_INF;
  z[1] = EDT_INF;

  for (let q = 1; q < n; q += 1) {
    let s = 0;
    while (k >= 0) {
      const r = v[k];
      s = (f[q] + q * q - (f[r] + r * r)) / (2 * (q - r));
      if (s > z[k]) {
        break;
      }
      k -= 1;
    }
    k += 1;
    v[k] = q;
    z[k] = s;
    z[k + 1] = EDT_INF;
  }

  k = 0;
  for (let q = 0; q < n; q += 1) {
    while (z[k + 1] < q) {
      k += 1;
    }
    const dx = q - v[k];
    out[q] = Math.min(EDT_INF, dx * dx + f[v[k]]);
  }
}

function computeSquaredEdt2D(grid: Float32Array, size: number): Float32Array {
  const f = new Float32Array(size);
  const d = new Float32Array(size);
  const v = new Int32Array(size);
  const z = new Float32Array(size + 1);
  const tmp = new Float32Array(size * size);
  const out = new Float32Array(size * size);

  // Columns pass
  for (let x = 0; x < size; x += 1) {
    for (let y = 0; y < size; y += 1) {
      f[y] = grid[y * size + x];
    }
    edt1D(f, size, v, z, d);
    for (let y = 0; y < size; y += 1) {
      tmp[y * size + x] = d[y];
    }
  }

  // Rows pass
  for (let y = 0; y < size; y += 1) {
    const rowOff = y * size;
    for (let x = 0; x < size; x += 1) {
      f[x] = tmp[rowOff + x];
    }
    edt1D(f, size, v, z, d);
    for (let x = 0; x < size; x += 1) {
      out[rowOff + x] = d[x];
    }
  }

  return out;
}

/** O(1)/pixel separable box blur; 3 passes approximate an exact Gaussian cleanly in Safari/Chrome. */
function boxBlurPass(
  src: Float32Array,
  dst: Float32Array,
  size: number,
  radius: number,
  horizontal: boolean
): void {
  const win = radius * 2 + 1;
  const invWin = 1 / win;
  for (let a = 0; a < size; a += 1) {
    let sum = 0;
    for (let k = -radius; k <= radius; k += 1) {
      const c = Math.max(0, Math.min(size - 1, k));
      sum += horizontal ? src[a * size + c] : src[c * size + a];
    }
    for (let b = 0; b < size; b += 1) {
      if (horizontal) {
        dst[a * size + b] = sum * invWin;
      } else {
        dst[b * size + a] = sum * invWin;
      }
      const rem = Math.max(0, b - radius);
      const add = Math.min(size - 1, b + radius + 1);
      sum +=
        (horizontal ? src[a * size + add] : src[add * size + a]) -
        (horizontal ? src[a * size + rem] : src[rem * size + a]);
    }
  }
}

function gaussianApprox3Pass(
  input: Float32Array,
  size: number,
  radius: number
): Float32Array {
  const cur = Float32Array.from(input);
  let scratch = new Float32Array(size * size);
  for (let p = 0; p < 3; p += 1) {
    boxBlurPass(cur, scratch, size, radius, true);
    boxBlurPass(scratch, cur, size, radius, false);
  }
  scratch = new Float32Array(0);
  return cur;
}

/**
 * Pure-JS Safari-safe EDT + C2 cubic chamfer + 3-pass separable Gaussian pillow packer.
 * Exported for deterministic unit verification without canvas ctx.filter dependency.
 */
export function buildEdtBevelMapFromAlpha(
  alphaBytes: Uint8ClampedArray | Uint8Array,
  size: number
): Uint8Array {
  const count = size * size;
  const mask = new Float32Array(count);
  const insideSeed = new Float32Array(count);
  const outsideSeed = new Float32Array(count);
  let hasInside = false;
  let hasOutside = false;

  for (let i = 0; i < count; i += 1) {
    const a = (alphaBytes[i * 4 + 3] ?? 0) / 255;
    mask[i] = a;
    if (a >= 0.5) {
      hasInside = true;
      insideSeed[i] = EDT_INF;
      outsideSeed[i] = 0;
    } else {
      hasOutside = true;
      insideSeed[i] = 0;
      outsideSeed[i] = EDT_INF;
    }
  }

  const packed = new Uint8Array(count * 4);
  if (!(hasInside && hasOutside)) {
    const fillVal = hasInside ? 255 : 0;
    for (let i = 0; i < count; i += 1) {
      const idx = i * 4;
      packed[idx] = fillVal;
      packed[idx + 1] = fillVal;
      packed[idx + 2] = fillVal;
      packed[idx + 3] = alphaBytes[idx + 3] ?? 0;
    }
    return packed;
  }

  const distInSq = computeSquaredEdt2D(insideSeed, size);
  const distOutSq = computeSquaredEdt2D(outsideSeed, size);
  const dome = gaussianApprox3Pass(
    mask,
    size,
    Math.max(2, Math.round(size * 0.02))
  );
  const pillow = gaussianApprox3Pass(
    mask,
    size,
    Math.max(4, Math.round(size * 0.052))
  );

  const bevelWidth = Math.max(4, size * 0.0275);
  const grooveWidth = Math.max(3, size * 0.0185);

  for (let i = 0; i < count; i += 1) {
    const dIn = Math.sqrt(distInSq[i]);
    const dOut = Math.sqrt(distOutSq[i]);
    // Subpixel boundary refinement from antialias alpha
    const sdf =
      dIn > 0 ? dIn - 0.5 + (mask[i] - 0.5) : -dOut + 0.5 + (mask[i] - 0.5);

    let chamfer: number;
    if (sdf >= 0) {
      // C2 cubic coin shoulder: 0.5 at rim -> 1.0 smoothly inside plateau
      const t = Math.min(1, sdf / bevelWidth);
      const omt = 1 - t;
      chamfer = 0.5 + 0.5 * (1 - omt * omt * omt);
    } else {
      // Smooth deboss paper lip outside rim: 0.5 at rim -> 0 far outside
      const u = Math.max(0, 1 + sdf / grooveWidth);
      chamfer = 0.5 * u * u * (3 - 2 * u);
    }

    const idx = i * 4;
    packed[idx] = Math.max(0, Math.min(255, Math.round(chamfer * 255)));
    packed[idx + 1] = Math.max(0, Math.min(255, Math.round(dome[i] * 255)));
    packed[idx + 2] = Math.max(0, Math.min(255, Math.round(pillow[i] * 255)));
    packed[idx + 3] = alphaBytes[idx + 3] ?? 0;
  }

  return packed;
}

function rasterizeBaselineBevelMap(
  ctx: CanvasRenderingContext2D,
  combinedPath: Path2D
): Uint8Array {
  const drawPass = (filter: string): Uint8ClampedArray => {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, TEX_SIZE, TEX_SIZE);
    ctx.filter = filter;
    ctx.fillStyle = "#ffffff";
    ctx.translate(DRAW_X, DRAW_Y);
    ctx.scale(DRAW_SCALE, DRAW_SCALE);
    ctx.fill(combinedPath, "evenodd");
    ctx.restore();
    return ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE).data;
  };

  const maskRgba = drawPass("none");
  const chamferRgba = drawPass("blur(5.5px)");
  const domeRgba = drawPass("blur(20px)");
  const pillowRgba = drawPass("blur(52px)");

  const packed = new Uint8Array(TEX_SIZE * TEX_SIZE * 4);
  for (let i = 0; i < packed.length; i += 4) {
    packed[i] = chamferRgba[i + 3] ?? 0;
    packed[i + 1] = domeRgba[i + 3] ?? 0;
    packed[i + 2] = pillowRgba[i + 3] ?? 0;
    packed[i + 3] = maskRgba[i + 3] ?? 0;
  }
  return packed;
}

function rasterizeLogoBevelMap(baseline: boolean): Uint8Array | null {
  if (typeof document === "undefined" || typeof Path2D === "undefined") {
    return null;
  }
  const offscreen = document.createElement("canvas");
  offscreen.width = TEX_SIZE;
  offscreen.height = TEX_SIZE;
  const ctx = offscreen.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return null;
  }

  const combinedPath = new Path2D(
    `${SIGNATURE_OUTER_PATH} ${SIGNATURE_EYES_PATH}`
  );
  if (baseline) {
    return rasterizeBaselineBevelMap(ctx, combinedPath);
  }

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, TEX_SIZE, TEX_SIZE);
  ctx.fillStyle = "#ffffff";
  ctx.translate(DRAW_X, DRAW_Y);
  ctx.scale(DRAW_SCALE, DRAW_SCALE);
  ctx.fill(combinedPath, "evenodd");
  ctx.restore();

  const maskRgba = ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE).data;
  return buildEdtBevelMapFromAlpha(maskRgba, TEX_SIZE);
}

function createLogoTexture(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  bevelPixels: Uint8Array
): WebGLTexture | null {
  const texture = gl.createTexture();
  if (!texture) {
    return null;
  }
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    TEX_SIZE,
    TEX_SIZE,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    bevelPixels
  );
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  return texture;
}

interface AcquiredHoloGl {
  gl: WebGLRenderingContext | WebGL2RenderingContext;
  isWebGL2: boolean;
}

function acquireHoloGlContext(
  canvas: HTMLCanvasElement,
  baseline: boolean
): AcquiredHoloGl | null {
  const contextOpts: WebGLContextAttributes = {
    alpha: true,
    antialias: false,
    depth: false,
    powerPreference: "low-power",
    premultipliedAlpha: !baseline,
    stencil: false,
  };
  try {
    if (!baseline) {
      const gl2 = canvas.getContext("webgl2", contextOpts);
      if (gl2 && !gl2.isContextLost()) {
        return { gl: gl2, isWebGL2: true };
      }
    }
    const gl1 = canvas.getContext("webgl", contextOpts);
    if (gl1 && !gl1.isContextLost()) {
      return { gl: gl1, isWebGL2: false };
    }
  } catch {
    return null;
  }
  return null;
}

function createHoloProgram(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  isWebGL2: boolean,
  baseline: boolean
): WebGLProgram | null {
  const hasDeriv =
    !(baseline || isWebGL2) &&
    Boolean(gl.getExtension?.("OES_standard_derivatives"));
  const vertSource = buildVertexShader(isWebGL2 && !baseline);
  const fragSource = baseline
    ? FRAGMENT_SHADER_BASELINE
    : buildFragmentShaderV2(isWebGL2, hasDeriv);

  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vertSource);
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragSource);
  if (!(vertexShader && fragmentShader)) {
    if (vertexShader) {
      gl.deleteShader(vertexShader);
    }
    if (fragmentShader) {
      gl.deleteShader(fragmentShader);
    }
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    return null;
  }

  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

interface ScissorRect {
  h: number;
  key: string;
  w: number;
  x: number;
  y: number;
}

function computeLogoScissorRect(
  canvasWidth: number,
  canvasHeight: number,
  brandRect: readonly [number, number, number, number]
): ScissorRect {
  const [bx, by, bw, bh] = brandRect;
  const x = Math.max(0, Math.floor((bx - bw * 0.14) * canvasWidth));
  const xMax = Math.min(canvasWidth, Math.ceil((bx + bw * 1.14) * canvasWidth));
  const y = Math.max(0, Math.floor((1 - (by + bh * 1.14)) * canvasHeight));
  const yMax = Math.min(
    canvasHeight,
    Math.ceil((1 - (by - bh * 0.14)) * canvasHeight)
  );
  const w = Math.max(1, xMax - x);
  const h = Math.max(1, yMax - y);
  return { h, key: `${x},${y},${w},${h}`, w, x, y };
}

export function createHoloRenderer(
  canvas: HTMLCanvasElement
): HoloRenderer | null {
  const baseline = isBaselineLookdev();
  const acquired = acquireHoloGlContext(canvas, baseline);
  if (!acquired) {
    return null;
  }
  const { gl, isWebGL2 } = acquired;

  const bevelPixels = rasterizeLogoBevelMap(baseline);
  if (!bevelPixels) {
    return null;
  }

  const program = createHoloProgram(gl, isWebGL2, baseline);
  if (!program) {
    return null;
  }

  const logoTexture = createLogoTexture(gl, bevelPixels);
  if (!logoTexture) {
    gl.deleteProgram(program);
    return null;
  }

  const quadBuffer = gl.createBuffer();
  if (!quadBuffer) {
    gl.deleteTexture(logoTexture);
    gl.deleteProgram(program);
    return null;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );

  const posLoc = gl.getAttribLocation(program, "aPosition");
  const logoTexLoc = gl.getUniformLocation(program, "uLogoTex");
  const resLoc = gl.getUniformLocation(program, "uResolution");
  const tiltLoc = gl.getUniformLocation(program, "uTilt");
  const ptrLoc = gl.getUniformLocation(program, "uPointer");
  const ptrActiveLoc = gl.getUniformLocation(program, "uPointerActive");
  const brandRectLoc = gl.getUniformLocation(program, "uBrandRect");
  const supportsScissor =
    typeof gl.enable === "function" &&
    typeof gl.disable === "function" &&
    typeof gl.scissor === "function" &&
    typeof gl.SCISSOR_TEST === "number";

  const activateProgram = gl.useProgram.bind(gl);
  let disposed = false;
  let lastScissorKey = "";

  return {
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      if (!gl.isContextLost()) {
        gl.deleteTexture(logoTexture);
        gl.deleteBuffer(quadBuffer);
        gl.deleteProgram(program);
      }
    },
    render(uniforms: MetalLogoUniforms) {
      if (disposed || gl.isContextLost()) {
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetWidth = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const targetHeight = Math.max(1, Math.round(canvas.clientHeight * dpr));
      let resized = false;
      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        resized = true;
      }

      const [bx, by, bw, bh] = uniforms.brandRect;
      const useScissor =
        supportsScissor && !baseline && bw > 0.0001 && bh > 0.0001;
      const rect = computeLogoScissorRect(
        canvas.width,
        canvas.height,
        uniforms.brandRect
      );

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);

      if (!useScissor || resized || rect.key !== lastScissorKey) {
        if (supportsScissor) {
          gl.disable(gl.SCISSOR_TEST);
        }
        gl.clear(gl.COLOR_BUFFER_BIT);
        lastScissorKey = rect.key;
      }

      if (useScissor) {
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(rect.x, rect.y, rect.w, rect.h);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }

      activateProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, logoTexture);
      gl.uniform1i(logoTexLoc, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      gl.uniform2f(resLoc, canvas.width, canvas.height);
      gl.uniform2f(tiltLoc, uniforms.yawRad, uniforms.pitchRad);
      gl.uniform2f(ptrLoc, uniforms.pointerX, uniforms.pointerY);
      gl.uniform1f(ptrActiveLoc, uniforms.pointerActive ? 1 : 0);
      gl.uniform4f(brandRectLoc, bx, by, bw, bh);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      if (useScissor) {
        gl.disable(gl.SCISSOR_TEST);
      }
    },
  };
}
