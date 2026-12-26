import type { Point } from "./site";

// 002 · 俯25 and 俯19 frame 2. Coordinates increase toward the square
// on both axes. Normalised dimensions keep the four returns identical.
export const bedInset = 0.414;
const inner = bedInset,
  outer = 0.223;
export const bedWidth = 18.3,
  bedDepth = 10.36;
export function bedBoundary() {
  const ring: Point[] = [[1, 0]];
  for (let j = 0; j <= 20; j++) {
    const a = (j * Math.PI) / 40;
    ring.push([1 - inner * Math.sin(a), 1 - inner * Math.cos(a)]);
  }
  ring.push([0, 1]);
  for (let j = 0; j <= 10; j++) {
    const a = (j * Math.PI) / 20;
    ring.push([outer * (1 - Math.cos(a)), outer * (1 - Math.sin(a))]);
  }
  return ring;
}
export function bedFrame(x: number, direction: number) {
  const east = x < 115.5 ? 1 : -1;
  // Unrotated the cutout is at positive X and negative Z.
  const swap = east !== direction;
  const yaw = swap ? (-east * Math.PI) / 2 : east > 0 ? 0 : Math.PI;
  return { east, swap, yaw };
}

// Each slab covers one strip of the actual extruded profile. Keep them
// inside the former footprint. The same boxes are used by the path
// planner, foot and flight controls, camera, and previous save reader.
export function bedStrips(x: number, z: number, direction: number) {
  const { east } = bedFrame(x, direction);
  const marks = [...new Set(bedBoundary().map(([u]) => Math.round(u * 1e6) / 1e6))].sort(
    (a, b) => a - b,
  );
  return marks.slice(1).map((r, i) => {
    const l = marks[i]!;
    const lo = r >= outer ? 0 : outer - Math.sqrt(Math.max(0, outer ** 2 - (outer - r) ** 2));
    const hi = l <= 1 - inner ? 1 : 1 - Math.sqrt(Math.max(0, inner ** 2 - (1 - l) ** 2));
    return [
      x + east * bedWidth * ((l + r) * 0.5 - 0.5),
      z - direction * bedDepth * ((lo + hi) * 0.5 - 0.5),
      bedWidth * (r - l),
      bedDepth * (hi - lo),
    ] as const;
  });
}
