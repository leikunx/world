import { map } from "./geography";
import { bayWidth, frontagePlan, publicPorch } from "./porch-plan";

export const keliKey = "b382480";
const building = 560033661;
// End between the porch steps and the edge of the road.
const standOff = 3.35;

function porch() {
  const outline = map.buildings.find(([id]) => id === building)?.[2];
  // The street-facing porch in the game model provides a host-building arrival.
  const face = outline && frontagePlan(outline, bayWidth(building), building)[2];
  if (!face) return;
  const door = publicPorch(building, face);
  if (door === undefined) return;
  const { yaw } = face;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const x = face.x + door * cos;
  const z = face.z - door * sin;
  return {
    x,
    z,
    cos,
    sin,
    walk: {
      x: x + standOff * sin,
      z: z + standOff * cos,
      entrance: { x: x + 0.63 * sin, z: z + 0.63 * cos },
      yaw: -yaw,
      pitch: -0.02,
    },
  };
}

const front = porch();

export function keliWalk(key: string) {
  return key === keliKey ? front?.walk : undefined;
}

export function keliApproach(x: number, z: number) {
  if (!front) return;
  const dx = x - front.x;
  const dz = z - front.z;
  const ahead = dx * front.sin + dz * front.cos;
  const across = dx * front.cos - dz * front.sin;
  if (ahead >= 0.65 && ahead <= standOff + 1.05 && Math.abs(across) <= 2.3) return keliKey;
}
