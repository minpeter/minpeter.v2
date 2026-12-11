type Vec3Tuple = [number, number, number];

export interface BezierNode {
  handleIn: Vec3Tuple;
  handleOut: Vec3Tuple;
  position: Vec3Tuple;
}

export interface RibbonSettings {
  cameraFov: number;
  cameraPosition: Vec3Tuple;
  cameraTarget: Vec3Tuple;
  count: number;
  hoverDuration: number;
  hoverLift: number;
  hoverSpeed: number;
  imageDepth: number;
  nodes: readonly BezierNode[];
  size: number;
  speed: number;
}

/** Sweeping 3D curved ribbon extending cleanly past both bottom-right and top-right viewport edges. */
export const EVENTS_RIBBON: RibbonSettings = {
  cameraFov: 38,
  cameraPosition: [-1.15, 0.65, 7.25],
  cameraTarget: [1.25, 0.2, -1.6],
  count: 54,
  hoverDuration: 0.25,
  hoverLift: 0.32,
  hoverSpeed: 0.18,
  imageDepth: 0.016,
  nodes: [
    {
      handleIn: [1.5, -0.15, 0.9],
      handleOut: [-1.85, 0.1, -0.45],
      position: [8.8, -2.15, 3.2],
    },
    {
      handleIn: [1.65, -0.18, 0.85],
      handleOut: [-1.45, 0.28, -0.95],
      position: [2.75, -1.65, 1.05],
    },
    {
      handleIn: [-0.28, -0.95, 1.15],
      handleOut: [0.42, 1.0, -1.3],
      position: [0.55, 0.0, -1.2],
    },
    {
      handleIn: [-1.5, -0.55, 1.65],
      handleOut: [1.9, 0.8, -2.0],
      position: [3.2, 2.0, -5.0],
    },
    {
      handleIn: [-2.4, -1.1, 2.5],
      handleOut: [2.6, 1.5, -2.6],
      position: [8.4, 4.9, -11.0],
    },
    {
      handleIn: [-3.0, -1.9, 2.6],
      handleOut: [2.8, 2.1, -2.4],
      position: [15.5, 10.2, -18.0],
    },
  ],
  size: 1.38,
  speed: -0.22,
};
