import { edgeDistance, inside, map, span } from "./geography";
import { terrainHeight } from "./relief";
import { wulaoTrail } from "./wulao-guide";

// The walk recorded on the grass west of OSM 1593601206. Leave room
// for the chase camera to turn as the walker approaches the wall.
const slope = [
  [-816.88, -938.15],
  [-801.77, -945.99],
  [-797.2, -947.03],
  [-798.33, -943.65],
  [-794.24, -940.31],
  [-790.27, -941.37],
  [-787.02, -921.13],
] as const;
const west = Math.min(...slope.map(([x]) => x));
const east = Math.max(...slope.map(([x]) => x));
const north = Math.min(...slope.map(([, z]) => z));
const south = Math.max(...slope.map(([, z]) => z));
const cameraRoom = 5.4;
const cameraHeight = 4.8;
const canopyReach = Math.hypot(1.55, 1.15);
const roof = map.buildings.find(([id]) => id === 1593601206)?.[2];
const roofBounds = roof && span(roof);
const samples = slope.slice(0, -1).flatMap(([x, z], i) => {
  const [u, v] = slope[i + 1]!;
  const n = Math.ceil(Math.hypot(u - x, v - z) / 1.2);
  return Array.from({ length: n + 1 }, (_, j) => {
    const east = x + ((u - x) * j) / n;
    const south = z + ((v - z) * j) / n;
    return [east, south, terrainHeight(east, south) + cameraHeight] as const;
  });
});

// Sightlines fan out past the last stair and its return sign.
const landingDepth = 28;
const landingWidth = 8;
const landingSamples = Array.from({ length: 25 }, (_, i) => {
  const z = wulaoTrail.end - (landingDepth * i) / 24;
  return [-landingWidth, 0, landingWidth].map((offset) => {
    const x = wulaoTrail.x + offset;
    return [x, z, terrainHeight(x, z) + cameraHeight] as const;
  });
}).flat();

function nearSlope(x: number, z: number, reach: number) {
  return x + reach >= west && x - reach <= east && z + reach >= north && z - reach <= south;
}

export function slopeCanopyFloor(x: number, z: number, radius: number) {
  // Use the maximum half-diagonal of the crossed cards at any rotation.
  const reach = cameraRoom + radius * canopyReach;
  if (nearSlope(x, z, reach)) return sampleFloor(samples, x, z, reach);
}

export function landingCanopyFloor(x: number, z: number, radius: number) {
  const reach = cameraRoom + radius * canopyReach;
  if (
    Math.abs(x - wulaoTrail.x) > landingWidth + reach ||
    z > wulaoTrail.end + reach ||
    z < wulaoTrail.end - landingDepth - reach
  )
    return;
  return sampleFloor(landingSamples, x, z, reach);
}

function sampleFloor(
  points: (readonly [number, number, number])[],
  x: number,
  z: number,
  reach: number,
) {
  let floor = -Infinity;
  for (const [u, v, height] of points)
    if ((u - x) ** 2 + (v - z) ** 2 < reach ** 2) floor = Math.max(floor, height);
  return Number.isFinite(floor) ? floor : undefined;
}

export function slopeRoofScale(x: number, z: number, radius: number) {
  if (!roof || !roofBounds) return 1;
  // Allow for the eaves outside the mapped wall outline. The card fits
  // inside this clearance at any yaw or pitch.
  const eaves = 0.9;
  const reach = radius * canopyReach;
  if (
    Math.abs(x - roofBounds.x) > roofBounds.w / 2 + reach + eaves ||
    Math.abs(z - roofBounds.z) > roofBounds.d / 2 + reach + eaves
  )
    return 1;
  if (inside(roof, x, z)) return 0;
  return Math.max(0, Math.min(1, (edgeDistance(roof, x, z) - eaves) / reach));
}

export function slopeRockRadius(x: number, z: number, radius: number) {
  // Panorama stones have no physical footing obstacle. Keep their rendered
  // edge outside the walked strip, with an allowance between samples.
  const margin = cameraRoom + 0.6;
  const reach = margin + 1.35 * radius;
  if (!nearSlope(x, z, reach)) return radius;
  let distance = reach;
  for (const [u, v] of samples) distance = Math.min(distance, Math.hypot(u - x, v - z));
  return Math.max(0, (distance - margin) / 1.35);
}
