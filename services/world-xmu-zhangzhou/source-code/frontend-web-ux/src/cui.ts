import type { AddSolid } from "./hills";
import { local } from "./survey";
import gazebo from "../../../data/survey/cui-gazebo.json";

// 025. M and P both place the four round structures near the southern
// cove. F32 shows rock slabs but no public handrail or marked walkway.
// The rocks therefore confer no walking support over water.
export const rings = [
  { x: 624.8, z: -353.8, r: 2.87, h: 1.04 },
  { x: 630.66, z: -351.9, r: 3.31, h: 0.93 },
  { x: 632.62, z: -345.86, r: 2.53, h: 0.74 },
  { x: 637.43, z: -347.04, r: 2.11, h: 0.86 },
];
export const stones = [
  [620.1, -354.7, 1.01, 0.74],
  [621.5, -354.31, 0.72, 0.54],
  [622.37, -354.12, 0.74, 0.55],
  [627.48, -353.05, 0.78, 0.71],
  [628.04, -355.2, 0.85, 0.71],
  [628.94, -348.61, 0.91, 0.78],
  [630.02, -347.92, 0.79, 0.72],
  [635.13, -346.28, 0.71, 0.8],
  [626.36, -356.98, 1.29, 0.92],
  [626.46, -358.34, 1.05, 0.82],
  [626.76, -359.48, 1.22, 0.7],
  [626.94, -360.64, 0.87, 0.83],
  [627.21, -361.65, 0.91, 0.8],
  [627.69, -362.94, 1.19, 1.01],
  [627.89, -364.38, 1.35, 0.88],
  [628.48, -365.58, 1.1, 0.93],
  [628.68, -367.07, 1.27, 0.86],
] as const;

export const shelter = { x: 685, z: -444, yaw: Math.PI };
export const deckLevel = 0.172;
export const shelterBlocks = gazebo;
export function cuiDeck(x: number, z: number) {
  if (x < 681 || x > 689 || z < -458 || z > -439) return;
  const u = Math.abs(x - shelter.x),
    v = Math.abs(z - shelter.z);
  if (z <= shelter.z - 3.15 && u <= 0.79 && z >= -457.42) return deckLevel;
  if (u < 3.39 && u / Math.sqrt(3) + v < 3.898) return deckLevel;
}
// J08-04/08. The pale stones sit between the path, the planted berm
// and the narrower section of the channel. Heights are not surveyed.
export const boulders = [
  [620.84, -142.33, 4.29, 3.68, 3.72, 0xc6a36b, 0.78],
  [618.45, -144.11, 1.88, 1.51, 1.66, 0xc6a56c, 0.12],
  [596.32, -146, 3.58, 2.89, 2.94, 0xc8aa74, 0.35],
  [598.99, -144.5, 1.49, 1.01, 1.85, 0xac8d58, 0.18],
  [600.21, -145.1, 1.81, 0.88, 1.46, 0xb79c68, 0.31],
  [621.2, -152.58, 2.06, 1.6, 1.73, 0x9f926f, 0.73],
  [627.92, -157.02, 1.51, 1.07, 1.1, 0xb7ab84, 0.62],
] as const;
export function cuiSolids(add: AddSolid) {
  for (const a of [
    ...gazebo.roundstone0,
    ...gazebo.stone0,
    ...gazebo.stucco0,
    ...gazebo.roundwood0,
  ]) {
    const p = local(shelter, a[0]!, a[2]!);
    add(
      p.x,
      p.z,
      a[3]!,
      a[5]!,
      deckLevel - 0.38 + a[1]! + a[4]! / 2,
      deckLevel - 0.38 + a[1]! - a[4]! / 2,
      shelter.yaw + a[6]!,
    );
  }
  // Approximate the sloping hexagonal eaves with shrinking bands.
  for (let i = 0; i < 6; i++) {
    const d = 9.1 * (1 - i / 6);
    add(shelter.x, shelter.z, d * 0.866, d, 3.56 + i * 0.398, 3.13 + i * 0.398);
  }
  for (const [x, z, w, h, d, , yaw] of boulders) add(x, z, w * 0.88, d * 0.88, h * 0.88, 0, yaw);
  for (const { x, z, r, h } of rings) add(x, z, r * 0.86, r * 0.86, h, 0);
}
