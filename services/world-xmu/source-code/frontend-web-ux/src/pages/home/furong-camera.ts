import { furongHall } from "./furong-court";
import { sightBounds } from "./slope-camera";
import type { Support } from "./walk-surfaces";

// Graded Siming GLB. The render-only downpipes and sills extend beyond
// the building footprint, so a free lens can still look through solid trim.
const residenceYaw = 0.1882215053;
const windowSight = sightBounds([
  ...[
    [-259.609, -80.189],
    [-258.231, -80.451],
    [-256.249, -80.829],
    [-254.871, -81.091],
    [-252.889, -81.469],
  ].map(([x, z]) => [x!, 24.184, z!, 0.129, 15.86, 0.461, residenceYaw] as const),
  [-260.551, 17.004, -79.745, 2.16, 0.116, 0.515, residenceYaw],
  [-257.191, 17.004, -80.385, 2.16, 0.116, 0.515, residenceYaw],
  [-253.831, 17.004, -81.025, 2.16, 0.116, 0.515, residenceYaw],
]);

const c = Math.cos(furongHall.yaw);
const s = Math.sin(furongHall.yaw);
let roomSight: { floor: number; bounds: ReturnType<typeof sightBounds> } | undefined;
function counterSight(floor: number) {
  if (roomSight?.floor === floor) return roomSight.bounds;
  // Keep the lens on the dining-room side of the service run. The lower
  // partition alone lets the boom pass above it and behind the visual backs.
  const u = 1.675;
  const v = -27.55;
  const bounds = sightBounds([
    [
      furongHall.x + u * c + v * s,
      floor + 1.355,
      furongHall.z - u * s + v * c,
      29.67,
      2.71,
      2.34,
      furongHall.yaw,
    ],
  ]);
  roomSight = { floor, bounds };
  return bounds;
}

const railSight: ReturnType<typeof sightBounds> = [];
export function furongCameraSight(x: number, z: number, support: Support | undefined) {
  if (!support) {
    // Keep the shoulder active until a portrait-length boom is off the wing.
    if (x > -262 && x < -251 && z > -83.5 && z < -74.1) return windowSight;
    // The perimeter fence already has stepped, collision-checked panels.
    // The shoulder must stay on the same side until its return arc clears them.
    if (x > -261 && x < -233 && z > -104.7 && z < -94.4) return railSight;
    return;
  }
  if (support.floor !== 1 || support.deck.count || x < -298 || x > -260 || z > -157) return;
  const dx = x - furongHall.x;
  const dz = z - furongHall.z;
  const u = dx * c - dz * s;
  const v = dx * s + dz * c;
  if (u >= -16 && u <= 19.82 && v >= -30.84 && v <= -22) return counterSight(support.y);
}
