import { BoxGeometry, type BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { distantShapes } from "./detail-shapes";
import type { WallPen } from "./wall-geometry";

const block = (x: number, y: number, z: number, w: number, h: number, d: number) =>
  new BoxGeometry(w, h, d).translate(x, y, z);

// Brick or ashlar surrounds, with a projecting drip and sill. Each assembly
// has its own instanced prototype, including in the editable Blender model.
const lintel = block(0, 1.19, 0, 1.88, 0.256, 0.23);
const p = lintel.getAttribute("position");
for (let i = 0; i < p.count; i++) if (p.getY(i) > 1.19) p.setX(i, p.getX(i) * 1.14);
lintel.computeVertexNormals();
const surround = mergeGeometries([
  block(0, -1.087, 0, 1.91, 0.135, 0.27),
  ...[-1, 1].map((s) => block(s * 0.795, 0, -0.018, 0.162, 2.15, 0.191)),
  lintel,
  block(0, 1.34, 0.017, 2.21, 0.065, 0.297),
]);
const sash = mergeGeometries([
  ...[-1, 1].map((s) => block(s * 0.68, 0, 0, 0.073, 2.11, 0.086)),
  ...[-1.008, 0.493, 1.01].map((y) => block(0, y, 0, 1.342, 0.072, 0.083)),
  block(0, -0.243, 0, 0.074, 1.45, 0.087),
]);
distantShapes.set(sash, block(0, 0, 0, 0.083, 2.1, 0.086));
const bars = mergeGeometries(
  Array.from({ length: 7 }, (_, i) => block((i - 3) * 0.174, 0, 0, 0.023, 2, 0.031)),
);
const trim = "#85432d",
  stone = "#deceaf";

export function casement(
  c: WallPen,
  x: number,
  y: number,
  z: number,
  brick: boolean,
  scale = 1,
  screen = false,
  height = 1,
) {
  c.box(x, y, z + 0.042, 1.405 * scale, 2.12 * height, 0.105, "#385769");
  c.add(surround, x, y, z + 0.102, scale, height, 1, brick ? trim : "#7e402e");
  c.add(sash, x, y, z + 0.131, scale, height, 1, "#f0e4cc");
  if (!brick) c.box(x, y - 1.049 * height, z + 0.211, 1.76 * scale, 0.087, 0.166, stone);
  if (screen) c.add(bars, x, y, z + 0.196, scale, height, 1, "#332f2a");
}

// Alternate stretcher and header blocks at the corners. A narrow red
// course shows through between the stones on the long brick elevations.
function quoin(sign: number) {
  const courses: BufferGeometry[] = [];
  for (let j = 0; j < 12; j++) {
    const width = j % 2 ? 0.281 : 0.522;
    courses.push(block(-sign * (width / 2 - 0.058), 0.164 + j * 0.323, 0, width, 0.299, 0.118));
  }
  const dressed = mergeGeometries(courses);
  distantShapes.set(dressed, block(-sign * 0.153, 1.939, 0, 0.412, 3.88, 0.113));
  return dressed;
}
const left = quoin(-1),
  right = quoin(1);
export function courses(
  c: WallPen,
  x: number,
  z: number,
  width: number,
  levels: number,
  brick: boolean,
  end = false,
) {
  const tint = brick ? trim : stone;
  c.box(x, 0.328, z + 0.081, width + 0.25, 0.481, 0.201, "#b2a085");
  for (let j = 0; j < levels; j++) {
    const y = 0.44 + j * 3.89;
    c.add(left, x - width / 2, y, z + 0.057, 1, 1, 1, brick ? "#a2553a" : stone);
    c.add(right, x + width / 2, y, z + 0.057, 1, 1, 1, brick ? "#a2553a" : stone);
    if (j === levels - 1) continue;
    c.box(x, y + 3.73, z + 0.1, width + 0.24, 0.129, 0.24, tint);
    c.box(x, y + 3.596, z + 0.044, width + 0.187, 0.14, 0.17, end ? "#a1664f" : "#843f2d");
  }
}

// The doors are closed in the walk. Make the arched ironwork stand
// forward of the dark reveal but inset from the stone portal.
export function ironGate(c: WallPen, u: number, z: number, r: number) {
  const n = r > 1.5 ? 10 : 5,
    span = r * 0.89;
  for (let i = -n; i <= n; i++) {
    const dx = (span * i) / (n + 0.48);
    const h = 2.46 + 1.0769 * Math.sqrt(1 - (dx / span) ** 2);
    c.box(u + dx, (h + 0.206) / 2, z, i % 5 ? 0.039 : 0.083, h - 0.206, 0.062, "#1f2323");
    c.box(u + dx, h - 0.144, z + 0.046, 0.052, 0.122, 0.054, "#c2975c");
  }
  for (const y of [0.38, 1.34, 2.403]) c.box(u, y, z, span * 2, 0.089, 0.091, "#262629");
  const count = r > 1.5 ? 4 : 2;
  for (let k = 0; k < count; k++) {
    const center = u + span * ((2 * k + 1) / count - 1);
    for (const h of [0.875, 1.89])
      for (const s of [-1, 1])
        for (const t of [-1, 1])
          c.box(
            center + s * 0.106,
            h + t * 0.133,
            z + 0.056,
            0.045,
            0.352,
            0.052,
            "#b69861",
            0,
            s * t * 0.67,
          );
  }
}

const pot = mergeGeometries(
  Array.from({ length: 7 }, (_, k) => [
    block(k - 3, 0.27, 0, 0.282, 0.55, 0.133),
    block(k - 3, 0.364, 0, 0.48, 0.248, 0.175),
    block(k - 3, 0.651, 0, 0.288, 0.234, 0.138),
  ]).flat(),
);
distantShapes.set(pot, block(0, 0.437, 0, 6.95, 0.393, 0.121));
export function balustrade(
  c: WallPen,
  x: number,
  y: number,
  z: number,
  width: number,
  spindles: boolean,
) {
  c.box(x, y + 0.028, z, width, 0.16, 0.362, "#bba988");
  c.box(x, y + 0.883, z, width, 0.136, 0.235, "#bea983");
  c.box(x, y + 0.798, z, width, 0.071, 0.211, "#39554b");
  if (spindles) c.add(pot, x, y + 0.065, z, width / 8, 0.947, 1, "#346657");
  else {
    // The optional celadon sleeves arrive only at close range. Retain the
    // seven solid cores in every bay, also on mobile and cold approaches.
    for (let j = -3; j <= 3; j++)
      c.box(x + (j * width) / 8, y + 0.414, z, 0.126, 0.88, 0.132, "#346657");
  }
}

// Only the frame can be read in the reference. Keep its tablet clear
// until the strokes can be traced to a verified photograph.
export function tablet(c: WallPen, y: number, z: number, brick: boolean) {
  c.box(0, y, z, 2.53, 0.922, 0.117, brick ? trim : "#bda177");
  c.box(0, y, z + 0.056, 2.28, 0.689, 0.069, "#c8b999");
}
