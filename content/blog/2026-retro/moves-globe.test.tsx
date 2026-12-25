// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  EAST_ASIA_KOREA_DOT_COUNT,
  EAST_ASIA_NEIGHBOR_DOT_COUNT,
  getEastAsiaDotData,
} from "./korea-map-data";
import {
  altitudeToZoomFactor,
  CYCLE_DURATION_SEC,
  FLIGHT_LEGS,
  GLOBE_PLACES,
  greatCircleAngle,
  latLonToVector3,
  MovesGlobe,
  projectOrthographic,
  sampleFlightCycle,
  sampleGreatCircleArc,
} from "./moves-globe";
import { getWorldLandCoords, WORLD_LAND_POINT_COUNT } from "./world-land-mask";

const EARTH_RADIUS_KM = 6371;

function stubMatchMedia(reducedMotion: boolean, darkMode = false) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      addEventListener: vi.fn(),
      addListener: vi.fn(),
      dispatchEvent: vi.fn(),
      matches:
        (query.includes("prefers-reduced-motion") && reducedMotion) ||
        (query.includes("prefers-color-scheme: dark") && darkMode),
      media: query,
      onchange: null,
      removeEventListener: vi.fn(),
      removeListener: vi.fn(),
    }))
  );
}

describe("world-land-mask", () => {
  it("decodes packed Natural Earth coordinates with regional Pacific Rim coverage", () => {
    const coords = getWorldLandCoords();
    expect(coords.length).toBe(WORLD_LAND_POINT_COUNT * 2);
    expect(WORLD_LAND_POINT_COUNT).toBeGreaterThanOrEqual(1800);
    expect(WORLD_LAND_POINT_COUNT).toBeLessThanOrEqual(2400);

    let koreaCount = 0;
    let jejuCount = 0;
    let japanCount = 0;
    let californiaCount = 0;
    let midPacificCount = 0;

    for (let i = 0; i < coords.length; i += 2) {
      const lat = coords[i];
      const lon = coords[i + 1];
      expect(lat).toBeGreaterThanOrEqual(-90);
      expect(lat).toBeLessThanOrEqual(90);
      expect(lon).toBeGreaterThanOrEqual(-180);
      expect(lon).toBeLessThanOrEqual(180);

      if (lat >= 34 && lat <= 40.5 && lon >= 125 && lon <= 130) {
        koreaCount += 1;
      }
      if (lat >= 33 && lat <= 33.8 && lon >= 126 && lon <= 127.2) {
        jejuCount += 1;
      }
      if (lat >= 30.5 && lat <= 45.5 && lon >= 129.5 && lon <= 146) {
        japanCount += 1;
      }
      if (lat >= 32 && lat <= 42.5 && lon >= -125 && lon <= -114) {
        californiaCount += 1;
      }
      if (lat >= 25 && lat <= 40 && lon >= -170 && lon <= -140) {
        midPacificCount += 1;
      }
    }

    expect(koreaCount).toBeGreaterThanOrEqual(6);
    expect(jejuCount).toBeGreaterThanOrEqual(1);
    expect(japanCount).toBeGreaterThanOrEqual(10);
    expect(californiaCount).toBeGreaterThanOrEqual(10);
    expect(midPacificCount).toBe(0);
  });
});

describe("korea-map-data (East Asia continuous dot-matrix)", () => {
  it("decodes South Korea focal dots together with surrounding North Korea, China, and Japan dots", () => {
    const { koreaDots, neighborDots } = getEastAsiaDotData();
    expect(koreaDots.length).toBe(EAST_ASIA_KOREA_DOT_COUNT * 2);
    expect(neighborDots.length).toBe(EAST_ASIA_NEIGHBOR_DOT_COUNT * 2);
    expect(EAST_ASIA_KOREA_DOT_COUNT).toBeGreaterThanOrEqual(140);
    expect(EAST_ASIA_NEIGHBOR_DOT_COUNT).toBeGreaterThanOrEqual(2500);

    let jejuCount = 0;
    for (let i = 0; i < koreaDots.length; i += 2) {
      const lat = koreaDots[i];
      const lon = koreaDots[i + 1];
      expect(lat).toBeGreaterThan(33);
      expect(lat).toBeLessThan(39);
      expect(lon).toBeGreaterThan(124.5);
      expect(lon).toBeLessThan(132);
      if (lat >= 33.1 && lat <= 33.65 && lon >= 126 && lon <= 127) {
        jejuCount += 1;
      }
    }
    expect(jejuCount).toBeGreaterThanOrEqual(2);

    let northKoreaCount = 0;
    let japanCount = 0;
    let chinaCount = 0;
    for (let i = 0; i < neighborDots.length; i += 2) {
      const lat = neighborDots[i];
      const lon = neighborDots[i + 1];
      if (lat >= 38.4 && lat <= 41.5 && lon >= 124.5 && lon <= 129.5) {
        northKoreaCount += 1;
      }
      if (lat >= 31 && lat <= 36.5 && lon >= 129.2 && lon <= 138) {
        japanCount += 1;
      }
      if (lat >= 35 && lat <= 40.5 && lon >= 119 && lon <= 123.5) {
        chinaCount += 1;
      }
    }
    expect(northKoreaCount).toBeGreaterThanOrEqual(80);
    expect(japanCount).toBeGreaterThanOrEqual(150);
    expect(chinaCount).toBeGreaterThanOrEqual(80);
  });
});

