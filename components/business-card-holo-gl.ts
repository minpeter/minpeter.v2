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

const VERTEX_SHADER_SOURCE = `
attribute vec2 aPosition;
varying vec2 vUv;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SOURCE = `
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

  // Directional hot-foil deboss rim in the 1px paper groove around the stamped emblem:
  // top-left inner wall sits in shadow; bottom-right paper lip catches subtle light.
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
  gl: WebGLRenderingContext,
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

function rasterizeLogoBevelMap(): Uint8Array | null {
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

function createLogoTexture(
  gl: WebGLRenderingContext,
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

export function createHoloRenderer(
  canvas: HTMLCanvasElement
): HoloRenderer | null {
  let gl: WebGLRenderingContext | null = null;
  try {
    gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: false,
      depth: false,
      powerPreference: "low-power",
      premultipliedAlpha: false,
      stencil: false,
    });
  } catch {
    return null;
  }

  if (!gl || gl.isContextLost()) {
    return null;
  }

  const bevelPixels = rasterizeLogoBevelMap();
  if (!bevelPixels) {
    return null;
  }

  const vertexShader = compileShader(
    gl,
    gl.VERTEX_SHADER,
    VERTEX_SHADER_SOURCE
  );
  const fragmentShader = compileShader(
    gl,
    gl.FRAGMENT_SHADER,
    FRAGMENT_SHADER_SOURCE
  );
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

  const activateProgram = gl.useProgram.bind(gl);
  let disposed = false;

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
      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
      }

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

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
      gl.uniform4f(
        brandRectLoc,
        uniforms.brandRect[0],
        uniforms.brandRect[1],
        uniforms.brandRect[2],
        uniforms.brandRect[3]
      );

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    },
  };
}
