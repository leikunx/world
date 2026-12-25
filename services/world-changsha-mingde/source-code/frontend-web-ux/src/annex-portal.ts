import type { Facade } from "./kit";
import { pitchY } from "./field-plan";

// 080. From the bend, the light lintel turns onto the west wall above
// an open corner. Both the reveal and the window spacing are inferred
// from 跑25 at 87.27 s. No passage to the street is established.
const clay = 0xba6854,
  frost = 0xe3ded7,
  stone = 0xb9b3ac,
  line = 0x9a9490;
const wall = 0x8b8990,
  recess = 0x4a4547,
  pane = 0x555d65;
const core = -0.66,
  back = 2.09,
  left = -7.14,
  right = 7.14,
  front = -5.83,
  rear = 5.83;
export const portalSoffit = 8.07,
  westRoof = 14.68,
  lowerRoof = 10.64;
const seam = 4.18;

// Extents in the frame of the brick tower. Sharing the wall sections
// lets a pilot see and fly under the same deep overhang.
export const portalMass = [
  [core, right, front, rear, seam, westRoof, clay],
  [left, core, back, rear, seam, lowerRoof, frost],
  [left, core, front, back, portalSoffit, lowerRoof, frost],
] as const;
export const portalFoot = [
  [core, 5.32, -5.1, -4.72, pitchY, seam, clay],
  [core, -0.18, -4.72, back, pitchY, seam, clay],
  [left, core, back, 2.45, pitchY, seam, frost],
] as const;
export function portal(f: Facade, low: boolean) {
  const box = (color: number, x: number, y: number, z: number, w: number, h: number, d: number) =>
    f("block", color, x, y, z, w, h, d);
  for (const [a, b, l, r, y, h, color] of [...portalMass, ...portalFoot]) {
    f(
      "block",
      color,
      (a + b) / 2,
      y,
      (l + r) / 2,
      b - a,
      h - y,
      r - l,
      color === clay ? "brick" : "stone",
    );
  }
  // Weathered tower deck and parapet. The gym's blue ridge remains higher.
  const middle = (core + right) / 2;
  box(0x837969, middle, westRoof, 0, right - core + 0.22, 0.13, 11.86);
  for (const s of [-1, 1]) {
    box(frost, middle, westRoof + 0.13, s * 5.82, right - core + 0.23, 0.43, 0.19);
    box(frost, s < 0 ? core : right, westRoof + 0.13, 0, 0.19, 0.435, 11.79);
  }
  box(0xab9f92, (left + core) / 2, lowerRoof, 0, 6.67, 0.154, 11.92);
  box(frost, (left + core) / 2, 10.794, front, 6.73, 0.177, 0.229);
  box(frost, left, 10.794, 0, 0.203, 0.177, 11.87);
  box(frost, (left + core) / 2, 10.794, rear, 6.73, 0.177, 0.229);
  // Light soffit, a darker recess and a continuous fold across both faces.
  box(0xc1b8ad, (left + core) / 2, portalSoffit - 0.039, (front + back) / 2, 6.614, 0.08, 8.058);
  box(0x95897e, (left + core) / 2, portalSoffit + 0.176, front - 0.044, 6.48, 0.117, 0.147);
  box(0x95897e, left - 0.043, portalSoffit + 0.176, 0, 0.15, 0.117, 11.74);
  const band = (x: number, y: number, z: number, length: number, n: number, turn = false) => {
    const strip = (
      color: number,
      u: number,
      a: number,
      w: number,
      h: number,
      d: number,
      push: number,
    ) => {
      if (turn) box(color, x - push, a, z + u, d, h, w);
      else box(color, x + u, a, z - push, w, h, d);
    };
    strip(0x9b8780, 0, y, length, 0.87, 0.087, 0.038);
    for (let i = 0; i < n; i++) {
      const u = length * ((i + 0.5) / n - 0.5);
      strip(i % 3 ? 0x6a5653 : 0x74605e, u, y + 0.071, length / n - 0.047, 0.722, 0.064, 0.096);
    }
    strip(frost, 0, y - 0.103, length + 0.15, 0.105, 0.27, 0.046);
  };
  band(-3.92, 9.01, front, 6.26, 12);
  band(left, 9.01, -0.11, 11.36, 21, true);
  // Framed opening in the shade, shown as closed. Keep the clear apron.
  box(wall, -3.82, pitchY, back - 0.021, 5.76, 6.51, 0.066);
  box(recess, -2.755, pitchY, back - 0.092, 2.45, 3.22, 0.113);
  for (const s of [-1, 1]) {
    const x = -2.755 + s * 0.548;
    box(0x626b71, x, pitchY + 0.08, back - 0.175, 1.047, 2.43, 0.082);
    box(frost, -2.755 + s * 1.163, pitchY, back - 0.176, 0.14, 3.32, 0.15);
    if (!low) box(0xdedcd1, -2.755 + s * 0.105, pitchY + 0.98, back - 0.226, 0.032, 0.58, 0.034);
  }
  box(frost, -2.755, pitchY + 3.18, back - 0.175, 2.51, 0.166, 0.166);
  box(0xc6c6c0, -2.755, pitchY + 2.494, back - 0.166, 2.29, 0.087, 0.105);
  for (const y of [0.84, 4.12, 7.84]) {
    box(line, -3.92, y, back - 0.113, 6.45, 0.102, 0.099);
    // The underside is open. End the lowest course at the return jamb.
    const end = y < seam - 0.1 ? 2.45 : rear;
    box(line, left - 0.04, y, (back + end) / 2, 0.121, 0.102, end - back + 0.17);
  }
  box(stone, left - 0.045, pitchY, back + 0.075, 0.21, 10.954, 0.312);
  box(0xcfc3b9, core - 0.025, pitchY, -4.991, 0.168, 10.901, 0.207);
  box(frost, core + 0.064, seam, front - 0.063, 0.144, 10.5, 0.136);
  box(stone, core + 2.985, pitchY, -5.121, 5.992, 0.528, 0.067);
  // A single upright stack faces the track, instead of curtain glazing.
  const opening = (x: number, y: number, z: number, sign: number, w: number, h: number) => {
    box(recess, x, y, z + sign * 0.037, w, h, 0.106);
    f("block", pane, x, y + 0.056, z + sign * 0.096, w - 0.122, h - 0.136, 0.047, "glass");
    box(stone, x, y - 0.08, z + sign * 0.053, w + 0.186, 0.097, 0.233);
    box(0xb1a79f, x, y + 0.031, z + sign * 0.127, 0.053, h - 0.064, 0.047);
    if (!low) box(0xcdc8bb, x, y + 0.67 * h, z + sign * 0.13, w - 0.043, 0.045, 0.047);
  };
  for (const y of [-0.63, 2.08, 6.96, 10.85]) {
    opening(1.233, y, y < seam ? -5.105 : front, -1, 0.998, 1.38);
  }
  for (const i of [0, 1, 2])
    for (const x of [1.36, 4.94]) opening(x, 5.11 + 3.45 * i, rear, 1, 1.853, 1.45);
  // A narrow return and drain pipe catch the sunlight on the brick corner.
  f("column", 0xcbc5ba, core + 0.41, seam - 0.01, front - 0.137, 0.083, 10.73, 0.083);
  if (!low)
    for (let i = 0; i < 5; i++)
      box(0x8a8281, core + 0.41, seam + 1.14 + i * 2.11, front - 0.099, 0.142, 0.053, 0.15);
}
