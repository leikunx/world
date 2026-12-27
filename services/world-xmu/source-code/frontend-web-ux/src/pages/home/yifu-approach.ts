import { frameAt } from "./lot-kit";

// Center and outward bearing of side 1 of the lobby block in yifu.ts.
const faceX = -636.7242;
const faceZ = -410.1633;
const yaw = Math.PI / 2 - 0.416;
const sin = Math.sin(yaw);
const cos = Math.cos(yaw);
const at = frameAt(faceX, faceZ, yaw);

export const yifuFront = {
  key: "b382466",
  name: "逸夫楼",
  x: faceX,
  z: faceZ,
  yaw,
  // Leave enough room for the sign and both doors in portrait first person.
  walk: at(0, 11.9),
  look: at(0, 5.535),
  pitch: -0.15,
};

export function yifuWalk(key: string) {
  if (key !== yifuFront.key) return;
  const { walk, look, pitch } = yifuFront;
  return { walk, look, pitch };
}

export function yifuApproach(px: number, pz: number): string | undefined {
  // Match the space in front of the glass doors and their canopy.
  const dx = px - faceX;
  const dz = pz - faceZ;
  const depth = dx * sin + dz * cos;
  if (depth > 0 && depth <= 13.2 && Math.abs(dx * cos - dz * sin) <= 4.5) return yifuFront.key;
}