describe("MovesGlobe spherical geometry, round-trips & continuous East Asia zoom choreography", () => {
  it("converts lat/lon to right-handed 3D positions with accurate distances for global and domestic stops", () => {
    const seoul = latLonToVector3(
      GLOBE_PLACES.seoul.lat,
      GLOBE_PLACES.seoul.lon
    );
    const sf = latLonToVector3(GLOBE_PLACES.sf.lat, GLOBE_PLACES.sf.lon);
    const tokyo = latLonToVector3(
      GLOBE_PLACES.tokyo.lat,
      GLOBE_PLACES.tokyo.lon
    );
    const jeju = latLonToVector3(GLOBE_PLACES.jeju.lat, GLOBE_PLACES.jeju.lon);
    const yongin = latLonToVector3(
      GLOBE_PLACES.yongin.lat,
      GLOBE_PLACES.yongin.lon
    );
    const gapyeong = latLonToVector3(
      GLOBE_PLACES.gapyeong.lat,
      GLOBE_PLACES.gapyeong.lon
    );
    const haenam = latLonToVector3(
      GLOBE_PLACES.haenam.lat,
      GLOBE_PLACES.haenam.lon
    );
    const daejeon = latLonToVector3(
      GLOBE_PLACES.daejeon.lat,
      GLOBE_PLACES.daejeon.lon
    );
    const chungbuk = latLonToVector3(
      GLOBE_PLACES.chungbuk.lat,
      GLOBE_PLACES.chungbuk.lon
    );

    expect(seoul.length()).toBeCloseTo(1, 5);
    expect(sf.length()).toBeCloseTo(1, 5);
    expect(seoul.z).toBeLessThan(0);
    expect(sf.z).toBeGreaterThan(0);

    expect(greatCircleAngle(seoul, sf) * EARTH_RADIUS_KM).toBeGreaterThan(8950);
    expect(greatCircleAngle(seoul, tokyo) * EARTH_RADIUS_KM).toBeGreaterThan(
      1120
    );
    expect(greatCircleAngle(seoul, jeju) * EARTH_RADIUS_KM).toBeGreaterThan(
      430
    );
    expect(greatCircleAngle(seoul, yongin) * EARTH_RADIUS_KM).toBeGreaterThan(
      25
    );
    expect(greatCircleAngle(seoul, yongin) * EARTH_RADIUS_KM).toBeLessThan(40);
    expect(greatCircleAngle(seoul, gapyeong) * EARTH_RADIUS_KM).toBeGreaterThan(
      45
    );
    expect(greatCircleAngle(seoul, gapyeong) * EARTH_RADIUS_KM).toBeLessThan(
      65
    );
    expect(greatCircleAngle(seoul, haenam) * EARTH_RADIUS_KM).toBeGreaterThan(
      345
    );
    expect(greatCircleAngle(seoul, daejeon) * EARTH_RADIUS_KM).toBeGreaterThan(
      125
    );
    expect(
      greatCircleAngle(daejeon, chungbuk) * EARTH_RADIUS_KM
    ).toBeGreaterThan(75);
    expect(greatCircleAngle(daejeon, chungbuk) * EARTH_RADIUS_KM).toBeLessThan(
      95
    );
  });

  it("separates outbound and return great-circle arcs cleanly while preserving exact endpoints", () => {
    const seoul = latLonToVector3(
      GLOBE_PLACES.seoul.lat,
      GLOBE_PLACES.seoul.lon
    );
    const sf = latLonToVector3(GLOBE_PLACES.sf.lat, GLOBE_PLACES.sf.lon);

    const outStart = sampleGreatCircleArc(
      seoul,
      sf,
      0,
      0.25,
      1,
      undefined,
      0.036
    );
    const outMid = sampleGreatCircleArc(
      seoul,
      sf,
      0.5,
      0.25,
      1,
      undefined,
      0.036
    );
    const outEnd = sampleGreatCircleArc(
      seoul,
      sf,
      1,
      0.25,
      1,
      undefined,
      0.036
    );
    const retMid = sampleGreatCircleArc(
      sf,
      seoul,
      0.5,
      0.185,
      1,
      undefined,
      0.036
    );

    expect(outStart.distanceTo(seoul)).toBeLessThan(1e-5);
    expect(outEnd.distanceTo(sf)).toBeLessThan(1e-5);
    expect(outMid.length()).toBeCloseTo(1.25, 5);
    expect(retMid.length()).toBeCloseTo(1.185, 5);
    expect(outMid.distanceTo(retMid)).toBeGreaterThan(0.08);
  });

  it("choreographs energetic round-trips on the globe and snappy 3x East Asia zoom-in with live camera tracking", () => {
    expect(CYCLE_DURATION_SEC).toBeCloseTo(9.44, 4);
    expect(FLIGHT_LEGS).toHaveLength(10);
    expect(FLIGHT_LEGS[0]?.id).toBe("seoul-sf");
    expect(FLIGHT_LEGS[0]?.roundTrip).toBe(true);
    expect(FLIGHT_LEGS[2]?.id).toBe("seoul-jeju-1");
    expect(FLIGHT_LEGS[3]?.id).toBe("seoul-jeju-2");
    expect(FLIGHT_LEGS[4]?.id).toBe("seoul-yongin");
    expect(FLIGHT_LEGS[7]?.id).toBe("seoul-daejeon");
    expect(FLIGHT_LEGS[7]?.roundTrip).toBe(false);
    expect(FLIGHT_LEGS[8]?.id).toBe("daejeon-seoul");
    expect(FLIGHT_LEGS[8]?.roundTrip).toBe(true);

    // Outbound SF on globe (0 .. 3.1s)
    const sfOut = sampleFlightCycle(1.0);
    expect(sfOut.leg.id).toBe("seoul-sf");
    expect(sfOut.phase).toBe("outbound");
    expect(sfOut.outboundProgress).toBeGreaterThan(0.2);
    expect(sfOut.returnProgress).toBe(0);
    expect(sfOut.zoomFactor).toBe(0);

    // Return SF -> Seoul on globe
    const sfRet = sampleFlightCycle(2.25);
    expect(sfRet.leg.id).toBe("seoul-sf");
    expect(sfRet.phase).toBe("return");
    expect(sfRet.isReturn).toBe(true);
    expect(sfRet.outboundProgress).toBe(1);
    expect(sfRet.returnProgress).toBeGreaterThan(0.15);
    expect(sfRet.returnProgress).toBeLessThan(0.95);

    // Tokyo round-trip on globe (3.1 .. 5.2s)
    const tokyoRet = sampleFlightCycle(4.6);
    expect(tokyoRet.leg.id).toBe("seoul-tokyo");
    expect(tokyoRet.phase).toBe("return");
    expect(tokyoRet.zoomFactor).toBe(0);

    // Smooth dive zoom into East Asia during Jeju #1 lead-in (5.2 .. 5.614s)
    const zoomingIn = sampleFlightCycle(5.4);
    expect(zoomingIn.leg.id).toBe("seoul-jeju-1");
    expect(zoomingIn.phase).toBe("lead-in");
    expect(zoomingIn.zoomFactor).toBeGreaterThan(0.02);
    expect(zoomingIn.zoomFactor).toBeLessThan(0.98);

    // Zoomed into East Asia / Korea at ~3x cadence for Jeju #1 and Jeju #2 separately
    const jeju1Out = sampleFlightCycle(5.72);
    expect(jeju1Out.leg.id).toBe("seoul-jeju-1");
    expect(jeju1Out.phase).toBe("outbound");
    expect(jeju1Out.zoomFactor).toBe(1);

    const jeju2Ret = sampleFlightCycle(6.48);
    expect(jeju2Ret.leg.id).toBe("seoul-jeju-2");
    expect(jeju2Ret.phase).toBe("return");
    expect(jeju2Ret.zoomFactor).toBe(1);

    // Yongin round-trip (6.62 .. 7.06s)
    const yonginOut = sampleFlightCycle(6.74);
    expect(yonginOut.leg.id).toBe("seoul-yongin");
    expect(yonginOut.phase).toBe("outbound");
    expect(yonginOut.zoomFactor).toBe(1);

    // Camera actively tracks between Gapyeong (7.06 .. 7.50s) and Haenam (7.50 .. 8.00s)
    const gapyeongMid = sampleFlightCycle(7.24);
    const haenamMid = sampleFlightCycle(7.72);
    expect(gapyeongMid.leg.id).toBe("seoul-gapyeong");
    expect(haenamMid.leg.id).toBe("seoul-haenam");
    expect(gapyeongMid.focusLat).toBeGreaterThan(haenamMid.focusLat + 0.3);

    // Daejeon one-way move (8.00 .. 8.40s, no return phase)
    const daejeonSettle = sampleFlightCycle(8.34);
    expect(daejeonSettle.leg.id).toBe("seoul-daejeon");
    expect(daejeonSettle.phase).toBe("settle");
    expect(daejeonSettle.returnProgress).toBe(0);
    expect(daejeonSettle.zoomFactor).toBe(1);

    // Daejeon -> Seoul round-trip (8.40 .. 8.94s)
    const seoulTripsRet = sampleFlightCycle(8.78);
    expect(seoulTripsRet.leg.id).toBe("daejeon-seoul");
    expect(seoulTripsRet.leg.from).toBe("daejeon");
    expect(seoulTripsRet.leg.to).toBe("seoul");
    expect(seoulTripsRet.phase).toBe("return");
    expect(seoulTripsRet.zoomFactor).toBe(1);

    // Chungbuk round-trip originating from Daejeon (8.94 .. 9.44s)
    const chungbukRet = sampleFlightCycle(9.3);
    expect(chungbukRet.leg.id).toBe("daejeon-chungbuk");
    expect(chungbukRet.leg.from).toBe("daejeon");
    expect(chungbukRet.leg.to).toBe("chungbuk");
    expect(chungbukRet.phase).toBe("return");
    expect(chungbukRet.zoomFactor).toBe(1);

    expect(altitudeToZoomFactor(3.68)).toBe(0);
    expect(altitudeToZoomFactor(0.35)).toBe(1);
  });

  it("projects front-hemisphere cities visibly and culls the antipode", () => {
    const front = projectOrthographic(37.5665, 126.978, 33, 176);
    const back = projectOrthographic(-33, -4, 33, 176);

    expect(front.visible).toBe(true);
    expect(front.z).toBeGreaterThan(0.2);
    expect(back.visible).toBe(false);
    expect(back.z).toBeLessThan(0);
  });
});

