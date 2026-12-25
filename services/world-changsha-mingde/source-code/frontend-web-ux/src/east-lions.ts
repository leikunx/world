import { type Builder } from "./kit";
import { lionPlinth, offset, type Frame } from "./fixtures";

// Adapted from world-xmu, postcard-baicheng.ts, guardian(c.high = false).
// These measurements are centre and radius, in the original gate frame.
// The kit normalises each axis to 1. A unit icosahedron spans 2φ/√(1+φ²).
const phi = (1 + Math.sqrt(5)) / 2;
const diameter = (2 * phi) / Math.hypot(phi, 1);
export function guardian(b: Builder, side: number) {
  const { frame, scale, base } = lionPlinth(side);
  carving(b, frame, scale, base, true);
}

// Y13, 548–560s. Set the paws on the coping. The ground-level
// guardian includes its pedestal, but the bridge posts already have one.
export function railLion(b: Builder, frame: Frame, top: number) {
  const scale = 0.155;
  carving(b, frame, scale, top - 0.99 * scale, false);
}
function carving(b: Builder, frame: Frame, scale: number, base: number, plinth: boolean) {
  const granite = plinth ? 0xb0a593 : 0xcac8c2,
    stone = plinth ? 0xc8bfad : 0xd8d7cf,
    pale = plinth ? 0xdbd2be : 0xedece7;
  function place(
    shape: "block" | "lionFacet",
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    roll = 0,
    tilt = 0,
  ) {
    const [u, v] = offset(frame, x * scale, z * scale);
    b.add(
      shape,
      color,
      u,
      base + (y - h / 2) * scale,
      v,
      w * scale,
      h * scale,
      d * scale,
      frame[2],
      "plain",
      tilt,
      roll,
    );
  }
  function cut(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    roll = 0,
    tilt = 0,
  ) {
    place("lionFacet", x, y, z, w * diameter, h * diameter, d * diameter, color, roll, tilt);
  }

  // Keep the Baicheng stepped plinth and its inset. Raise only the table
  // surface enough to seat both haunches and both paws on the low poly mesh.
  if (plinth) {
    place("block", 0, 0.16, 0, 1.13, 0.34, 1.25, granite);
    place("block", 0, 0.58, 0, 0.99, 0.62, 1.09, stone);
    place("block", 0, 0.916, 0, 1.14, 0.182, 1.26, pale);
    place("block", 0, 0.557, 0.551, 0.73, 0.36, 0.019, 0xaca591);
    place("block", 0, 0.56, 0.566, 0.62, 0.275, 0.018, stone);
  }

  cut(0, 1.49, -0.032, 0.39, 0.59, 0.384, stone, 0, 0.29);
  cut(0, 1.74, 0.064, 0.471, 0.246, 0.402, pale);
  cut(0, 2.117, 0.077, 0.381, 0.398, 0.358, stone);
  cut(0, 1.739, 0.437, 0.076, 0.093, 0.06, granite);
  cut(0, 2.014, 0.394, 0.222, 0.057, 0.109, 0x635843);
  cut(0, 1.961, 0.394, 0.225, 0.059, 0.095, granite);
  cut(0, 2.141, 0.5, 0.109, 0.07, 0.067, 0x928571);
  for (const d of [-1, 1]) {
    const u = d * 0.246;
    cut(u, 1.228, -0.19, 0.218, 0.266, 0.29, stone);
    cut(u, 1.394, 0.286, 0.117, 0.357, 0.149, pale, 0, -0.147);
    cut(u, 1.064, 0.37, 0.149, 0.1, 0.179, stone);
    cut(d * 0.11, 2.084, 0.425, 0.146, 0.086, 0.094, pale);
    cut(d * 0.164, 2.21, 0.386, 0.069, 0.065, 0.041, 0x665844);
    cut(d * 0.164, 2.269, 0.368, 0.158, 0.054, 0.086, pale, d * 0.27);
    cut(d * 0.297, 2.39, 0.03, 0.12, 0.139, 0.117, stone);
  }
  for (let i = -7; i <= 7; i++) {
    const a = i * 0.32;
    cut(0.365 * Math.sin(a), 2.108 + 0.361 * Math.cos(a), 0, 0.114, 0.119, 0.147, granite);
  }
}
