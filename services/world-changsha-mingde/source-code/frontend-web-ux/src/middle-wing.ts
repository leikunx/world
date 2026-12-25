import type { Builder } from "./kit";
import { clearHeight, levelY, slab, type School, wall } from "./school-plan";

const concrete = 0xaca9a4,
  brick = 0xb46853,
  glass = 0x7c898c,
  reveal = 0x504b47,
  sill = 0xbab8b1;

// From the court, the roof and the opening are both offset to the right
// of centre (光26, 26.5 s). Build the window through the partition and
// finish the back so that it works from a desk as well as from the court.
export function middleEnd(b: Builder, p: School) {
  const x = p.left,
    z = (p.face + p.rear) / 2;
  const opening = z + 0.86;
  const a = opening - 1.16,
    c = opening + 1.16;
  function panel(start: number, end: number, y: number, h: number) {
    const mid = (start + end) / 2;
    b.box(brick, x, y, mid, wall, h, end - start, 0, "brick");
    b.box(0xfbf8ef, x + wall / 2 + 0.006, y, mid, 0.012, h, end - start);
  }
  for (let k = 0; k < p.n; k++) {
    const y = levelY(k);
    // Keep the ground-floor ends of both open galleries passable.
    const lo = k ? p.face : p.front - wall,
      hi = k ? p.rear : p.back + wall;
    panel(lo, a, y, clearHeight);
    panel(c, hi, y, clearHeight);
    panel(a, c, y, 1.13);
    panel(a, c, y + 2.82, clearHeight - 2.82);
    b.box(reveal, x + 0.015, y + 1.13, opening, 0.108, 1.69, 2.32);
    b.box(glass, x + 0.015, y + 1.2, opening, 2.18, 1.56, 0.125, -Math.PI / 2, "glass");
    b.box(sill, x - 0.041, y + 1.077, opening, 0.37, 0.092, 2.45);
    b.box(concrete, x - 0.042, y + clearHeight, z, 0.376, slab, 13.64);
    if (!b.low) {
      b.box(0x73706d, x - 0.235, y + clearHeight - 0.052, z, 0.11, 0.052, 13.25);
      for (const dz of [-0.54, 0, 0.54])
        b.box(0x625f5b, x + 0.01, y + 1.154, opening + dz, 0.17, 1.64, 0.044);
      b.box(0x736d67, x + 0.005, y + 2.43, opening, 0.17, 0.052, 2.29);
    }
  }
  for (const dz of [-6.73, -0.3, 2.02, 6.73]) {
    b.box(concrete, x - 0.115, 0.08, z + dz, 0.39, 18.49, 0.395);
    if (!b.low) b.box(0x93918e, x - 0.304, 0.14, z + dz, 0.028, 18.34, 0.242);
  }
  // Long unlit display. The sources establish no legible message.
  b.box(0x544a43, x - 0.413, 3.72, z, 0.233, 1.08, 13.29);
  b.box(0x282327, x - 0.547, 3.77, z, 0.064, 0.97, 13.14);
  b.box(0x847567, x - 0.45, 4.81, z, 0.383, 0.05, 13.35);
  if (!b.low)
    for (let j = -6; j <= 6; j++) b.box(0x403739, x - 0.585, 3.8, z + j * 1.003, 0.02, 0.91, 0.014);
}

// The dark pitched roof starts behind a higher masonry parapet. The
// central gap is open to the sky, including from above and in silhouette.
export function splitGable(b: Builder, p: School) {
  const x = p.left,
    z = (p.face + p.rear) / 2;
  const north = z - 7.1,
    south = z + 7.1;
  const a = z - 0.285,
    c = z + 1.995;
  b.box(concrete, x - 0.12, 18.515, z, 0.39, 0.47, 14.2);
  for (const [i, j, side] of [
    [north, a, -1],
    [south, c, 1],
  ] as const) {
    b.add(
      "gableSlope",
      concrete,
      x - 0.12,
      18.975,
      (i + j) / 2,
      0.39,
      2.605,
      Math.abs(j - i),
      side < 0 ? 0 : Math.PI,
    );
    b.beam("block", sill, [x - 0.12, 18.99, i], [x - 0.12, 21.6, j], 0.48, 0.118);
    b.box(sill, x - 0.12, 19.61, j, 0.46, 2.03, 0.129);
  }
  b.box(concrete, x - 0.12, 18.979, z + 0.855, 0.39, 0.671, 2.28);
  b.box(0x8b8e88, x + 0.08, 19.61, z + 0.855, 0.83, 0.134, 2.35);
  b.box(0xe3e0d5, x + 0.19, 19.72, z + 0.855, 0.568, 1.79, 0.494);
  b.box(0xf1f0e7, x + 0.19, 21.5, z + 0.855, 0.649, 0.12, 0.56);
  // A shallow recessed roof covers the west bay behind the notch.
  b.box(0x89878a, x + 1.06, 18.5, z, 2.18, 0.46, 14.02, 0, "roof");
  b.box(sill, x + 0.77, 18.456, z, 2.56, 0.19, 14.24);
}