describe("MovesGlobe component fallbacks", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("renders the simple round-trip line SVG fallback (no airplane) under prefers-reduced-motion", () => {
    stubMatchMedia(true);
    const onActiveLegChange = vi.fn();
    const onActivePlaceChange = vi.fn();

    render(
      <MovesGlobe
        isActive={true}
        onActiveLegChange={onActiveLegChange}
        onActivePlaceChange={onActivePlaceChange}
      />
    );

    const root = screen.getByTestId("moves-globe");
    expect(root.dataset.active).toBe("true");

    const fallback = screen.getByTestId("moves-globe-fallback");
    expect(fallback.dataset.fallbackReason).toBe("reduced-motion");
    expect(fallback.querySelectorAll("circle").length).toBeGreaterThan(200);
    expect(
      fallback.querySelector(".rs-globe-fallback-arc-hero")
    ).not.toBeNull();
    expect(
      fallback.querySelector(".rs-globe-fallback-arc-return")
    ).not.toBeNull();
    expect(fallback.querySelector(".rs-globe-fallback-plane")).toBeNull();
    expect(fallback.textContent).toContain("SEOUL");
    expect(fallback.textContent).toContain("SAN FRANCISCO");
    expect(fallback.textContent).toContain("TOKYO");
    expect(onActiveLegChange).toHaveBeenCalledWith("seoul-sf");
    expect(onActivePlaceChange).toHaveBeenCalledWith("샌프란시스코");
  });

  it("renders the SVG fallback cleanly when WebGL is unavailable", () => {
    stubMatchMedia(false);
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockReturnValue(null);
    const onActiveLegChange = vi.fn();
    const onActivePlaceChange = vi.fn();

    render(
      <MovesGlobe
        isActive={false}
        onActiveLegChange={onActiveLegChange}
        onActivePlaceChange={onActivePlaceChange}
      />
    );

    const root = screen.getByTestId("moves-globe");
    expect(root.dataset.active).toBe("false");

    const fallback = screen.getByTestId("moves-globe-fallback");
    expect(fallback.dataset.fallbackReason).toBe("no-webgl");
    expect(fallback.querySelector(".rs-globe-fallback-svg")).not.toBeNull();
    expect(onActiveLegChange).toHaveBeenCalledWith("seoul-sf");
    expect(onActivePlaceChange).toHaveBeenCalledWith("샌프란시스코");

    getContextSpy.mockRestore();
  });

  it("bypasses reduced-motion lock when allowMotion is explicitly enabled", () => {
    stubMatchMedia(true);
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockReturnValue(null);

    render(<MovesGlobe allowMotion={true} isActive={true} />);

    const fallback = screen.getByTestId("moves-globe-fallback");
    expect(fallback.dataset.fallbackReason).toBe("no-webgl");

    getContextSpy.mockRestore();
  });
});
