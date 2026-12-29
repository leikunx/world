export type Point = [number, number];
export type Vec = [number, number, number];

export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + t * (b - a);

// Integer arithmetic and seed order determine the existing procedural layouts.
export const sample = (id: number) => {
  let n = Math.imul(id ^ 0x58261, 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

export function transform(x: number, z: number, a: number, u: number, v: number): Point {
  return [x + Math.cos(a) * u - Math.sin(a) * v, z + Math.sin(a) * u + Math.cos(a) * v];
}
export function local(x: number, z: number, at: { x: number; z: number }, angle: number): Point {
  return transform(0, 0, -angle, x - at.x, z - at.z);
}
export function closest(x: number, z: number, a: Point, b: Point) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1];
  const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
export function inside(x: number, z: number, polygon: Point[]) {
  let yes = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [a, b] = polygon[i]!,
      [c, d] = polygon[j]!;
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) yes = !yes;
  }
  return yes;
}
