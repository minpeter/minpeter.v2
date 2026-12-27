"use client";

import "./moves-globe.css";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

import { getEastAsiaDotData } from "./korea-map-data";
import { getWorldLandCoords } from "./world-land-mask";

export type GlobePlaceId =
  | "chungbuk"
  | "daejeon"
  | "gapyeong"
  | "haenam"
  | "jeju"
  | "seoul"
  | "sf"
  | "tokyo"
  | "yongin";

type RouteScope = "global" | "korea";
type RoutePhase = "lead-in" | "outbound" | "return" | "settle" | "turnaround";

export interface GlobePlace {
  readonly id: GlobePlaceId;
  readonly isHub?: boolean;
  readonly isMove?: boolean;
  readonly km?: number;
  readonly label: string;
  readonly lat: number;
  readonly lon: number;
  readonly place: string;
  readonly scope: "both" | RouteScope;
}

export interface FlightLeg {
  readonly cameraAlt: number;
  readonly durationSec: number;
  readonly from: GlobePlaceId;
  readonly id: string;
  readonly km: number;
  readonly lateralOffset: number;
  readonly leadInRatio: number;
  readonly peakAltitude: number;
  readonly place: string;
  readonly returnAltitude: number;
  readonly roundTrip: boolean;
  readonly scope: RouteScope;
  readonly to: GlobePlaceId;
}

export interface FlightSample {
  readonly cameraAltitude: number;
  readonly cameraLat: number;
  readonly cameraLon: number;
  readonly direction: "outbound" | "return";
  readonly focusLat: number;
  readonly focusLon: number;
  readonly isReturn: boolean;
  readonly leg: FlightLeg;
  readonly legIndex: number;
  readonly legT: number;
  readonly outboundProgress: number;
  readonly phase: RoutePhase;
  readonly returnProgress: number;
  readonly settleT: number;
  readonly turnaroundT: number;
  readonly zoomFactor: number;
}

export interface MovesGlobeProps {
  readonly allowMotion?: boolean;
  readonly isActive: boolean;
  readonly isPaused?: boolean;
  readonly onActiveLegChange?: (legId: string | null) => void;
  readonly onActivePlaceChange?: (place: string | null) => void;
}

type EffectiveTheme = "dark" | "light";

const DEG_TO_RAD = Math.PI / 180;
const GLOBE_RADIUS = 1;

/** Real sphere matches `LENS_RADIUS_FRAC = 0.458` right at Tokyo altitude. */
const SF_CAMERA_ALTITUDE = 3.68;
const TOKYO_CAMERA_ALTITUDE = 2.66;
const KOREA_CENTER_LAT = 35.85;
const KOREA_CENTER_LON = 127.65;

const LENS_RADIUS_FRAC = 0.458;
const LENS_START_ALT = 2.66;
const LENS_END_ALT = 2.02;
const LOG_LENS_START = Math.log(LENS_START_ALT);
const LOG_LENS_END = Math.log(LENS_END_ALT);

const DETAIL_START_ALT = 1.95;
const DETAIL_END_ALT = 0.82;
const LOG_DETAIL_START = Math.log(DETAIL_START_ALT);
const LOG_DETAIL_END = Math.log(DETAIL_END_ALT);

const TILT_START_ALT = 1.75;
const TILT_END_ALT = 0.46;
const LOG_TILT_START = Math.log(TILT_START_ALT);
const LOG_TILT_END = Math.log(TILT_END_ALT);

/** Enters mid-outbound across the Pacific so motion is immediately alive. */
const HERO_START_SEC = 0.95;
/** Static preview frame showing outbound + returning arc across the Pacific. */
const HERO_STATIC_TIME_SEC = 2.15;

const CALLOUT_PLACE_IDS: readonly GlobePlaceId[] = [
  "seoul",
  "sf",
  "tokyo",
  "gapyeong",
  "yongin",
  "chungbuk",
  "daejeon",
  "haenam",
  "jeju",
];

interface CalloutAnchor {
  readonly alignRight: boolean;
  readonly dx: number;
  readonly dy: number;
}

const GLOBAL_CALLOUT_ANCHORS: Partial<Record<GlobePlaceId, CalloutAnchor>> = {
  seoul: { alignRight: true, dx: -10, dy: -8 },
  sf: { alignRight: true, dx: -6, dy: 10 },
  tokyo: { alignRight: false, dx: 8, dy: 22 },
};

const KOREA_CALLOUT_ANCHORS: Partial<Record<GlobePlaceId, CalloutAnchor>> = {
  chungbuk: { alignRight: false, dx: 12, dy: 0 },
  daejeon: { alignRight: true, dx: -12, dy: 5 },
  gapyeong: { alignRight: false, dx: 12, dy: -12 },
  haenam: { alignRight: true, dx: -11, dy: 2 },
  jeju: { alignRight: false, dx: 10, dy: 2 },
  seoul: { alignRight: true, dx: -11, dy: -7 },
  yongin: { alignRight: true, dx: -11, dy: 10 },
};

export const GLOBE_PLACES: Record<GlobePlaceId, GlobePlace> = {
  chungbuk: {
    id: "chungbuk",
    km: 86,
    label: "CHUNGJU",
    lat: 36.991,
    lon: 127.9259,
    place: "충주·청주",
    scope: "korea",
  },
  daejeon: {
    id: "daejeon",
    isMove: true,
    km: 140,
    label: "DAEJEON",
    lat: 36.3504,
    lon: 127.3845,
    place: "대전",
    scope: "korea",
  },
  gapyeong: {
    id: "gapyeong",
    km: 55,
    label: "GAPYEONG",
    lat: 37.8315,
    lon: 127.5095,
    place: "가평",
    scope: "korea",
  },
  haenam: {
    id: "haenam",
    km: 366,
    label: "HAENAM",
    lat: 34.2967,
    lon: 126.529,
    place: "해남·광주",
    scope: "korea",
  },
  jeju: {
    id: "jeju",
    km: 454,
    label: "JEJU",
    lat: 33.4996,
    lon: 126.5312,
    place: "제주",
    scope: "korea",
  },
  seoul: {
    id: "seoul",
    isHub: true,
    label: "SEOUL",
    lat: 37.5665,
    lon: 126.978,
    place: "서울",
    scope: "both",
  },
  sf: {
    id: "sf",
    km: 9029,
    label: "SAN FRANCISCO",
    lat: 37.7749,
    lon: -122.4194,
    place: "샌프란시스코",
    scope: "global",
  },
  tokyo: {
    id: "tokyo",
    km: 1154,
    label: "TOKYO",
    lat: 35.6762,
    lon: 139.6503,
    place: "도쿄",
    scope: "global",
  },
  yongin: {
    id: "yongin",
    km: 32,
    label: "YONGIN",
    lat: 37.3025,
    lon: 127.1292,
    place: "용인",
    scope: "korea",
  },
};

export const FLIGHT_LEGS: readonly FlightLeg[] = [
  {
    cameraAlt: SF_CAMERA_ALTITUDE,
    durationSec: 3.1,
    from: "seoul",
    id: "seoul-sf",
    km: 9029,
    lateralOffset: 0.036,
    leadInRatio: 0.14,
    peakAltitude: 0.25,
    place: "샌프란시스코",
    returnAltitude: 0.185,
    roundTrip: true,
    scope: "global",
    to: "sf",
  },
  {
    cameraAlt: TOKYO_CAMERA_ALTITUDE,
    durationSec: 2.1,
    from: "seoul",
    id: "seoul-tokyo",
    km: 1154,
    lateralOffset: 0.013,
    leadInRatio: 0.1,
    peakAltitude: 0.092,
    place: "도쿄",
    returnAltitude: 0.064,
    roundTrip: true,
    scope: "global",
    to: "tokyo",
  },
  {
    cameraAlt: 0.42,
    durationSec: 0.92,
    from: "seoul",
    id: "seoul-jeju-1",
    km: 454,
    lateralOffset: 0.0074,
    leadInRatio: 0.45,
    peakAltitude: 0.028,
    place: "제주",
    returnAltitude: 0.018,
    roundTrip: true,
    scope: "korea",
    to: "jeju",
  },
  {
    cameraAlt: 0.415,
    durationSec: 0.5,
    from: "seoul",
    id: "seoul-jeju-2",
    km: 454,
    lateralOffset: -0.0068,
    leadInRatio: 0,
    peakAltitude: 0.025,
    place: "제주",
    returnAltitude: 0.016,
    roundTrip: true,
    scope: "korea",
    to: "jeju",
  },
  {
    cameraAlt: 0.37,
    durationSec: 0.44,
    from: "seoul",
    id: "seoul-yongin",
    km: 32,
    lateralOffset: 0.0024,
    leadInRatio: 0,
    peakAltitude: 0.01,
    place: "용인",
    returnAltitude: 0.0066,
    roundTrip: true,
    scope: "korea",
    to: "yongin",
  },
  {
    cameraAlt: 0.375,
    durationSec: 0.44,
    from: "seoul",
    id: "seoul-gapyeong",
    km: 55,
    lateralOffset: 0.0028,
    leadInRatio: 0,
    peakAltitude: 0.012,
    place: "가평",
    returnAltitude: 0.0078,
    roundTrip: true,
    scope: "korea",
    to: "gapyeong",
  },
  {
    cameraAlt: 0.415,
    durationSec: 0.5,
    from: "seoul",
    id: "seoul-haenam",
    km: 366,
    lateralOffset: 0.0064,
    leadInRatio: 0,
    peakAltitude: 0.024,
    place: "해남·광주",
    returnAltitude: 0.0155,
    roundTrip: true,
    scope: "korea",
    to: "haenam",
  },
  {
    cameraAlt: 0.385,
    durationSec: 0.4,
    from: "seoul",
    id: "seoul-daejeon",
    km: 140,
    lateralOffset: 0.0038,
    leadInRatio: 0,
    peakAltitude: 0.017,
    place: "대전",
    returnAltitude: 0,
    roundTrip: false,
    scope: "korea",
    to: "daejeon",
  },
  {
    cameraAlt: 0.385,
    durationSec: 0.54,
    from: "daejeon",
    id: "daejeon-seoul",
    km: 140,
    lateralOffset: -0.0046,
    leadInRatio: 0,
    peakAltitude: 0.019,
    place: "서울 상경",
    returnAltitude: 0.013,
    roundTrip: true,
    scope: "korea",
    to: "seoul",
  },
  {
    cameraAlt: 0.375,
    durationSec: 0.5,
    from: "daejeon",
    id: "daejeon-chungbuk",
    km: 86,
    lateralOffset: 0.0032,
    leadInRatio: 0,
    peakAltitude: 0.014,
    place: "충주·청주",
    returnAltitude: 0.0092,
    roundTrip: true,
    scope: "korea",
    to: "chungbuk",
  },
];

const LEG_START_TIMES: readonly number[] = (() => {
  const starts: number[] = [];
  let cursor = 0;
  for (const leg of FLIGHT_LEGS) {
    starts.push(cursor);
    cursor += leg.durationSec;
  }
  return starts;
})();

export const CYCLE_DURATION_SEC = FLIGHT_LEGS.reduce(
  (sum, leg) => sum + leg.durationSec,
  0
);

/* -------------------------------------------------------------------------- */
/* Pure Spherical & Choreography Math (exported for unit tests)               */
/* -------------------------------------------------------------------------- */

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) {
    return x >= edge1 ? 1 : 0;
  }
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

/** Fast energetic launch with smooth landing deceleration. */
function easeKineticArc(t: number): number {
  const x = clamp(t, 0, 1);
  const quad = 1 - (1 - x) * (1 - x);
  const cubic = easeInOutCubic(x);
  return lerp(cubic, quad, 0.45);
}

/**
 * Maps camera altitude (surface clearance above unit sphere) to `0..1`
 * East Asia high-resolution dot-matrix blend factor (`0` = global view,
 * `1` = close-up East Asia / Korea view).
 */
export function altitudeToZoomFactor(altitude: number): number {
  const logAlt = Math.log(Math.max(0.05, altitude));
  return smoothstep(LOG_DETAIL_START, LOG_DETAIL_END, logAlt);
}

function altitudeToLensStrength(altitude: number): number {
  const logAlt = Math.log(Math.max(0.05, altitude));
  return smoothstep(LOG_LENS_START, LOG_LENS_END, logAlt);
}

function altitudeToTiltWeight(altitude: number): number {
  const logAlt = Math.log(Math.max(0.05, altitude));
  return smoothstep(LOG_TILT_START, LOG_TILT_END, logAlt);
}

/**
 * Converts geographic latitude/longitude (degrees) into right-handed 3D
 * Cartesian coordinates on a sphere of `radius`.
 */
export function latLonToVector3(
  latDeg: number,
  lonDeg: number,
  radius = GLOBE_RADIUS,
  target = new THREE.Vector3()
): THREE.Vector3 {
  const phi = (90 - latDeg) * DEG_TO_RAD;
  const theta = (lonDeg + 180) * DEG_TO_RAD;
  const sinPhi = Math.sin(phi);
  return target.set(
    -radius * sinPhi * Math.cos(theta),
    radius * Math.cos(phi),
    radius * sinPhi * Math.sin(theta)
  );
}

/** Great-circle angular distance (radians) between two surface vectors. */
export function greatCircleAngle(a: THREE.Vector3, b: THREE.Vector3): number {
  const dot = clamp(a.clone().normalize().dot(b.clone().normalize()), -1, 1);
  return Math.acos(dot);
}

/**
 * Samples a point along the elevated great-circle arc from `start` to `end`
 * at normalized progress `t ∈ [0, 1]`. Optional `lateralOffset` shifts the
 * arc gently to the right of its travel vector so outbound & return lines
 * separate cleanly into a twin loop.
 */
