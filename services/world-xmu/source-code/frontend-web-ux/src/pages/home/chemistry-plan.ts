import { terrainHeight } from "./relief";

// The illustrated campus map separates the auditorium, the southwest wing
// and the long chemistry block. Dimensions and bearings are game estimates.
// Local +v looks down the stairs, +u toward the covered walk.
const x = -1052;
const z = -388;
const yaw = 1.39;
const s = Math.sin(yaw);
const c = Math.cos(yaw);
export function hallPoint(u: number, v: number) {
  return { x: x + u * c + v * s, z: z - u * s + v * c };
}
export function hallLocal(east: number, south: number) {
  const dx = east - x;
  const dz = south - z;
  return { u: dx * c - dz * s, v: dx * s + dz * c };
}

const foot = 10.8;
const toe = hallPoint(0, foot);
// A cold saved-position load installs the terrain after evaluating this plan.
export const hallFrame = {
  x,
  z,
  yaw,
  width: 24,
  depth: 21,
  get top() {
    return terrainHeight(toe.x, toe.z) + 4.08;
  },
  recess: 1.05,
};
export const hallStairs = {
  width: 5.8,
  count: 24,
  foot,
  landingFront: 2.88,
  landingBack: -hallFrame.recess,
  landingWidth: hallFrame.width,
  get top() {
    return hallFrame.top;
  },
};
export const hallLinkEnd = 49.35;
export const hallKey = "b387933";
export const hallName = "化学报告厅";
const arrival = hallPoint(0, 15.25);
const glass = hallPoint(0, -hallFrame.recess);
export const hallFront = {
  key: hallKey,
  name: hallName,
  x,
  z,
  yaw,
  sin: s,
  cos: c,
  get base() {
    return hallFrame.top;
  },
  walk: [arrival.x, arrival.z],
  look: [glass.x, glass.z],
  pitch: -0.24,
};

export function hallApproach(east: number, south: number) {
  const { u, v } = hallLocal(east, south);
  if (v < -1.1) return false;
  if (v <= 2.9) return Math.abs(u) <= 12;
  if (v < 10.8) return Math.abs(u) < 3.6;
  return v <= 18.2 && Math.abs(u) <= 6;
}
