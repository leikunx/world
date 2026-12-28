import { staffPlan } from "./east-plan";
import { terrainHeight } from "./relief";
import { sightBounds } from "./slope-camera";
import { xiliSouth } from "./xili-plan";

// The first run of the Xi Li frontage is the closed folding barrier.
const [driveStart, driveEnd] = xiliSouth;
const driveDx = driveEnd![0] - driveStart![0];
const driveDz = driveEnd![1] - driveStart![1];
const driveX = (driveStart![0] + driveEnd![0]) / 2;
const driveZ = (driveStart![1] + driveEnd![1]) / 2;
const driveWidth = Math.hypot(driveDx, driveDz);
const driveBearing = Math.atan2(-driveDz, driveDx);
const driveC = Math.cos(driveBearing);
const driveS = Math.sin(driveBearing);

// The low bars stop the walker. Extend their plane upward for the camera
// so the boom stays on the player's side when it swings over the bars.
const driveway = sightBounds([[driveX, 0, driveZ, driveWidth, Infinity, 0.31, driveBearing]]);

// Closed lobby, canopy, columns and the first-floor edges of model P425.
// Offsets are in the same frontage frame as housingFront and the graded GLB.
const [porchX, porchZ, porchYaw, porchWidth, porchDepth] = staffPlan[1]!;
const porchC = Math.cos(porchYaw);
const porchS = Math.sin(porchYaw);
const front = porchDepth / 2;
const porchBase = terrainHeight(porchX + (front + 1) * porchS, porchZ + (front + 1) * porchC);
const porchBox = (u: number, y: number, v: number, w: number, h: number, d: number) =>
  [
    porchX + u * porchC + (v + front) * porchS,
    porchBase + y,
    porchZ - u * porchS + (v + front) * porchC,
    w,
    h,
    d,
    porchYaw,
  ] as const;
const porch = sightBounds([
  porchBox(0, 1.385, 0.46, 5.34, 3.09, 1.12),
  porchBox(0, 1.31, 1.093, 4.25, 2.94, 0.16),
  porchBox(0, 3.05, 1.55, 6.22, 0.38, 3.32),
  ...[-1, 1].flatMap((side) => [
    porchBox(side * 2.49, 1.3375, 2.58, 0.35, 2.995, 0.46),
    porchBox(side * porchWidth * 0.122, 1.5, 0.23, 0.67, 3.4, 0.98),
    porchBox(side * porchWidth * 0.137, 0.62, 1.91, porchWidth * 0.125, 1.1, 0.15),
    porchBox(side * (porchWidth / 4 + 0.3), 0.7, 4, porchWidth / 2 - 4.6, 1.4, 1.78),
  ]),
]);

export function northCameraSight(x: number, z: number, reach = 7) {
  if (x > 817 && x < 837 && z > -351 && z < -339) {
    const dx = x - porchX;
    const dz = z - porchZ;
    const u = dx * porchC - dz * porchS;
    const v = dx * porchS + dz * porchC - front;
    if (Math.abs(u) < 5.7 && v > 0 && v < 8) return porch;
  }
  const dx = x - driveX;
  const dz = z - driveZ;
  if (Math.abs(dx * driveS + dz * driveC) > reach + 0.36) return;
  if (Math.abs(dx * driveC - dz * driveS) > driveWidth / 2 + reach + 0.36) return;
  return driveway;
}