export function sampleGreatCircleArc(
  start: THREE.Vector3,
  end: THREE.Vector3,
  t: number,
  peakAltitude: number,
  baseRadius = GLOBE_RADIUS,
  target = new THREE.Vector3(),
  lateralOffset = 0
): THREE.Vector3 {
  const u = clamp(t, 0, 1);
  const s = start.clone().normalize();
  const e = end.clone().normalize();
  const omega = Math.acos(clamp(s.dot(e), -1, 1));

  if (omega < 1e-5) {
    return target
      .copy(s)
      .multiplyScalar(baseRadius + peakAltitude * Math.sin(Math.PI * u));
  }

  const sinOmega = Math.sin(omega);
  const w0 = Math.sin((1 - u) * omega) / sinOmega;
  const w1 = Math.sin(u * omega) / sinOmega;
  const envelope = Math.sin(Math.PI * u);

  target.set(s.x * w0 + e.x * w1, s.y * w0 + e.y * w1, s.z * w0 + e.z * w1);

  if (lateralOffset !== 0) {
    const side = new THREE.Vector3().crossVectors(s, e);
    if (side.lengthSq() > 1e-10) {
      side.normalize();
      target.addScaledVector(side, lateralOffset * envelope).normalize();
    }
  }

  const radius = baseRadius + peakAltitude * envelope;
  return target.multiplyScalar(radius);
}

interface CameraGoal {
  readonly altitude: number;
  readonly focusLat: number;
  readonly focusLon: number;
  readonly lat: number;
  readonly lon: number;
}

function getLegBaseCamera(
  leg: FlightLeg,
  outboundProgress: number,
  returnProgress: number,
  cycleTimeSec: number
): CameraGoal {
  const motionSweep = outboundProgress - returnProgress * 0.85;
  const breezeLat = Math.sin(cycleTimeSec * 0.95) * 0.24;
  const breezeLon = Math.cos(cycleTimeSec * 0.72) * 0.34;

  if (leg.to === "sf") {
    const lat = 34.5 + motionSweep * 5.2 + breezeLat * 2.5;
    const lon = 166.5 + motionSweep * 23.5 + breezeLon * 2.8;
    const altitude =
      leg.cameraAlt - Math.sin(Math.PI * outboundProgress) * 0.26;
    return { altitude, focusLat: lat, focusLon: lon, lat, lon };
  }

  if (leg.to === "tokyo") {
    const lat = 35.4 - motionSweep * 0.9 + breezeLat * 1.4;
    const lon = 132.4 + motionSweep * 5.2 + breezeLon * 1.8;
    const altitude = leg.cameraAlt - Math.sin(Math.PI * outboundProgress) * 0.2;
    return { altitude, focusLat: lat, focusLon: lon, lat, lon };
  }

  // Domestic South Korea routes: keep Korea centered with lively active tracking
  // toward the current leg's midpoint + live traveling head!
  const fromPlace = GLOBE_PLACES[leg.from];
  const toPlace = GLOBE_PLACES[leg.to];
  const headT = returnProgress > 0 ? 1 - returnProgress : outboundProgress;
  const headLat = lerp(fromPlace.lat, toPlace.lat, headT);
  const headLon = lerp(fromPlace.lon, toPlace.lon, headT);
  const midLat = (fromPlace.lat + toPlace.lat) * 0.5;
  const midLon = (fromPlace.lon + toPlace.lon) * 0.5;

  const focusLat =
    lerp(KOREA_CENTER_LAT, lerp(midLat, headLat, 0.35), 0.34) + breezeLat;
  const focusLon =
    lerp(KOREA_CENTER_LON, lerp(midLon, headLon, 0.35), 0.34) + breezeLon;

  // Subtle live breathing dive during flight apex
  const breath = Math.sin(Math.PI * headT) * 0.028;
  return {
    altitude: leg.cameraAlt - breath,
    focusLat,
    focusLon,
    lat: focusLat,
    lon: focusLon,
  };
}

interface LegPhaseState {
  readonly direction: "outbound" | "return";
  readonly outboundProgress: number;
  readonly phase: RoutePhase;
  readonly returnProgress: number;
  readonly settleT: number;
  readonly turnaroundT: number;
}

function computeLegPhases(leg: FlightLeg, legT: number): LegPhaseState {
  if (leg.leadInRatio > 0 && legT < leg.leadInRatio) {
    return {
      direction: "outbound",
      outboundProgress: 0,
      phase: "lead-in",
      returnProgress: 0,
      settleT: 0,
      turnaroundT: 0,
    };
  }

  const activeT = clamp((legT - leg.leadInRatio) / (1 - leg.leadInRatio), 0, 1);

  if (!leg.roundTrip) {
    if (activeT < 0.72) {
      return {
        direction: "outbound",
        outboundProgress: easeKineticArc(activeT / 0.72),
        phase: "outbound",
        returnProgress: 0,
        settleT: 0,
        turnaroundT: 0,
      };
    }
    return {
      direction: "outbound",
      outboundProgress: 1,
      phase: "settle",
      returnProgress: 0,
      settleT: clamp((activeT - 0.72) / 0.28, 0, 1),
      turnaroundT: 0,
    };
  }

  if (activeT < 0.44) {
    return {
      direction: "outbound",
      outboundProgress: easeKineticArc(activeT / 0.44),
      phase: "outbound",
      returnProgress: 0,
      settleT: 0,
      turnaroundT: 0,
    };
  }
  if (activeT < 0.51) {
    return {
      direction: "outbound",
      outboundProgress: 1,
      phase: "turnaround",
      returnProgress: 0,
      settleT: 0,
      turnaroundT: clamp((activeT - 0.44) / 0.07, 0, 1),
    };
  }
  if (activeT < 0.94) {
    return {
      direction: "return",
      outboundProgress: 1,
      phase: "return",
      returnProgress: easeKineticArc((activeT - 0.51) / 0.43),
      settleT: 0,
      turnaroundT: 1,
    };
  }
  return {
    direction: "return",
    outboundProgress: 1,
    phase: "settle",
    returnProgress: 1,
    settleT: clamp((activeT - 0.94) / 0.06, 0, 1),
    turnaroundT: 1,
  };
}

/**
 * Evaluates the choreographed round-trip & East Asia zoom-in cycle at `elapsedSec`.
 */
export function sampleFlightCycle(elapsedSec: number): FlightSample {
  const wrapped =
    ((elapsedSec % CYCLE_DURATION_SEC) + CYCLE_DURATION_SEC) %
    CYCLE_DURATION_SEC;

  let cursor = 0;
  let legIndex = 0;
  let [leg] = FLIGHT_LEGS;

  for (let i = 0; i < FLIGHT_LEGS.length; i += 1) {
    const candidate = FLIGHT_LEGS[i];
    if (
      wrapped < cursor + candidate.durationSec ||
      i === FLIGHT_LEGS.length - 1
    ) {
      legIndex = i;
      leg = candidate;
      break;
    }
    cursor += candidate.durationSec;
  }

  const legT = clamp((wrapped - cursor) / leg.durationSec, 0, 1);
  const phases = computeLegPhases(leg, legT);
  const targetCam = getLegBaseCamera(
    leg,
    phases.outboundProgress,
    phases.returnProgress,
    wrapped
  );

  let {
    altitude: cameraAltitude,
    focusLat,
    focusLon,
    lat: cameraLat,
    lon: cameraLon,
  } = targetCam;

  if (leg.leadInRatio > 0 && legT < leg.leadInRatio) {
    const prevLeg =
      FLIGHT_LEGS[(legIndex - 1 + FLIGHT_LEGS.length) % FLIGHT_LEGS.length];
    const prevCam = getLegBaseCamera(
      prevLeg,
      1,
      prevLeg.roundTrip ? 1 : 0,
      wrapped
    );
    const blend = easeInOutCubic(legT / leg.leadInRatio);
    cameraLat = lerp(prevCam.lat, targetCam.lat, blend);
    cameraLon = lerp(prevCam.lon, targetCam.lon, blend);
    focusLat = lerp(prevCam.focusLat, targetCam.focusLat, blend);
    focusLon = lerp(prevCam.focusLon, targetCam.focusLon, blend);
    cameraAltitude = Math.exp(
      lerp(Math.log(prevCam.altitude), Math.log(targetCam.altitude), blend)
    );
  }

  return {
    cameraAltitude,
    cameraLat,
    cameraLon,
    direction: phases.direction,
    focusLat,
    focusLon,
    isReturn: phases.direction === "return",
    leg,
    legIndex,
    legT,
    outboundProgress: phases.outboundProgress,
    phase: phases.phase,
    returnProgress: phases.returnProgress,
    settleT: phases.settleT,
    turnaroundT: phases.turnaroundT,
    zoomFactor: altitudeToZoomFactor(cameraAltitude),
  };
}

/**
 * Projects a geographic coordinate onto a unit orthographic disk centered at
 * `(centerLatDeg, centerLonDeg)` for the reduced-motion / no-WebGL SVG view.
 */
export function projectOrthographic(
  latDeg: number,
  lonDeg: number,
  centerLatDeg: number,
  centerLonDeg: number
): {
  readonly visible: boolean;
  readonly x: number;
  readonly y: number;
  readonly z: number;
} {
  const lat = latDeg * DEG_TO_RAD;
  const lon = lonDeg * DEG_TO_RAD;
  const lat0 = centerLatDeg * DEG_TO_RAD;
  const lon0 = centerLonDeg * DEG_TO_RAD;
  const dLon = lon - lon0;

  const cosLat = Math.cos(lat);
  const sinLat = Math.sin(lat);
  const cosLat0 = Math.cos(lat0);
  const sinLat0 = Math.sin(lat0);

  const x = cosLat * Math.sin(dLon);
  const y = -(cosLat0 * sinLat - sinLat0 * cosLat * Math.cos(dLon));
  const z = sinLat0 * sinLat + cosLat0 * cosLat * Math.cos(dLon);

  return { visible: z >= 0, x, y, z };
}

function resolvePageTheme(): EffectiveTheme {
  if (typeof document === "undefined") {
    return "light";
  }
  const root = document.documentElement;
  if (root.classList.contains("dark")) {
    return "dark";
  }
  if (root.classList.contains("light")) {
    return "light";
  }
  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function"
  ) {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return "light";
}

function detectReducedMotion(): boolean {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function detectWebGLSupport(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!gl) {
      return false;
    }
    const lose = gl.getExtension("WEBGL_lose_context");
    lose?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/* -------------------------------------------------------------------------- */
/* Theme Palette & Shaders                                                    */
/* -------------------------------------------------------------------------- */

interface GlobePalette {
  readonly activeDotGlow: string;
  readonly atmosphereColor: string;
  readonly atmosphereIntensity: number;
  readonly beaconColor: string;
  readonly dotColor: string;
  readonly dotOpacity: number;
  readonly graticuleColor: string;
  readonly graticuleOpacity: number;
  readonly groundShadowColor: string;
  readonly groundShadowOpacity: number;
  readonly hubDotColor: string;
  readonly isDark: boolean;
  readonly koreaDotColor: string;
  readonly koreaDotOpacity: number;
  readonly neighborDotColor: string;
  readonly neighborDotOpacity: number;
  readonly outboundColor: string;
  readonly passiveArcColor: string;
  readonly passiveArcOpacity: number;
  readonly returnColor: string;
  readonly rimAccent: string;
  readonly rimHighlight: string;
  readonly rimIntensity: number;
  readonly rimPower: number;
  readonly shadowColor: string;
  readonly specStrength: number;
  readonly surfaceColor: string;
  readonly tipColor: string;
}

const PALETTES: Record<EffectiveTheme, GlobePalette> = {
  dark: {
    activeDotGlow: "#6bbaff",
    atmosphereColor: "#5aa0ff",
    atmosphereIntensity: 0.44,
    beaconColor: "#6bb4ff",
    dotColor: "#c8d6eb",
    dotOpacity: 0.74,
    graticuleColor: "#8b98b0",
    graticuleOpacity: 0.095,
    groundShadowColor: "#4f8fe6",
    groundShadowOpacity: 0.28,
    hubDotColor: "#ffffff",
    isDark: true,
    koreaDotColor: "#b4cce8",
    koreaDotOpacity: 0.78,
    neighborDotColor: "#7e95b5",
    neighborDotOpacity: 0.44,
    outboundColor: "#4ea0ff",
    passiveArcColor: "#7c8ea8",
    passiveArcOpacity: 0.24,
    returnColor: "#e8f2ff",
    rimAccent: "#4d9cff",
    rimHighlight: "#dbeafe",
    rimIntensity: 0.64,
    rimPower: 3.25,
    shadowColor: "#060609",
    specStrength: 0.1,
    surfaceColor: "#11131a",
    tipColor: "#ffffff",
  },
  light: {
    activeDotGlow: "#006af5",
    atmosphereColor: "#006af5",
    atmosphereIntensity: 0.18,
    beaconColor: "#006af5",
    dotColor: "#333944",
    dotOpacity: 0.44,
    graticuleColor: "#787c84",
    graticuleOpacity: 0.1,
    groundShadowColor: "#005ad6",
    groundShadowOpacity: 0.2,
    hubDotColor: "#111827",
    isDark: false,
    koreaDotColor: "#334155",
    koreaDotOpacity: 0.56,
    neighborDotColor: "#64748b",
    neighborDotOpacity: 0.3,
    outboundColor: "#006af5",
    passiveArcColor: "#8b929c",
    passiveArcOpacity: 0.26,
    returnColor: "#1e293b",
    rimAccent: "#006af5",
    rimHighlight: "#c7dffe",
    rimIntensity: 0.28,
    rimPower: 3.4,
    shadowColor: "#e8e7e4",
    specStrength: 0.08,
    surfaceColor: "#f8f8f6",
    tipColor: "#0046ad",
  },
};

const GLOBE_BODY_VERTEX = /* glsl */ `
  varying vec3 vViewNormal;
  varying vec3 vViewDir;

  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const GLOBE_BODY_FRAGMENT = /* glsl */ `
  uniform vec3 uSurfaceColor;
  uniform vec3 uShadowColor;
  uniform vec3 uRimAccent;
  uniform vec3 uRimHighlight;
  uniform float uRimIntensity;
  uniform float uRimPower;
  uniform float uSpecStrength;
  uniform vec2 uViewport;
  uniform float uLensStrength;
  uniform float uLensRadius;

  varying vec3 vViewNormal;
  varying vec3 vViewDir;

  void main() {
    float minDim = min(uViewport.x, uViewport.y);
    float radiusPx = max(1.0, minDim * uLensRadius);
    vec2 lensOffset = (gl_FragCoord.xy - 0.5 * uViewport) / radiusPx;
    float lensR2 = dot(lensOffset, lensOffset);
    float lensR = sqrt(lensR2);
    float pxFeather = 1.5 / radiusPx;
    float lensMask = mix(1.0, 1.0 - smoothstep(1.0 - pxFeather, 1.0 + pxFeather, lensR), uLensStrength);
    if (lensMask <= 0.004) {
      discard;
    }

    // Exact virtual 3D sphere normal inside the orbital lens so Fresnel rim
    // and spherical lighting match the real 3D Tokyo orb pixel-for-pixel.
    float lensZ = sqrt(max(0.0, 1.0 - min(lensR2, 1.0)));
    vec3 lensNormal = normalize(vec3(lensOffset, max(lensZ, 0.001)));

    vec3 N = normalize(mix(normalize(vViewNormal), lensNormal, uLensStrength));
    vec3 V = normalize(mix(normalize(vViewDir), vec3(0.0, 0.0, 1.0), uLensStrength));
    vec3 L = normalize(vec3(-0.34, 0.72, 0.56));
    vec3 H = normalize(L + V);

    float ndl = dot(N, L) * 0.5 + 0.5;
    vec3 base = mix(uShadowColor, uSurfaceColor, smoothstep(0.08, 0.94, ndl));

    float spec = pow(max(dot(N, H), 0.0), 26.0) * uSpecStrength;
    base += uRimHighlight * spec;

    float fresnel = pow(1.0 - max(dot(N, V), 0.0), uRimPower);
    vec3 rimCol = mix(uRimAccent, uRimHighlight, pow(fresnel, 1.65));
    vec3 finalColor = base + rimCol * fresnel * uRimIntensity;

    gl_FragColor = vec4(finalColor, lensMask);
  }
`;

const ATMOSPHERE_VERTEX = /* glsl */ `
  varying vec3 vViewNormal;
  varying vec3 vViewDir;

  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const ATMOSPHERE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;

  varying vec3 vViewNormal;
  varying vec3 vViewDir;

  void main() {
    if (uIntensity <= 0.004) {
      discard;
    }
    vec3 N = normalize(vViewNormal);
    vec3 V = normalize(vViewDir);
    float ndv = max(dot(-N, V), 0.0);
    float glow = pow(clamp(ndv / 0.43, 0.0, 1.0), 2.85);
    gl_FragColor = vec4(uColor, glow * uIntensity);
  }
`;

const LENS_HALO_VERTEX = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const LENS_HALO_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform vec2 uViewport;
  uniform float uLensRadius;

  void main() {
    if (uIntensity <= 0.004) {
      discard;
    }
    float minDim = min(uViewport.x, uViewport.y);
    float lensR = length(gl_FragCoord.xy - 0.5 * uViewport) / max(1.0, minDim * uLensRadius);
    if (lensR < 0.975 || lensR > 1.14) {
      discard;
    }
    float outer = 1.0 - smoothstep(0.995, 1.12, lensR);
    float inner = smoothstep(0.978, 1.002, lensR);
    float glow = pow(outer, 2.55) * inner;
    gl_FragColor = vec4(uColor, glow * uIntensity * 0.76);
  }
`;

const LENS_LINE_VERTEX = /* glsl */ `
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const LENS_LINE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform vec2 uViewport;
  uniform float uLensStrength;
  uniform float uLensRadius;

  void main() {
    if (uOpacity <= 0.004) {
      discard;
    }
    float minDim = min(uViewport.x, uViewport.y);
    float lensR = length(gl_FragCoord.xy - 0.5 * uViewport) / max(1.0, minDim * uLensRadius);
    float lensFade = mix(1.0, 1.0 - smoothstep(0.9, 0.995, lensR), uLensStrength);
    float alpha = uOpacity * lensFade;
    if (alpha <= 0.004) {
      discard;
    }
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const LAND_DOTS_VERTEX = /* glsl */ `
  uniform float uPointSize;
  uniform vec3 uActiveTipPos;
  uniform float uActiveTipPower;
  uniform float uTime;

  varying float vFacing;
  varying float vBoost;
  varying float vWave;

  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vec3 unitPos = normalize(position);
    vec3 viewNormal = normalize(normalMatrix * unitPos);
    vec3 viewDir = normalize(-mvPos.xyz);
    vFacing = dot(viewNormal, viewDir);

    float tipDist = distance(unitPos, uActiveTipPos);
    vBoost = exp(-pow(tipDist / 0.18, 2.0)) * uActiveTipPower;
    vWave = 0.92 + 0.08 * sin(uTime * 2.1 + unitPos.x * 7.5 + unitPos.y * 6.0);

    gl_PointSize = uPointSize * (1.0 + vBoost * 0.42) * (4.4 / max(-mvPos.z, 1.0));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const LAND_DOTS_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uGlowColor;
  uniform float uOpacity;
  uniform vec2 uViewport;
  uniform float uLensStrength;
  uniform float uLensRadius;

  varying float vFacing;
  varying float vBoost;
  varying float vWave;

  void main() {
    if (uOpacity <= 0.01) {
      discard;
    }
    float minDim = min(uViewport.x, uViewport.y);
    float lensR = length(gl_FragCoord.xy - 0.5 * uViewport) / max(1.0, minDim * uLensRadius);
    float lensFade = mix(1.0, 1.0 - smoothstep(0.9, 0.995, lensR), uLensStrength);

    float dist = length(gl_PointCoord - vec2(0.5));
    float circle = 1.0 - smoothstep(0.3, 0.5, dist);
    float limb = smoothstep(0.06, 0.44, vFacing);
    float alpha = circle * limb * lensFade * uOpacity * vWave * (1.0 + vBoost * 0.55);
    if (alpha < 0.02) {
      discard;
    }
    vec3 col = mix(uColor, uGlowColor, clamp(vBoost * 0.85, 0.0, 1.0));
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  }
`;

const EAST_ASIA_DOTS_VERTEX = /* glsl */ `
  attribute float aRegion;

  uniform float uPointSize;
  uniform vec3 uActiveTipPos;
  uniform float uActiveTipPower;
  uniform float uTime;

  varying float vRegion;
  varying float vBoost;
  varying float vWave;

  void main() {
    vRegion = aRegion;
    vec3 unitPos = normalize(position);
    float tipDist = distance(unitPos, uActiveTipPos);
    vBoost = exp(-pow(tipDist / 0.036, 2.0)) * uActiveTipPower;
    vWave = 0.93 + 0.07 * sin(uTime * 2.4 + unitPos.x * 55.0 + unitPos.y * 48.0);

    float regionScale = mix(0.86, 1.04, aRegion);
    gl_PointSize = uPointSize * regionScale * (1.0 + vBoost * 0.52);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const EAST_ASIA_DOTS_FRAGMENT = /* glsl */ `
  uniform vec3 uKoreaColor;
  uniform vec3 uNeighborColor;
  uniform vec3 uGlowColor;
  uniform float uKoreaOpacity;
  uniform float uNeighborOpacity;
  uniform float uMasterOpacity;
  uniform vec2 uViewport;
  uniform float uLensStrength;
  uniform float uLensRadius;

  varying float vRegion;
  varying float vBoost;
  varying float vWave;

  void main() {
    if (uMasterOpacity <= 0.01) {
      discard;
    }
    float minDim = min(uViewport.x, uViewport.y);
    float lensR = length(gl_FragCoord.xy - 0.5 * uViewport) / max(1.0, minDim * uLensRadius);
    float lensFade = mix(1.0, 1.0 - smoothstep(0.91, 0.995, lensR), uLensStrength);
    if (lensFade <= 0.01) {
      discard;
    }

    float dist = length(gl_PointCoord - vec2(0.5));
    float circle = 1.0 - smoothstep(0.3, 0.5, dist);
    vec3 baseCol = mix(uNeighborColor, uKoreaColor, vRegion);
    float baseAlpha = mix(uNeighborOpacity, uKoreaOpacity, vRegion);

    vec3 col = mix(baseCol, uGlowColor, clamp(vBoost * 0.92, 0.0, 1.0));
    float alpha = circle * lensFade * uMasterOpacity * baseAlpha * vWave * (1.0 + vBoost * 0.65);
    if (alpha < 0.02) {
      discard;
    }
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  }
`;

const SIMPLE_ARC_VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SIMPLE_ARC_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uTipColor;
  uniform float uProgress;
  uniform float uOpacity;
  uniform float uTipGlow;
  uniform float uTime;
  uniform float uPulseSpeed;
  uniform vec2 uViewport;
  uniform float uLensStrength;
  uniform float uLensRadius;

  varying vec2 vUv;

  void main() {
    float mask = 1.0 - smoothstep(uProgress - 0.014, uProgress + 0.006, vUv.x);
    if (mask <= 0.004 || uProgress <= 0.002 || uOpacity <= 0.004) {
      discard;
    }

    float minDim = min(uViewport.x, uViewport.y);
    float lensR = length(gl_FragCoord.xy - 0.5 * uViewport) / max(1.0, minDim * uLensRadius);
    float lensFade = mix(1.0, 1.0 - smoothstep(0.9, 1.0, lensR), uLensStrength);

    float along = clamp(vUv.x / max(uProgress, 0.001), 0.0, 1.0);
    float taper = mix(0.32, 1.0, pow(along, 0.72));

    // Kinetic flowing energy packets racing in direction of motion
    float packet = 0.5 + 0.5 * sin(vUv.x * 22.0 - uTime * uPulseSpeed);
    float shimmer = pow(packet, 2.6) * 0.42;

    // Bright crisp spearhead + glowing comet wake at leading edge
    float tip = exp(-pow((uProgress - vUv.x) * 11.5, 2.0)) * uTipGlow;

    vec3 color = mix(uColor, uTipColor, clamp(tip * 0.95 + shimmer * 0.5, 0.0, 1.0));
    float alpha = mask * lensFade * (taper + shimmer + tip * 0.58) * uOpacity;
    gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0));
  }
`;

const TIP_DOT_VERTEX = /* glsl */ `
  uniform float uPointSize;

  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = uPointSize;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const TIP_DOT_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uHaloColor;
  uniform float uOpacity;

  void main() {
    if (uOpacity <= 0.01) {
      discard;
    }
    float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
    float core = 1.0 - smoothstep(0.22, 0.44, d);
    float halo = exp(-d * d * 3.8) * 0.82;
    float alpha = clamp(core + halo, 0.0, 1.0) * uOpacity;
    if (alpha < 0.02) {
      discard;
    }
    vec3 col = mix(uHaloColor, uColor, clamp(core * 1.15, 0.0, 1.0));
    gl_FragColor = vec4(col, alpha);
  }
`;

/* -------------------------------------------------------------------------- */
/* Geometry Builders                                                          */
/* -------------------------------------------------------------------------- */

function buildGraticuleGeometry(radius: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const stepDeg = 4;

  for (let lat = -60; lat <= 60; lat += 30) {
    const prev = new THREE.Vector3();
    const curr = new THREE.Vector3();
    for (let lon = -180; lon < 180; lon += stepDeg) {
      latLonToVector3(lat, lon, radius, prev);
      latLonToVector3(lat, lon + stepDeg, radius, curr);
      positions.push(prev.x, prev.y, prev.z, curr.x, curr.y, curr.z);
    }
  }

  for (let lon = -180; lon < 180; lon += 30) {
    const prev = new THREE.Vector3();
    const curr = new THREE.Vector3();
    for (let lat = -84; lat < 84; lat += stepDeg) {
      latLonToVector3(lat, lon, radius, prev);
      latLonToVector3(lat + stepDeg, lon, radius, curr);
      positions.push(prev.x, prev.y, prev.z, curr.x, curr.y, curr.z);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );
  return geometry;
}

function buildEastAsiaGraticuleGeometry(radius: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const step = 0.5;

  for (let lat = 26; lat <= 46; lat += 2.5) {
    for (let lon = 114; lon < 142; lon += step) {
      latLonToVector3(lat, lon, radius, a);
      latLonToVector3(lat, lon + step, radius, b);
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }

  for (let lon = 115; lon <= 142.5; lon += 2.5) {
    for (let lat = 26; lat < 46; lat += step) {
      latLonToVector3(lat, lon, radius, a);
      latLonToVector3(lat + step, lon, radius, b);
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );
  return geometry;
}

function buildLandPointsGeometry(radius: number): THREE.BufferGeometry {
  const coords = getWorldLandCoords();
  const count = coords.length / 2;
  const positions = new Float32Array(count * 3);
  const v = new THREE.Vector3();

  for (let i = 0; i < count; i += 1) {
    latLonToVector3(coords[i * 2], coords[i * 2 + 1], radius, v);
    positions[i * 3] = v.x;
    positions[i * 3 + 1] = v.y;
    positions[i * 3 + 2] = v.z;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  return geometry;
}

function buildEastAsiaDotsGeometry(radius: number): THREE.BufferGeometry {
  const { koreaDots, neighborDots } = getEastAsiaDotData();
  const koreaCount = koreaDots.length / 2;
  const neighborCount = neighborDots.length / 2;
  const total = koreaCount + neighborCount;
  const positions = new Float32Array(total * 3);
  const regions = new Float32Array(total);
  const v = new THREE.Vector3();

  let write = 0;
  for (let i = 0; i < neighborCount; i += 1) {
    latLonToVector3(neighborDots[i * 2], neighborDots[i * 2 + 1], radius, v);
    positions[write * 3] = v.x;
    positions[write * 3 + 1] = v.y;
    positions[write * 3 + 2] = v.z;
    regions[write] = 0;
    write += 1;
  }

  for (let i = 0; i < koreaCount; i += 1) {
    latLonToVector3(koreaDots[i * 2], koreaDots[i * 2 + 1], radius, v);
    positions[write * 3] = v.x;
    positions[write * 3 + 1] = v.y;
    positions[write * 3 + 2] = v.z;
    regions[write] = 1;
    write += 1;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aRegion", new THREE.BufferAttribute(regions, 1));
  return geometry;
}

function buildArcCurve(
  from: GlobePlaceId,
  to: GlobePlaceId,
  peakAltitude: number,
  lateralOffset: number,
  baseRadius: number,
  segments = 68
): THREE.CatmullRomCurve3 {
  const start = latLonToVector3(
    GLOBE_PLACES[from].lat,
    GLOBE_PLACES[from].lon,
    GLOBE_RADIUS
  );
  const end = latLonToVector3(
    GLOBE_PLACES[to].lat,
    GLOBE_PLACES[to].lon,
    GLOBE_RADIUS
  );
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i += 1) {
    points.push(
      sampleGreatCircleArc(
        start,
        end,
        i / segments,
        peakAltitude,
        baseRadius,
        new THREE.Vector3(),
        lateralOffset
      )
    );
  }
  return new THREE.CatmullRomCurve3(points);
}

/* -------------------------------------------------------------------------- */
/* Scene Controller                                                           */
/* -------------------------------------------------------------------------- */

interface ActiveArcEntry {
  readonly endVec: THREE.Vector3;
  readonly groundMaterial: THREE.ShaderMaterial;
  readonly groundMesh: THREE.Mesh;
  readonly leg: FlightLeg;
  readonly legIndex: number;
  readonly outboundGlowMaterial: THREE.ShaderMaterial;
  readonly outboundGlowMesh: THREE.Mesh;
  readonly outboundMaterial: THREE.ShaderMaterial;
  readonly outboundMesh: THREE.Mesh;
  readonly returnGlowMaterial: THREE.ShaderMaterial | null;
  readonly returnGlowMesh: THREE.Mesh | null;
  readonly returnMaterial: THREE.ShaderMaterial | null;
  readonly returnMesh: THREE.Mesh | null;
  readonly startVec: THREE.Vector3;
}

interface SonarRingEntry {
  readonly material: THREE.MeshBasicMaterial;
  readonly mesh: THREE.Mesh;
  readonly phaseOffset: number;
}

interface GlobeSceneHandle {
  applyTheme: (theme: EffectiveTheme) => void;
  dispose: () => void;
  renderAt: (
    elapsedSec: number,
    shouldNotify: boolean,
    deltaSec?: number
  ) => void;
  resize: (width: number, height: number) => void;
}

interface ProjectedCallout {
  readonly opacity: number;
  readonly x: number;
  readonly y: number;
}

interface SharedLensUniforms {
  readonly uLensRadius: { value: number };
  readonly uLensStrength: { value: number };
  readonly uViewport: { value: THREE.Vector2 };
}

function createSimpleArcMaterial(
  colorHex: string,
  tipHex: string,
  lens: SharedLensUniforms,
  isKorea: boolean,
  additive = false
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthTest: !isKorea,
    depthWrite: false,
    fragmentShader: SIMPLE_ARC_FRAGMENT,
    transparent: true,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uLensRadius: lens.uLensRadius,
      uLensStrength: lens.uLensStrength,
      uOpacity: { value: 0 },
      uProgress: { value: 0 },
      uPulseSpeed: { value: 12.5 },
      uTime: { value: 0 },
      uTipColor: { value: new THREE.Color(tipHex) },
      uTipGlow: { value: 1 },
      uViewport: lens.uViewport,
    },
    vertexShader: SIMPLE_ARC_VERTEX,
  });
}

function buildPassiveRouteLines(
  scene: THREE.Scene,
  scope: RouteScope,
  colorHex: string,
  opacity: number,
  lens: SharedLensUniforms,
  disposables: { dispose: () => void }[]
): THREE.ShaderMaterial[] {
  const isKorea = scope === "korea";
  const baseRadius = GLOBE_RADIUS + (isKorea ? 0.0022 : 0.004);
  const materials: THREE.ShaderMaterial[] = [];

  for (const leg of FLIGHT_LEGS) {
    if (leg.scope !== scope) {
      continue;
    }
    const curve = buildArcCurve(
      leg.from,
      leg.to,
      leg.peakAltitude,
      leg.lateralOffset,
      baseRadius,
      56
    );
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(56));
    const mat = new THREE.ShaderMaterial({
      depthTest: !isKorea,
      depthWrite: false,
      fragmentShader: LENS_LINE_FRAGMENT,
      transparent: true,
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uLensRadius: lens.uLensRadius,
        uLensStrength: lens.uLensStrength,
        uOpacity: { value: opacity },
        uViewport: lens.uViewport,
      },
      vertexShader: LENS_LINE_VERTEX,
    });
    const line = new THREE.Line(geo, mat);
    line.renderOrder = 4;
    scene.add(line);
    materials.push(mat);
    disposables.push(geo, mat);
  }
  return materials;
}

function buildActiveArcEntries(
  scene: THREE.Scene,
  palette: GlobePalette,
  lens: SharedLensUniforms,
  disposables: { dispose: () => void }[]
): ActiveArcEntry[] {
  const entries: ActiveArcEntry[] = [];

  for (let legIndex = 0; legIndex < FLIGHT_LEGS.length; legIndex += 1) {
    const leg = FLIGHT_LEGS[legIndex];
    const isKorea = leg.scope === "korea";
    const baseRadius = GLOBE_RADIUS + (isKorea ? 0.0025 : 0.005);
    const tubeRadius = isKorea ? 0.000_82 : 0.0048;

    const outboundCurve = buildArcCurve(
      leg.from,
      leg.to,
      leg.peakAltitude,
      leg.lateralOffset,
      baseRadius,
      72
    );
    const outboundGeo = new THREE.TubeGeometry(
      outboundCurve,
      76,
      tubeRadius,
      6,
      false
    );
    const outboundMaterial = createSimpleArcMaterial(
      palette.outboundColor,
      palette.tipColor,
      lens,
      isKorea
    );
    const outboundMesh = new THREE.Mesh(outboundGeo, outboundMaterial);
    outboundMesh.visible = false;
    outboundMesh.renderOrder = 6;
    scene.add(outboundMesh);
    disposables.push(outboundGeo, outboundMaterial);

    const outboundGlowGeo = new THREE.TubeGeometry(
      outboundCurve,
      64,
      tubeRadius * 2.75,
      6,
      false
    );
    const outboundGlowMaterial = createSimpleArcMaterial(
      palette.outboundColor,
      palette.tipColor,
      lens,
      isKorea,
      palette.isDark
    );
    const outboundGlowMesh = new THREE.Mesh(
      outboundGlowGeo,
      outboundGlowMaterial
    );
    outboundGlowMesh.visible = false;
    outboundGlowMesh.renderOrder = 5;
    scene.add(outboundGlowMesh);
    disposables.push(outboundGlowGeo, outboundGlowMaterial);

    // Subtle surface ground-track shadow underneath the elevated 3D arc
    const groundCurve = buildArcCurve(
      leg.from,
      leg.to,
      0.0005,
      leg.lateralOffset * 0.45,
      GLOBE_RADIUS + 0.0018,
      56
    );
    const groundGeo = new THREE.TubeGeometry(
      groundCurve,
      56,
      tubeRadius * 0.55,
      5,
      false
    );
    const groundMaterial = createSimpleArcMaterial(
      palette.groundShadowColor,
      palette.groundShadowColor,
      lens,
      isKorea
    );
    const groundMesh = new THREE.Mesh(groundGeo, groundMaterial);
    groundMesh.visible = false;
    groundMesh.renderOrder = 4;
    scene.add(groundMesh);
    disposables.push(groundGeo, groundMaterial);

    let returnMesh: THREE.Mesh | null = null;
    let returnMaterial: THREE.ShaderMaterial | null = null;
    let returnGlowMesh: THREE.Mesh | null = null;
    let returnGlowMaterial: THREE.ShaderMaterial | null = null;
    if (leg.roundTrip) {
      const returnCurve = buildArcCurve(
        leg.to,
        leg.from,
        leg.returnAltitude,
        leg.lateralOffset,
        baseRadius,
        72
      );
      const returnGeo = new THREE.TubeGeometry(
        returnCurve,
        76,
        tubeRadius * 0.9,
        6,
        false
      );
      returnMaterial = createSimpleArcMaterial(
        palette.returnColor,
        palette.tipColor,
        lens,
        isKorea
      );
      returnMesh = new THREE.Mesh(returnGeo, returnMaterial);
      returnMesh.visible = false;
      returnMesh.renderOrder = 6;
      scene.add(returnMesh);
      disposables.push(returnGeo, returnMaterial);

      const returnGlowGeo = new THREE.TubeGeometry(
        returnCurve,
        64,
        tubeRadius * 2.35,
        6,
        false
      );
      returnGlowMaterial = createSimpleArcMaterial(
        palette.outboundColor,
        palette.tipColor,
        lens,
        isKorea,
        palette.isDark
      );
      returnGlowMesh = new THREE.Mesh(returnGlowGeo, returnGlowMaterial);
      returnGlowMesh.visible = false;
      returnGlowMesh.renderOrder = 5;
      scene.add(returnGlowMesh);
      disposables.push(returnGlowGeo, returnGlowMaterial);
    }

    entries.push({
      endVec: latLonToVector3(
        GLOBE_PLACES[leg.to].lat,
        GLOBE_PLACES[leg.to].lon,
        GLOBE_RADIUS
      ),
      groundMaterial,
      groundMesh,
      leg,
      legIndex,
      outboundGlowMaterial,
      outboundGlowMesh,
      outboundMaterial,
      outboundMesh,
      returnGlowMaterial,
      returnGlowMesh,
      returnMaterial,
      returnMesh,
      startVec: latLonToVector3(
        GLOBE_PLACES[leg.from].lat,
        GLOBE_PLACES[leg.from].lon,
        GLOBE_RADIUS
      ),
    });
  }

  return entries;
}

function collectCalloutElements(
  labelsRoot: HTMLElement | null
): Map<GlobePlaceId, HTMLElement> {
  const map = new Map<GlobePlaceId, HTMLElement>();
  if (!labelsRoot) {
    return map;
  }
  for (const id of CALLOUT_PLACE_IDS) {
    const el = labelsRoot.querySelector<HTMLElement>(`[data-place="${id}"]`);
    if (el) {
      map.set(id, el);
    }
  }
  return map;
}

function applyCalloutDom(
  el: HTMLElement,
  id: GlobePlaceId,
  projected: ProjectedCallout,
  activeTarget: GlobePlaceId,
  activeOrigin: GlobePlaceId,
  isKoreaMode: boolean,
  scopeAlpha: number,
  seoulScreen: ProjectedCallout | undefined,
  viewportWidth: number,
  viewportHeight: number
): void {
  const isActiveEndpoint = id === activeTarget || id === activeOrigin;
  const inactiveEmphasis = isKoreaMode ? 0.5 : 0.72;
  const emphasis = isActiveEndpoint ? 1 : inactiveEmphasis;
  const opacity = projected.opacity * scopeAlpha * emphasis;
  if (opacity < 0.02) {
    el.style.opacity = "0";
    el.dataset.active = "false";
    el.dataset.compact = "false";
    return;
  }

  const anchorMap = isKoreaMode
    ? KOREA_CALLOUT_ANCHORS
    : GLOBAL_CALLOUT_ANCHORS;
  const baseAnchor = anchorMap[id] ?? { alignRight: false, dx: 10, dy: 0 };
  const elWidth = el.offsetWidth || 88;
  const padX = 8;

  let { alignRight, dx, dy } = baseAnchor;
  if (
    !isKoreaMode &&
    id === "sf" &&
    viewportWidth - projected.x >= elWidth + 18
  ) {
    alignRight = false;
    dx = 10;
    dy = 10;
  }

  const minX = alignRight
    ? Math.min(viewportWidth - padX, elWidth + padX)
    : padX;
  const maxX = alignRight
    ? viewportWidth - padX
    : Math.max(padX, viewportWidth - elWidth - padX);
  const clampedX = clamp(projected.x + dx, minX, maxX);
  let clampedY = clamp(projected.y + dy, 12, viewportHeight - 12);

  if (
    !isKoreaMode &&
    id === "tokyo" &&
    seoulScreen &&
    seoulScreen.opacity > 0.1 &&
    Math.abs(clampedY - (seoulScreen.y - 8)) < 18
  ) {
    clampedY = clamp(seoulScreen.y + 18, 12, viewportHeight - 12);
  }

  el.style.opacity = opacity.toFixed(3);
  el.style.transform = alignRight
    ? `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0) translate(-100%, -50%)`
    : `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0) translate(0, -50%)`;
  el.dataset.active = id === activeTarget ? "true" : "false";
  el.dataset.compact = isKoreaMode && !isActiveEndpoint ? "true" : "false";
}

function computeOutboundDim(sample: FlightSample): number {
  if (sample.phase === "return") {
    return lerp(0.84, 0.54, sample.returnProgress);
  }
  if (sample.phase === "settle") {
    return sample.leg.roundTrip
      ? lerp(0.54, 0.28, sample.settleT)
      : lerp(0.92, 0.42, sample.settleT);
  }
  return 0.96;
}

function computeDestBoost(sample: FlightSample): number {
  if (sample.phase === "turnaround") {
    return 1.35;
  }
  if (sample.phase === "outbound" && sample.outboundProgress > 0.72) {
    return 1.15;
  }
  if (sample.phase === "settle") {
    return 1.1;
  }
  return 0.7;
}

function computeAfterglowOpacity(
  entry: ActiveArcEntry,
  sample: FlightSample,
  wrappedSec: number
): number {
  if (entry.legIndex === sample.legIndex) {
    return 0;
  }
  const legEnd = LEG_START_TIMES[entry.legIndex] + entry.leg.durationSec;
  let elapsedSinceEnd = wrappedSec - legEnd;
  if (elapsedSinceEnd < 0) {
    elapsedSinceEnd += CYCLE_DURATION_SEC;
  }
  const decaySec = entry.leg.scope === "korea" ? 3.6 : 2.8;
  if (elapsedSinceEnd <= 0 || elapsedSinceEnd >= decaySec) {
    return 0;
  }
  const remain = 1 - elapsedSinceEnd / decaySec;
  return remain * remain * 0.58;
}

function resolvePlaceScopeAlpha(
  scope: GlobePlace["scope"],
  globeAlpha: number,
  koreaAlpha: number
): number {
  if (scope === "both") {
    return 1;
  }
  return scope === "korea" ? koreaAlpha : globeAlpha;
}

interface CityDotRecord {
  readonly baseScale: number;
  readonly mesh: THREE.Mesh;
  readonly placeId: GlobePlaceId;
}

function addCityDotMesh(
  group: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  normal: THREE.Vector3,
  zAxis: THREE.Vector3,
  surfaceOffset: number,
  placeId: GlobePlaceId,
  records: CityDotRecord[]
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(normal).multiplyScalar(GLOBE_RADIUS + surfaceOffset);
  mesh.quaternion.setFromUnitVectors(zAxis, normal);
  mesh.renderOrder = 5;
  group.add(mesh);
  records.push({ baseScale: 1, mesh, placeId });
}

function buildCityDotsLayer(
  scene: THREE.Scene,
  palette: GlobePalette,
  zAxis: THREE.Vector3,
  disposables: { dispose: () => void }[]
) {
  const placeSurfaceNormals = new Map<GlobePlaceId, THREE.Vector3>();
  const placeSurfacePositions = new Map<GlobePlaceId, THREE.Vector3>();
  const globalRecords: CityDotRecord[] = [];
  const koreaRecords: CityDotRecord[] = [];

  const globalDotGeo = new THREE.CircleGeometry(0.0105, 18);
  const globalHubDotGeo = new THREE.CircleGeometry(0.0135, 18);
  const globalDotMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(palette.beaconColor),
    depthWrite: false,
    opacity: 1,
    side: THREE.DoubleSide,
    transparent: true,
  });
  const globalHubDotMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(palette.hubDotColor),
    depthWrite: false,
    opacity: 1,
    side: THREE.DoubleSide,
    transparent: true,
  });

  const koreaDotGeo = new THREE.CircleGeometry(0.001_45, 18);
  const koreaHubDotGeo = new THREE.CircleGeometry(0.001_85, 18);
  const koreaDotMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(palette.beaconColor),
    depthTest: false,
    depthWrite: false,
    opacity: 0,
    side: THREE.DoubleSide,
    transparent: true,
  });
  const koreaHubDotMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(palette.hubDotColor),
    depthTest: false,
    depthWrite: false,
    opacity: 0,
    side: THREE.DoubleSide,
    transparent: true,
  });
  disposables.push(
    globalDotGeo,
    globalHubDotGeo,
    globalDotMat,
    globalHubDotMat,
    koreaDotGeo,
    koreaHubDotGeo,
    koreaDotMat,
    koreaHubDotMat
  );

  const globalDotsGroup = new THREE.Group();
  const koreaDotsGroup = new THREE.Group();
  koreaDotsGroup.visible = false;
  scene.add(globalDotsGroup, koreaDotsGroup);

  for (const place of Object.values(GLOBE_PLACES)) {
    const normal = latLonToVector3(place.lat, place.lon, 1).normalize();
    placeSurfaceNormals.set(place.id, normal);
    placeSurfacePositions.set(
      place.id,
      normal.clone().multiplyScalar(GLOBE_RADIUS + 0.003)
    );

    if (place.scope !== "korea") {
      addCityDotMesh(
        globalDotsGroup,
        place.isHub ? globalHubDotGeo : globalDotGeo,
        place.isHub ? globalHubDotMat : globalDotMat,
        normal,
        zAxis,
        0.006,
        place.id,
        globalRecords
      );
    }

    if (place.scope !== "global") {
      const emphasized = Boolean(place.isHub || place.isMove);
      addCityDotMesh(
        koreaDotsGroup,
        emphasized ? koreaHubDotGeo : koreaDotGeo,
        emphasized ? koreaHubDotMat : koreaDotMat,
        normal,
        zAxis,
        0.0028,
        place.id,
        koreaRecords
      );
    }
  }

  return {
    globalDotMat,
    globalDotsGroup,
    globalHubDotMat,
    globalRecords,
    koreaDotMat,
    koreaDotsGroup,
    koreaHubDotMat,
    koreaRecords,
    placeSurfaceNormals,
    placeSurfacePositions,
  };
}

function updateCityDotPop(
  records: readonly CityDotRecord[],
  activeFrom: GlobePlaceId,
  activeTo: GlobePlaceId,
  popFrom: number,
  popTo: number
) {
  for (const rec of records) {
    let scale = rec.baseScale;
    if (rec.placeId === activeFrom) {
      scale *= 1 + popFrom * 0.45;
    } else if (rec.placeId === activeTo) {
      scale *= 1 + popTo * 0.55;
    }
    rec.mesh.scale.setScalar(scale);
  }
}

function syncCurrentArcEntry(
  entry: ActiveArcEntry,
  sample: FlightSample,
  scopeVisibility: number,
  groundShadowOpacity: number,
  glowFactor: number
): void {
  const isKorea = entry.leg.scope === "korea";
  const pulseOut = isKorea ? 22.0 : 13.5;
  const pulseRet = isKorea ? 23.0 : 14.0;

  const outOpacity = computeOutboundDim(sample) * scopeVisibility;
  const showOut = sample.outboundProgress > 0.002 && outOpacity > 0.01;
  entry.outboundMesh.visible = showOut;
  entry.outboundMaterial.uniforms.uProgress.value = sample.outboundProgress;
  entry.outboundMaterial.uniforms.uOpacity.value = outOpacity;
  entry.outboundMaterial.uniforms.uPulseSpeed.value = pulseOut;
  entry.outboundMaterial.uniforms.uTipGlow.value =
    sample.phase === "outbound" ? 1.35 : 0.3;

  entry.outboundGlowMesh.visible = showOut;
  entry.outboundGlowMaterial.uniforms.uProgress.value = sample.outboundProgress;
  entry.outboundGlowMaterial.uniforms.uOpacity.value = outOpacity * glowFactor;
  entry.outboundGlowMaterial.uniforms.uPulseSpeed.value = pulseOut;
  entry.outboundGlowMaterial.uniforms.uTipGlow.value =
    sample.phase === "outbound" ? 1.4 : 0.25;

  const groundOp = groundShadowOpacity * outOpacity;
  entry.groundMesh.visible = sample.outboundProgress > 0.002 && groundOp > 0.01;
  entry.groundMaterial.uniforms.uProgress.value = sample.outboundProgress;
  entry.groundMaterial.uniforms.uOpacity.value = groundOp;
  entry.groundMaterial.uniforms.uTipGlow.value = 0;

  if (!(entry.returnMesh && entry.returnMaterial)) {
    return;
  }

  const retOpacity =
    (sample.phase === "settle" ? lerp(0.98, 0.42, sample.settleT) : 0.98) *
    scopeVisibility;
  const showRet = sample.returnProgress > 0.002 && retOpacity > 0.01;
  entry.returnMesh.visible = showRet;
  entry.returnMaterial.uniforms.uProgress.value = sample.returnProgress;
  entry.returnMaterial.uniforms.uOpacity.value = retOpacity;
  entry.returnMaterial.uniforms.uPulseSpeed.value = pulseRet;
  entry.returnMaterial.uniforms.uTipGlow.value =
    sample.phase === "return" ? 1.35 : 0.25;

  if (entry.returnGlowMesh && entry.returnGlowMaterial) {
    entry.returnGlowMesh.visible = showRet;
    entry.returnGlowMaterial.uniforms.uProgress.value = sample.returnProgress;
    entry.returnGlowMaterial.uniforms.uOpacity.value =
      retOpacity * glowFactor * 0.72;
    entry.returnGlowMaterial.uniforms.uPulseSpeed.value = pulseRet;
    entry.returnGlowMaterial.uniforms.uTipGlow.value =
      sample.phase === "return" ? 1.4 : 0.2;
  }
}

function syncAfterglowArcEntry(
  entry: ActiveArcEntry,
  afterglow: number,
  glowFactor: number
): void {
  entry.groundMesh.visible = false;
  const visible = afterglow > 0.015;
  entry.outboundMesh.visible = visible;
  entry.outboundGlowMesh.visible = visible;
  if (visible) {
    entry.outboundMaterial.uniforms.uProgress.value = 1;
    entry.outboundMaterial.uniforms.uOpacity.value = afterglow;
    entry.outboundMaterial.uniforms.uPulseSpeed.value = 5.5;
    entry.outboundMaterial.uniforms.uTipGlow.value = 0;

    entry.outboundGlowMaterial.uniforms.uProgress.value = 1;
    entry.outboundGlowMaterial.uniforms.uOpacity.value =
      afterglow * glowFactor * 0.65;
    entry.outboundGlowMaterial.uniforms.uPulseSpeed.value = 5.5;
    entry.outboundGlowMaterial.uniforms.uTipGlow.value = 0;
  }

  if (!(entry.returnMesh && entry.returnMaterial)) {
    return;
  }
  entry.returnMesh.visible = visible;
  if (entry.returnGlowMesh) {
    entry.returnGlowMesh.visible = false;
  }
  if (visible) {
    entry.returnMaterial.uniforms.uProgress.value = 1;
    entry.returnMaterial.uniforms.uOpacity.value = afterglow * 0.88;
    entry.returnMaterial.uniforms.uPulseSpeed.value = 5.5;
    entry.returnMaterial.uniforms.uTipGlow.value = 0;
  }
}

function syncActiveArcsState(
  activeArcs: readonly ActiveArcEntry[],
  sample: FlightSample,
  globeAlpha: number,
  koreaAlpha: number,
  elapsedSec: number,
  groundShadowOpacity: number,
  isDark: boolean
): void {
  const wrappedSec =
    ((elapsedSec % CYCLE_DURATION_SEC) + CYCLE_DURATION_SEC) %
    CYCLE_DURATION_SEC;
  const glowFactor = isDark ? 0.34 : 0.16;

  for (const entry of activeArcs) {
    const scopeVisibility =
      entry.leg.scope === "korea" ? koreaAlpha : globeAlpha;

    entry.outboundMaterial.uniforms.uTime.value = elapsedSec;
    entry.outboundGlowMaterial.uniforms.uTime.value = elapsedSec;
    entry.groundMaterial.uniforms.uTime.value = elapsedSec;
    if (entry.returnMaterial) {
      entry.returnMaterial.uniforms.uTime.value = elapsedSec;
    }
    if (entry.returnGlowMaterial) {
      entry.returnGlowMaterial.uniforms.uTime.value = elapsedSec;
    }

    if (entry.legIndex === sample.legIndex) {
      syncCurrentArcEntry(
        entry,
        sample,
        scopeVisibility,
        groundShadowOpacity,
        glowFactor
      );
      continue;
    }

    const afterglow =
      computeAfterglowOpacity(entry, sample, wrappedSec) * scopeVisibility;
    syncAfterglowArcEntry(entry, afterglow, glowFactor);
  }
}

function syncTipDot(
  activeEntry: ActiveArcEntry | undefined,
  sample: FlightSample,
  globeAlpha: number,
  koreaAlpha: number,
  scratchTip: THREE.Vector3,
  tipPos: Float32Array,
  tipGeo: THREE.BufferGeometry,
  tipMat: THREE.ShaderMaterial,
  tipPoint: THREE.Points,
  activeTipUniform: THREE.Vector3
): number {
  const showTip =
    activeEntry !== undefined &&
    (sample.phase === "outbound" || sample.phase === "return");
  if (!(showTip && activeEntry)) {
    tipPoint.visible = false;
    return 0;
  }

  const isReturn = sample.phase === "return";
  const isKorea = activeEntry.leg.scope === "korea";
  const baseRadius = GLOBE_RADIUS + (isKorea ? 0.0025 : 0.005);
  const scopeVisibility = isKorea ? koreaAlpha : globeAlpha;

  sampleGreatCircleArc(
    isReturn ? activeEntry.endVec : activeEntry.startVec,
    isReturn ? activeEntry.startVec : activeEntry.endVec,
    isReturn ? sample.returnProgress : sample.outboundProgress,
    isReturn ? activeEntry.leg.returnAltitude : activeEntry.leg.peakAltitude,
    baseRadius,
    scratchTip,
    activeEntry.leg.lateralOffset
  );

  tipPos[0] = scratchTip.x;
  tipPos[1] = scratchTip.y;
  tipPos[2] = scratchTip.z;
  (tipGeo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;

  activeTipUniform.copy(scratchTip).normalize();
  tipMat.uniforms.uOpacity.value = 0.98 * scopeVisibility;
  tipPoint.visible = scopeVisibility > 0.02;
  return scopeVisibility;
}

function buildOrbitalBackdrop(
  scene: THREE.Scene,
  palette: GlobePalette,
  lens: SharedLensUniforms,
  disposables: { dispose: () => void }[]
) {
  // 0. Screen-aligned outer halo ring when zoomed inside circular orbital lens
  const lensHaloGeo = new THREE.PlaneGeometry(2, 2);
  const lensHaloMat = new THREE.ShaderMaterial({
    blending: palette.isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthTest: false,
    depthWrite: false,
    fragmentShader: LENS_HALO_FRAGMENT,
    transparent: true,
    uniforms: {
      uColor: { value: new THREE.Color(palette.atmosphereColor) },
      uIntensity: { value: 0 },
      uLensRadius: lens.uLensRadius,
      uViewport: lens.uViewport,
    },
    vertexShader: LENS_HALO_VERTEX,
  });
  const lensHaloMesh = new THREE.Mesh(lensHaloGeo, lensHaloMat);
  lensHaloMesh.frustumCulled = false;
  lensHaloMesh.renderOrder = 0;
  lensHaloMesh.visible = false;
  scene.add(lensHaloMesh);
  disposables.push(lensHaloGeo, lensHaloMat);

  // 1. Matte obsidian / alabaster 3D globe sphere with circular lens Fresnel rim
  const globeGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 96, 96);
  const globeMat = new THREE.ShaderMaterial({
    depthWrite: true,
    fragmentShader: GLOBE_BODY_FRAGMENT,
    transparent: true,
    uniforms: {
      uLensRadius: lens.uLensRadius,
      uLensStrength: lens.uLensStrength,
      uRimAccent: { value: new THREE.Color(palette.rimAccent) },
      uRimHighlight: { value: new THREE.Color(palette.rimHighlight) },
      uRimIntensity: { value: palette.rimIntensity },
      uRimPower: { value: palette.rimPower },
      uShadowColor: { value: new THREE.Color(palette.shadowColor) },
      uSpecStrength: { value: palette.specStrength },
      uSurfaceColor: { value: new THREE.Color(palette.surfaceColor) },
      uViewport: lens.uViewport,
    },
    vertexShader: GLOBE_BODY_VERTEX,
  });
  const globeMesh = new THREE.Mesh(globeGeo, globeMat);
  globeMesh.renderOrder = 1;
  scene.add(globeMesh);
  disposables.push(globeGeo, globeMat);

  // 2. Real 3D atmospheric outer halo (fades seamlessly into lensHaloMesh on dive)
  const atmoGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.1, 64, 64);
  const atmoMat = new THREE.ShaderMaterial({
    blending: palette.isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: false,
    fragmentShader: ATMOSPHERE_FRAGMENT,
    side: THREE.BackSide,
    transparent: true,
    uniforms: {
      uColor: { value: new THREE.Color(palette.atmosphereColor) },
      uIntensity: { value: palette.atmosphereIntensity },
    },
    vertexShader: ATMOSPHERE_VERTEX,
  });
  const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
  atmoMesh.renderOrder = 0;
  scene.add(atmoMesh);
  disposables.push(atmoGeo, atmoMat);

  // 3. Global 30° & Regional East Asia 2.5° architectural graticules
  const globalGratGeo = buildGraticuleGeometry(GLOBE_RADIUS + 0.0016);
  const globalGratMat = new THREE.ShaderMaterial({
    depthWrite: false,
    fragmentShader: LENS_LINE_FRAGMENT,
    transparent: true,
    uniforms: {
      uColor: { value: new THREE.Color(palette.graticuleColor) },
      uLensRadius: lens.uLensRadius,
      uLensStrength: lens.uLensStrength,
      uOpacity: { value: palette.graticuleOpacity },
      uViewport: lens.uViewport,
    },
    vertexShader: LENS_LINE_VERTEX,
  });
  const globalGratLines = new THREE.LineSegments(globalGratGeo, globalGratMat);
  globalGratLines.renderOrder = 2;
  scene.add(globalGratLines);
  disposables.push(globalGratGeo, globalGratMat);

  const eastAsiaGratGeo = buildEastAsiaGraticuleGeometry(GLOBE_RADIUS + 0.0014);
  const eastAsiaGratMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    fragmentShader: LENS_LINE_FRAGMENT,
    transparent: true,
    uniforms: {
      uColor: { value: new THREE.Color(palette.graticuleColor) },
      uLensRadius: lens.uLensRadius,
      uLensStrength: lens.uLensStrength,
      uOpacity: { value: 0 },
      uViewport: lens.uViewport,
    },
    vertexShader: LENS_LINE_VERTEX,
  });
  const eastAsiaGratLines = new THREE.LineSegments(
    eastAsiaGratGeo,
    eastAsiaGratMat
  );
  eastAsiaGratLines.renderOrder = 2;
  eastAsiaGratLines.visible = false;
  scene.add(eastAsiaGratLines);
  disposables.push(eastAsiaGratGeo, eastAsiaGratMat);

  return {
    atmoMat,
    atmoMesh,
    eastAsiaGratLines,
    eastAsiaGratMat,
    globeMat,
    globalGratLines,
    globalGratMat,
    lensHaloMat,
    lensHaloMesh,
  };
}

function buildDotMatrixLayers(
  scene: THREE.Scene,
  palette: GlobePalette,
  lens: SharedLensUniforms,
  activeTipUniform: THREE.Vector3,
  disposables: { dispose: () => void }[]
) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  // Global Fibonacci dot-matrix continents
  const landGeo = buildLandPointsGeometry(GLOBE_RADIUS + 0.004);
  const landMat = new THREE.ShaderMaterial({
    depthWrite: false,
    fragmentShader: LAND_DOTS_FRAGMENT,
    transparent: true,
    uniforms: {
      uActiveTipPos: { value: activeTipUniform },
      uActiveTipPower: { value: 0 },
      uColor: { value: new THREE.Color(palette.dotColor) },
      uGlowColor: { value: new THREE.Color(palette.activeDotGlow) },
      uLensRadius: lens.uLensRadius,
      uLensStrength: lens.uLensStrength,
      uOpacity: { value: palette.dotOpacity },
      uPointSize: { value: 3.1 * dpr },
      uTime: { value: 0 },
      uViewport: lens.uViewport,
    },
    vertexShader: LAND_DOTS_VERTEX,
  });
  const landPoints = new THREE.Points(landGeo, landMat);
  landPoints.renderOrder = 3;
  scene.add(landPoints);
  disposables.push(landGeo, landMat);

  // High-resolution continuous East Asia dot-matrix (Korea + NK + China + Japan)
  const eastAsiaGeo = buildEastAsiaDotsGeometry(GLOBE_RADIUS + 0.0022);
  const eastAsiaMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    fragmentShader: EAST_ASIA_DOTS_FRAGMENT,
    transparent: true,
    uniforms: {
      uActiveTipPos: { value: activeTipUniform },
      uActiveTipPower: { value: 0 },
      uGlowColor: { value: new THREE.Color(palette.activeDotGlow) },
      uKoreaColor: { value: new THREE.Color(palette.koreaDotColor) },
      uKoreaOpacity: { value: palette.koreaDotOpacity },
      uLensRadius: lens.uLensRadius,
      uLensStrength: lens.uLensStrength,
      uMasterOpacity: { value: 0 },
      uNeighborColor: { value: new THREE.Color(palette.neighborDotColor) },
      uNeighborOpacity: { value: palette.neighborDotOpacity },
      uPointSize: { value: 3.1 * dpr },
      uTime: { value: 0 },
      uViewport: lens.uViewport,
    },
    vertexShader: EAST_ASIA_DOTS_VERTEX,
  });
  const eastAsiaPoints = new THREE.Points(eastAsiaGeo, eastAsiaMat);
  eastAsiaPoints.renderOrder = 3;
  eastAsiaPoints.visible = false;
  scene.add(eastAsiaPoints);
  disposables.push(eastAsiaGeo, eastAsiaMat);

  return { eastAsiaMat, eastAsiaPoints, landMat, landPoints };
}

function createGlobeScene(
  host: HTMLElement,
  labelsRoot: HTMLElement | null,
  onLegChange: (leg: FlightLeg) => void,
  initialTheme: EffectiveTheme
): GlobeSceneHandle | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
  } catch {
    return null;
  }

  renderer.setClearColor(0x00_00_00, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.02, 20);
  const calloutElements = collectCalloutElements(labelsRoot);

  let currentPalette = PALETTES[initialTheme];
  const disposables: { dispose: () => void }[] = [];

  const lensUniforms: SharedLensUniforms = {
    uLensRadius: { value: LENS_RADIUS_FRAC },
    uLensStrength: { value: 0 },
    uViewport: { value: new THREE.Vector2(1, 1) },
  };
  const activeTipUniform = new THREE.Vector3(0, 1, 0);

  const {
    atmoMat,
    atmoMesh,
    eastAsiaGratLines,
    eastAsiaGratMat,
    globeMat,
    globalGratLines,
    globalGratMat,
    lensHaloMat,
    lensHaloMesh,
  } = buildOrbitalBackdrop(scene, currentPalette, lensUniforms, disposables);

  const { eastAsiaMat, eastAsiaPoints, landMat, landPoints } =
    buildDotMatrixLayers(
      scene,
      currentPalette,
      lensUniforms,
      activeTipUniform,
      disposables
    );

  // Resting hairline routes & active kinetic round-trip lines
  const globalPassiveMats = buildPassiveRouteLines(
    scene,
    "global",
    currentPalette.passiveArcColor,
    currentPalette.passiveArcOpacity,
    lensUniforms,
    disposables
  );
  const koreaPassiveMats = buildPassiveRouteLines(
    scene,
    "korea",
    currentPalette.passiveArcColor,
    0,
    lensUniforms,
    disposables
  );
  const activeArcs = buildActiveArcEntries(
    scene,
    currentPalette,
    lensUniforms,
    disposables
  );

  // Crisp glowing leading pinpoint bead
  const tipGeo = new THREE.BufferGeometry();
  const tipPos = new Float32Array(3);
  tipGeo.setAttribute("position", new THREE.BufferAttribute(tipPos, 3));
  const tipMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    fragmentShader: TIP_DOT_FRAGMENT,
    transparent: true,
    uniforms: {
      uColor: { value: new THREE.Color(currentPalette.tipColor) },
      uHaloColor: { value: new THREE.Color(currentPalette.outboundColor) },
      uOpacity: { value: 0 },
      uPointSize: { value: 11 * Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: TIP_DOT_VERTEX,
  });
  const tipPoint = new THREE.Points(tipGeo, tipMat);
  tipPoint.renderOrder = 7;
  scene.add(tipPoint);
  disposables.push(tipGeo, tipMat);

  // Dual-scale city surface dots & energetic sonar/shockwave rings
  const zAxis = new THREE.Vector3(0, 0, 1);
  const {
    globalDotMat,
    globalDotsGroup,
    globalHubDotMat,
    globalRecords,
    koreaDotMat,
    koreaDotsGroup,
    koreaHubDotMat,
    koreaRecords,
    placeSurfaceNormals,
    placeSurfacePositions,
  } = buildCityDotsLayer(scene, currentPalette, zAxis, disposables);

  const sonarGeo = new THREE.RingGeometry(0.78, 1.0, 36);
  disposables.push(sonarGeo);

  const createSonarPair = (): readonly SonarRingEntry[] =>
    [0, 0.5].map((phaseOffset) => {
      const material = new THREE.MeshBasicMaterial({
        color: new THREE.Color(currentPalette.beaconColor),
        depthTest: false,
        depthWrite: false,
        opacity: 0,
        side: THREE.DoubleSide,
        transparent: true,
      });
      const mesh = new THREE.Mesh(sonarGeo, material);
      mesh.renderOrder = 5;
      scene.add(mesh);
      disposables.push(material);
      return { material, mesh, phaseOffset };
    });

  const originSonar = createSonarPair();
  const targetSonar = createSonarPair();

  // Reusable scratch vectors (zero allocations inside rAF)
  const scratchTip = new THREE.Vector3();
  const scratchCamPos = new THREE.Vector3();
  const scratchFocusPos = new THREE.Vector3();
  const scratchLookTarget = new THREE.Vector3();
  const scratchProj = new THREE.Vector3();
  const scratchViewDir = new THREE.Vector3();

  let viewportWidth = 1;
  let viewportHeight = 1;
  let baseTipSize = 11;
  let smoothCamLat: number | null = null;
  let smoothCamLon: number | null = null;
  let smoothFocusLat: number | null = null;
  let smoothFocusLon: number | null = null;
  let smoothLogAlt: number | null = null;
  let lastNotifiedLegId: string | null = null;

  const updateSonarPair = (
    pair: readonly SonarRingEntry[],
    placeId: GlobePlaceId,
    timeSec: number,
    intensity: number,
    baseRadiusScale: number
  ) => {
    const normal = placeSurfaceNormals.get(placeId);
    if (!normal || intensity <= 0.02) {
      for (const entry of pair) {
        entry.mesh.visible = false;
      }
      return;
    }
    for (const entry of pair) {
      const phase = (timeSec * 1.22 + entry.phaseOffset) % 1;
      const eased = 1 - (1 - phase) * (1 - phase);
      const scale = baseRadiusScale * (0.72 + eased * 3.35);
      entry.mesh.visible = true;
      entry.mesh.position.copy(normal).multiplyScalar(GLOBE_RADIUS + 0.004);
      entry.mesh.quaternion.setFromUnitVectors(zAxis, normal);
      entry.mesh.scale.setScalar(scale);
      entry.material.opacity = (1 - phase) * (1 - phase) * 0.78 * intensity;
    }
  };

  const projectCallouts = (): Map<GlobePlaceId, ProjectedCallout> => {
    const screenCoords = new Map<GlobePlaceId, ProjectedCallout>();
    for (const id of CALLOUT_PLACE_IDS) {
      const normal = placeSurfaceNormals.get(id);
      const pos = placeSurfacePositions.get(id);
      if (!(normal && pos)) {
        continue;
      }

      scratchViewDir.copy(camera.position).sub(pos).normalize();
      const facing = normal.dot(scratchViewDir);
      if (facing < 0.2) {
        screenCoords.set(id, { opacity: 0, x: -999, y: -999 });
        continue;
      }

      scratchProj.copy(pos).project(camera);
      screenCoords.set(id, {
        opacity: smoothstep(0.2, 0.42, facing),
        x: (scratchProj.x * 0.5 + 0.5) * viewportWidth,
        y: (-scratchProj.y * 0.5 + 0.5) * viewportHeight,
      });
    }
    return screenCoords;
  };

  const updateCallouts = (
    activeTarget: GlobePlaceId,
    activeOrigin: GlobePlaceId,
    globeAlpha: number,
    koreaAlpha: number
  ) => {
    const isKoreaMode = koreaAlpha >= globeAlpha;
    const screenCoords = projectCallouts();
    const seoulScreen = screenCoords.get("seoul");

    for (const id of CALLOUT_PLACE_IDS) {
      const el = calloutElements.get(id);
      const projected = screenCoords.get(id);
      if (!(el && projected)) {
        continue;
      }
      const scopeAlpha = resolvePlaceScopeAlpha(
        GLOBE_PLACES[id].scope,
        globeAlpha,
        koreaAlpha
      );
      applyCalloutDom(
        el,
        id,
        projected,
        activeTarget,
        activeOrigin,
        isKoreaMode,
        scopeAlpha,
        seoulScreen,
        viewportWidth,
        viewportHeight
      );
    }
  };

  const applyTheme = (theme: EffectiveTheme) => {
    const next = PALETTES[theme];
    currentPalette = next;

    globeMat.uniforms.uSurfaceColor.value.set(next.surfaceColor);
    globeMat.uniforms.uShadowColor.value.set(next.shadowColor);
    globeMat.uniforms.uRimAccent.value.set(next.rimAccent);
    globeMat.uniforms.uRimHighlight.value.set(next.rimHighlight);
    globeMat.uniforms.uRimIntensity.value = next.rimIntensity;
    globeMat.uniforms.uRimPower.value = next.rimPower;
    globeMat.uniforms.uSpecStrength.value = next.specStrength;

    const haloBlending = next.isDark
      ? THREE.AdditiveBlending
      : THREE.NormalBlending;
    atmoMat.uniforms.uColor.value.set(next.atmosphereColor);
    atmoMat.blending = haloBlending;
    atmoMat.needsUpdate = true;

    lensHaloMat.uniforms.uColor.value.set(next.atmosphereColor);
    lensHaloMat.blending = haloBlending;
    lensHaloMat.needsUpdate = true;

    globalGratMat.uniforms.uColor.value.set(next.graticuleColor);
    eastAsiaGratMat.uniforms.uColor.value.set(next.graticuleColor);

    landMat.uniforms.uColor.value.set(next.dotColor);
    landMat.uniforms.uGlowColor.value.set(next.activeDotGlow);

    eastAsiaMat.uniforms.uKoreaColor.value.set(next.koreaDotColor);
    eastAsiaMat.uniforms.uKoreaOpacity.value = next.koreaDotOpacity;
    eastAsiaMat.uniforms.uNeighborColor.value.set(next.neighborDotColor);
    eastAsiaMat.uniforms.uNeighborOpacity.value = next.neighborDotOpacity;
    eastAsiaMat.uniforms.uGlowColor.value.set(next.activeDotGlow);

    for (const mat of [...globalPassiveMats, ...koreaPassiveMats]) {
      mat.uniforms.uColor.value.set(next.passiveArcColor);
    }

    for (const arc of activeArcs) {
      arc.outboundMaterial.uniforms.uColor.value.set(next.outboundColor);
      arc.outboundMaterial.uniforms.uTipColor.value.set(next.tipColor);
      arc.outboundGlowMaterial.uniforms.uColor.value.set(next.outboundColor);
      arc.outboundGlowMaterial.uniforms.uTipColor.value.set(next.tipColor);
      arc.outboundGlowMaterial.blending = haloBlending;
      arc.outboundGlowMaterial.needsUpdate = true;
      arc.groundMaterial.uniforms.uColor.value.set(next.groundShadowColor);
      arc.groundMaterial.uniforms.uTipColor.value.set(next.groundShadowColor);
      if (arc.returnMaterial) {
        arc.returnMaterial.uniforms.uColor.value.set(next.returnColor);
        arc.returnMaterial.uniforms.uTipColor.value.set(next.tipColor);
      }
      if (arc.returnGlowMaterial) {
        arc.returnGlowMaterial.uniforms.uColor.value.set(next.outboundColor);
        arc.returnGlowMaterial.uniforms.uTipColor.value.set(next.tipColor);
        arc.returnGlowMaterial.blending = haloBlending;
        arc.returnGlowMaterial.needsUpdate = true;
      }
    }

    tipMat.uniforms.uColor.value.set(next.tipColor);
    tipMat.uniforms.uHaloColor.value.set(next.outboundColor);
    globalDotMat.color.set(next.beaconColor);
    globalHubDotMat.color.set(next.hubDotColor);
    koreaDotMat.color.set(next.beaconColor);
    koreaHubDotMat.color.set(next.hubDotColor);

    for (const ring of [...originSonar, ...targetSonar]) {
      ring.material.color.set(next.beaconColor);
    }
  };

  const syncLodVisibility = (
    effAltitude: number,
    globeAlpha: number,
    koreaAlpha: number
  ) => {
    const lensStrength = altitudeToLensStrength(effAltitude);
    lensUniforms.uLensStrength.value = lensStrength;

    atmoMesh.visible = lensStrength < 0.99;
    atmoMat.uniforms.uIntensity.value =
      currentPalette.atmosphereIntensity * (1 - lensStrength);

    lensHaloMesh.visible = lensStrength > 0.01;
    lensHaloMat.uniforms.uIntensity.value =
      currentPalette.atmosphereIntensity * lensStrength;

    globalGratLines.visible = globeAlpha > 0.01;
    globalGratMat.uniforms.uOpacity.value =
      currentPalette.graticuleOpacity * globeAlpha;

    eastAsiaGratLines.visible = koreaAlpha > 0.01;
    eastAsiaGratMat.uniforms.uOpacity.value =
      currentPalette.graticuleOpacity * 1.15 * koreaAlpha;

    landPoints.visible = globeAlpha > 0.01;
    landMat.uniforms.uOpacity.value = currentPalette.dotOpacity * globeAlpha;

    eastAsiaPoints.visible = koreaAlpha > 0.01;
    eastAsiaMat.uniforms.uMasterOpacity.value = koreaAlpha;

    globalDotsGroup.visible = globeAlpha > 0.01;
    globalDotMat.opacity = globeAlpha;
    globalHubDotMat.opacity = globeAlpha;

    koreaDotsGroup.visible = koreaAlpha > 0.01;
    koreaDotMat.opacity = koreaAlpha;
    koreaHubDotMat.opacity = koreaAlpha;

    for (const mat of globalPassiveMats) {
      mat.uniforms.uOpacity.value =
        currentPalette.passiveArcOpacity * globeAlpha;
    }
    for (const mat of koreaPassiveMats) {
      mat.uniforms.uOpacity.value =
        currentPalette.passiveArcOpacity * 0.9 * koreaAlpha;
    }
  };

  const resize = (width: number, height: number) => {
    const safeW = Math.max(1, Math.round(width));
    const safeH = Math.max(1, Math.round(height));
    viewportWidth = safeW;
    viewportHeight = safeH;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(safeW, safeH, false);
    lensUniforms.uViewport.value.set(safeW * dpr, safeH * dpr);

    camera.aspect = safeW / safeH;
    camera.updateProjectionMatrix();

    const sizeFactor = clamp(Math.min(safeW, safeH) / 360, 0.72, 1.25);
    landMat.uniforms.uPointSize.value = 3.1 * dpr * sizeFactor;
    eastAsiaMat.uniforms.uPointSize.value = 2.65 * dpr * sizeFactor;
    baseTipSize = 14.5 * dpr * sizeFactor;
    tipMat.uniforms.uPointSize.value = baseTipSize;
  };

  const updateCameraPose = (
    sample: FlightSample,
    deltaSec?: number
  ): number => {
    const targetLogAlt = Math.log(sample.cameraAltitude);
    if (
      smoothCamLat === null ||
      smoothCamLon === null ||
      smoothFocusLat === null ||
      smoothFocusLon === null ||
      smoothLogAlt === null ||
      deltaSec === undefined
    ) {
      smoothCamLat = sample.cameraLat;
      smoothCamLon = sample.cameraLon;
      smoothFocusLat = sample.focusLat;
      smoothFocusLon = sample.focusLon;
      smoothLogAlt = targetLogAlt;
    } else {
      const dampRate =
        sample.leg.scope === "korea" && sample.phase !== "lead-in" ? 13.5 : 8.2;
      const damp = 1 - Math.exp(-dampRate * deltaSec);
      smoothCamLat = lerp(smoothCamLat, sample.cameraLat, damp);
      smoothCamLon = lerp(smoothCamLon, sample.cameraLon, damp);
      smoothFocusLat = lerp(smoothFocusLat, sample.focusLat, damp);
      smoothFocusLon = lerp(smoothFocusLon, sample.focusLon, damp);
      smoothLogAlt = lerp(smoothLogAlt, targetLogAlt, damp);
    }

    const rawAltitude = Math.exp(smoothLogAlt);
    const aspectCompensation = Math.min(1, camera.aspect);
    const effAltitude = rawAltitude / Math.max(0.55, aspectCompensation);
    const tiltWeight = altitudeToTiltWeight(effAltitude);

    // 3D oblique orbital camera pitch inside close-up lens so arcs vault in 3D
    const pitchedCamLat = smoothCamLat - 4.8 * tiltWeight;
    const pitchedCamLon = smoothCamLon - 1.8 * tiltWeight;
    const camDistance = GLOBE_RADIUS + effAltitude;

    latLonToVector3(pitchedCamLat, pitchedCamLon, camDistance, scratchCamPos);
    latLonToVector3(
      smoothFocusLat,
      smoothFocusLon,
      GLOBE_RADIUS,
      scratchFocusPos
    );

    // When tiltWeight = 0, lookAt(focusPos) === lookAt(origin) — C2 continuous!
    scratchLookTarget.set(0, 0, 0).lerp(scratchFocusPos, tiltWeight);
    camera.position.copy(scratchCamPos);
    camera.lookAt(scratchLookTarget);
    camera.updateMatrixWorld();
    return effAltitude;
  };

  const renderAt = (
    elapsedSec: number,
    shouldNotify: boolean,
    deltaSec?: number
  ) => {
    const sample = sampleFlightCycle(elapsedSec);
    const effAltitude = updateCameraPose(sample, deltaSec);

    const zoomFactor = altitudeToZoomFactor(effAltitude);
    const globeAlpha = 1 - zoomFactor;
    const koreaAlpha = zoomFactor;

    syncLodVisibility(effAltitude, globeAlpha, koreaAlpha);

    syncActiveArcsState(
      activeArcs,
      sample,
      globeAlpha,
      koreaAlpha,
      elapsedSec,
      currentPalette.groundShadowOpacity,
      currentPalette.isDark
    );

    const activeEntry = activeArcs[sample.legIndex];
    const tipPower = syncTipDot(
      activeEntry,
      sample,
      globeAlpha,
      koreaAlpha,
      scratchTip,
      tipPos,
      tipGeo,
      tipMat,
      tipPoint,
      activeTipUniform
    );
    tipMat.uniforms.uPointSize.value =
      baseTipSize * (0.94 + 0.14 * Math.sin(elapsedSec * 14));

    // Pass live beam tip illumination & time to both world and East Asia dots
    landMat.uniforms.uActiveTipPower.value = tipPower * globeAlpha;
    landMat.uniforms.uTime.value = elapsedSec;
    eastAsiaMat.uniforms.uActiveTipPower.value = tipPower * koreaAlpha;
    eastAsiaMat.uniforms.uTime.value = elapsedSec;

    // Altitude-adaptive sonar rings + energetic city dot pop on launch/touchdown
    const ringBaseScale = effAltitude * 0.0115;
    const isOutboundStart =
      sample.phase === "outbound" && sample.outboundProgress < 0.25;
    const isReturnFinish =
      sample.phase === "return" && sample.returnProgress > 0.78;
    const originBoost = isOutboundStart || isReturnFinish ? 1.25 : 0.72;
    const destBoost = computeDestBoost(sample);

    updateSonarPair(
      originSonar,
      sample.leg.from,
      elapsedSec,
      originBoost,
      ringBaseScale
    );
    updateSonarPair(
      targetSonar,
      sample.leg.to,
      elapsedSec + 0.28,
      destBoost,
      ringBaseScale
    );

    const popFrom = isOutboundStart || isReturnFinish ? 1 : 0.25;
    const popTo =
      sample.phase === "turnaround" ||
      (sample.phase === "outbound" && sample.outboundProgress > 0.85) ||
      sample.phase === "settle"
        ? 1
        : 0.25;
    updateCityDotPop(
      globalRecords,
      sample.leg.from,
      sample.leg.to,
      popFrom,
      popTo
    );
    updateCityDotPop(
      koreaRecords,
      sample.leg.from,
      sample.leg.to,
      popFrom,
      popTo
    );

    updateCallouts(sample.leg.to, sample.leg.from, globeAlpha, koreaAlpha);

    if (shouldNotify && lastNotifiedLegId !== sample.leg.id) {
      lastNotifiedLegId = sample.leg.id;
      onLegChange(sample.leg);
    }

    renderer.render(scene, camera);
  };

  const dispose = () => {
    for (const item of disposables) {
      item.dispose();
    }
    renderer.dispose();
    if (renderer.domElement.parentNode === host) {
      host.removeChild(renderer.domElement);
    }
  };

  return { applyTheme, dispose, renderAt, resize };
}

/* -------------------------------------------------------------------------- */
/* Reduced-Motion / No-WebGL Static SVG Fallback (Simple Round-Trip Lines)    */
/* -------------------------------------------------------------------------- */

function buildFallbackArcPath(
  from: GlobePlaceId,
  to: GlobePlaceId,
  centerLat: number,
  centerLon: number,
  radiusPx: number,
  liftPx: number
): string | null {
  const a = projectOrthographic(
    GLOBE_PLACES[from].lat,
    GLOBE_PLACES[from].lon,
    centerLat,
    centerLon
  );
  const b = projectOrthographic(
    GLOBE_PLACES[to].lat,
    GLOBE_PLACES[to].lon,
    centerLat,
    centerLon
  );
  if (!(a.visible && b.visible)) {
    return null;
  }

  const x1 = 160 + a.x * radiusPx;
  const y1 = 160 + a.y * radiusPx;
  const x2 = 160 + b.x * radiusPx;
  const y2 = 160 + b.y * radiusPx;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const vx = mx - 160;
  const vy = my - 160;
  const vLen = Math.hypot(vx, vy) || 1;
  const cx = mx + (vx / vLen) * liftPx;
  const cy = my + (vy / vLen) * liftPx - liftPx * 0.45;

  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

function MovesGlobeFallback({
  reason,
}: {
  readonly reason: "no-webgl" | "reduced-motion";
}) {
  const centerLat = 33;
  const centerLon = 176;
  const radiusPx = 112;
  const landCoords = getWorldLandCoords();

  const dots: {
    readonly key: number;
    readonly x: number;
    readonly y: number;
  }[] = [];
  for (let i = 0; i < landCoords.length; i += 2) {
    const p = projectOrthographic(
      landCoords[i],
      landCoords[i + 1],
      centerLat,
      centerLon
    );
    if (p.visible && p.z > 0.14) {
      dots.push({
        key: i,
        x: 160 + p.x * radiusPx,
        y: 160 + p.y * radiusPx,
      });
    }
  }

  const arcs: {
    readonly d: string;
    readonly id: string;
    readonly variant: "hero" | "passive" | "return";
  }[] = [];

  const [sfLeg, tokyoLeg] = FLIGHT_LEGS;
  const sfOut = buildFallbackArcPath(
    sfLeg.from,
    sfLeg.to,
    centerLat,
    centerLon,
    radiusPx,
    36
  );
  if (sfOut) {
    arcs.push({ d: sfOut, id: "sf-out", variant: "hero" });
  }
  const sfRet = buildFallbackArcPath(
    sfLeg.to,
    sfLeg.from,
    centerLat,
    centerLon,
    radiusPx,
    22
  );
  if (sfRet) {
    arcs.push({ d: sfRet, id: "sf-ret", variant: "return" });
  }
  const tokyoOut = buildFallbackArcPath(
    tokyoLeg.from,
    tokyoLeg.to,
    centerLat,
    centerLon,
    radiusPx,
    14
  );
  if (tokyoOut) {
    arcs.push({ d: tokyoOut, id: "tokyo-out", variant: "passive" });
  }

  const markers = (["seoul", "sf", "tokyo"] as const)
    .map((id) => {
      const p = projectOrthographic(
        GLOBE_PLACES[id].lat,
        GLOBE_PLACES[id].lon,
        centerLat,
        centerLon
      );
      return p.visible
        ? {
            id,
            label: GLOBE_PLACES[id].label,
            x: 160 + p.x * radiusPx,
            y: 160 + p.y * radiusPx,
          }
        : null;
    })
    .filter((m): m is NonNullable<typeof m> => m !== null);

  return (
    <div
      className="rs-globe-fallback"
      data-fallback-reason={reason}
      data-testid="moves-globe-fallback"
    >
      <svg
        aria-hidden="true"
        className="rs-globe-fallback-svg"
        viewBox="32 34 256 252"
      >
        <circle
          className="rs-globe-fallback-body"
          cx="160"
          cy="160"
          r={radiusPx}
        />
        <ellipse
          className="rs-globe-fallback-graticule"
          cx="160"
          cy="160"
          rx={radiusPx}
          ry={radiusPx * 0.44}
        />
        <ellipse
          className="rs-globe-fallback-graticule"
          cx="160"
          cy="160"
          rx={radiusPx * 0.56}
          ry={radiusPx}
        />
        <circle
          className="rs-globe-fallback-rim"
          cx="160"
          cy="160"
          r={radiusPx + 1.5}
        />
        {dots.map((dot) => (
          <circle
            className="rs-globe-fallback-land"
            cx={dot.x.toFixed(1)}
            cy={dot.y.toFixed(1)}
            key={dot.key}
            r="1.05"
          />
        ))}
        {arcs.map((arc) => {
          let cls = "rs-globe-fallback-arc";
          if (arc.variant === "hero") {
            cls = "rs-globe-fallback-arc-hero";
          } else if (arc.variant === "return") {
            cls = "rs-globe-fallback-arc-return";
          }
          return <path className={cls} d={arc.d} key={arc.id} />;
        })}
        {markers.map((marker) => {
          let labelDy = 13;
          let labelX = marker.x + 8;
          let anchor: "end" | "middle" | "start" = "start";
          if (marker.id === "seoul") {
            labelDy = -11;
            labelX = marker.x + 2;
            anchor = "middle";
          } else if (marker.id === "sf") {
            labelDy = 15;
            labelX = marker.x - 8;
            anchor = "end";
          }
          return (
            <g key={marker.id}>
              <circle
                className="rs-globe-fallback-ring"
                cx={marker.x}
                cy={marker.y}
                r="6"
              />
              <circle
                className="rs-globe-fallback-beacon"
                cx={marker.x}
                cy={marker.y}
                r="2.3"
              />
              <text
                className="rs-globe-fallback-label"
                textAnchor={anchor}
                x={labelX}
                y={marker.y + labelDy}
              >
                {marker.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Public Component                                                           */
/* -------------------------------------------------------------------------- */

export function MovesGlobe({
  allowMotion = false,
  isActive,
  isPaused = false,
  onActiveLegChange,
  onActivePlaceChange,
}: MovesGlobeProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<GlobeSceneHandle | null>(null);
  const elapsedRef = useRef<number>(HERO_START_SEC);
  const isActiveRef = useRef<boolean>(isActive);
  const isPausedRef = useRef<boolean>(isPaused);
  const wasActiveRef = useRef<boolean>(false);
  const onLegChangeRef = useRef(onActiveLegChange);
  const onPlaceChangeRef = useRef(onActivePlaceChange);

  const [fallbackReason, setFallbackReason] = useState<
    "no-webgl" | "reduced-motion" | null
  >(null);

  isActiveRef.current = isActive;
  isPausedRef.current = isPaused;
  onLegChangeRef.current = onActiveLegChange;
  onPlaceChangeRef.current = onActivePlaceChange;

  useEffect(() => {
    const [initialLeg] = FLIGHT_LEGS;
    if (!allowMotion && detectReducedMotion()) {
      setFallbackReason("reduced-motion");
      onLegChangeRef.current?.(initialLeg.id);
      onPlaceChangeRef.current?.(initialLeg.place);
      return;
    }

    if (!detectWebGLSupport()) {
      setFallbackReason("no-webgl");
      onLegChangeRef.current?.(initialLeg.id);
      onPlaceChangeRef.current?.(initialLeg.place);
      return;
    }

    setFallbackReason(null);
  }, [allowMotion]);

  useEffect(() => {
    if (fallbackReason !== null) {
      return;
    }
    const [initialLeg] = FLIGHT_LEGS;
    if ((!allowMotion && detectReducedMotion()) || !detectWebGLSupport()) {
      return;
    }

    const host = hostRef.current;
    if (!host) {
      return;
    }

    const handle = createGlobeScene(
      host,
      labelsRef.current,
      (leg) => {
        onLegChangeRef.current?.(leg.id);
        onPlaceChangeRef.current?.(leg.place);
      },
      resolvePageTheme()
    );

    if (!handle) {
      setFallbackReason("no-webgl");
      onLegChangeRef.current?.(initialLeg.id);
      onPlaceChangeRef.current?.(initialLeg.place);
      return;
    }

    sceneRef.current = handle;

    const syncSize = () => {
      const rect = host.getBoundingClientRect();
      handle.resize(rect.width || 320, rect.height || 320);
      if (!isActiveRef.current) {
        handle.renderAt(HERO_STATIC_TIME_SEC, false);
      } else if (isPausedRef.current) {
        handle.renderAt(elapsedRef.current, true, 0);
      }
    };

    syncSize();
    handle.renderAt(
      isActiveRef.current ? elapsedRef.current : HERO_STATIC_TIME_SEC,
      isActiveRef.current
    );

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(syncSize);
      resizeObserver.observe(host);
    }

    const syncTheme = () => {
      handle.applyTheme(resolvePageTheme());
      if (!isActiveRef.current) {
        handle.renderAt(HERO_STATIC_TIME_SEC, false);
      } else if (isPausedRef.current) {
        handle.renderAt(elapsedRef.current, true, 0);
      }
    };

    const classObserver = new MutationObserver(syncTheme);
    classObserver.observe(document.documentElement, {
      attributeFilter: ["class"],
      attributes: true,
    });

    const colorMedia =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;
    colorMedia?.addEventListener("change", syncTheme);

    return () => {
      resizeObserver?.disconnect();
      classObserver.disconnect();
      colorMedia?.removeEventListener("change", syncTheme);
      handle.dispose();
      sceneRef.current = null;
    };
  }, [allowMotion, fallbackReason]);

  useEffect(() => {
    if (fallbackReason !== null) {
      return;
    }

    const handle = sceneRef.current;
    if (!handle) {
      return;
    }

    if (!isActive) {
      wasActiveRef.current = false;
      elapsedRef.current = HERO_START_SEC;
      handle.renderAt(HERO_STATIC_TIME_SEC, false);
      return;
    }

    const isFreshEntry = !wasActiveRef.current;
    if (isFreshEntry) {
      wasActiveRef.current = true;
      elapsedRef.current = HERO_START_SEC;
    }

    if (isPaused) {
      handle.renderAt(elapsedRef.current, true, isFreshEntry ? undefined : 0);
      return;
    }

    let rafId = 0;
    let lastNow = performance.now();

    const tick = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      const deltaSec = Math.min((now - lastNow) / 1000, 0.25);
      lastNow = now;
      elapsedRef.current += deltaSec;
      handle.renderAt(elapsedRef.current, true, deltaSec);
      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        if (rafId !== 0) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (rafId === 0) {
        lastNow = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    handle.renderAt(elapsedRef.current, true, isFreshEntry ? undefined : 0);
    if (!document.hidden) {
      rafId = window.requestAnimationFrame(tick);
    }
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [isActive, isPaused, fallbackReason]);

  return (
    <div
      aria-label="2026년 해외·국내 이동 경로 3D 지구본"
      className="rs-globe"
      data-active={isActive && !isPaused ? "true" : "false"}
      data-paused={isActive && isPaused ? "true" : undefined}
      data-testid="moves-globe"
      role="img"
    >
      {fallbackReason === null ? (
        <>
          <div aria-hidden="true" className="rs-globe-canvas" ref={hostRef} />
          <div aria-hidden="true" className="rs-globe-labels" ref={labelsRef}>
            {CALLOUT_PLACE_IDS.map((id) => {
              const place = GLOBE_PLACES[id];
              return (
                <span
                  className="rs-globe-callout"
                  data-hub={place.isHub ? "true" : undefined}
                  data-place={id}
                  key={id}
                >
                  <span>{place.label}</span>
                  {place.km ? (
                    <span className="rs-globe-callout-km">
                      {place.km.toLocaleString("en-US")}km
                    </span>
                  ) : null}
                </span>
              );
            })}
          </div>
        </>
      ) : (
        <MovesGlobeFallback reason={fallbackReason} />
      )}
    </div>
  );
}
