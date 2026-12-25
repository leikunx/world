import type { WallPen } from "./wall-geometry";
// The OSM base curves are independent. Keep a compact copy so that the
// orbit viewer does not import the whole walking map to draw two towers.
import { BufferGeometry, Float32BufferAttribute } from "three";
import outlines from "../../../../../data/survey/landmark-shells/sails.json" with { type: "json" };

export const sails = outlines;
type Tower = (typeof sails)[number];
export type SailPoint = [number, number, number];
// Horizontal glass courses in the rendering, not occupied storey counts.
export const sailCourses = 66;
export const crownStart = 57;

export function sailRing(tower: Tower, course: number, standOff = 0) {
  const { x, z, h, p } = tower;
  const f = course / sailCourses;
  // Viewed from the beach, the curved edge retreats to the left. From
  // the playing field both tips point right. Use the NW shoulder of each
  // footprint as the spine. The amount of curvature is an estimate.
  const apex = p[tower.id === 564921672 ? 3 : 1]!;
  const cut = Math.max(0, (course - crownStart) / (sailCourses - crownStart));
  const scale = (1 + 0.058 * Math.sin(f * Math.PI) - 0.085 * f ** 4) * (1 - 0.93 * cut ** 1.68);
  const ring = p.map(([u, v]): SailPoint => {
    const dx = u! - x,
      dz = v! - z;
    const d = standOff / Math.hypot(dx, dz);
    return [
      (apex[0]! - x) * (1 - scale) + dx * (scale + d),
      course === 0 ? -0.46 : h * f,
      (apex[1]! - z) * (1 - scale) + dz * (scale + d),
    ];
  });
  return ring;
}

export function between(a: SailPoint, b: SailPoint, t: number): SailPoint {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function mesh(points: number[], index: number[]) {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(points, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// Closed blue glass shell with independent horizontal and vertical mullions.
// All callers use the same rings, including Blender and the night lighting.
export function facade(tower: Tower) {
  const n = tower.p.length,
    glass: number[] = [],
    faces: number[] = [],
    rails: number[] = [],
    trim: number[] = [],
    ribs: number[] = [],
    poles: number[] = [];
  const quad = (
    xyz: number[],
    indices: number[],
    a: SailPoint,
    b: SailPoint,
    c: SailPoint,
    d: SailPoint,
  ) => {
    const k = xyz.length / 3;
    xyz.push(...a, ...b, ...c, ...d);
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  let low = sailRing(tower, 0, 0.12);
  for (let i = 0; i <= sailCourses; i++) {
    const ring = sailRing(tower, i);
    for (const point of ring) glass.push(...point);
    if (i === 0) continue;
    const hi = sailRing(tower, i, 0.12);
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n,
        a = (i - 1) * n + j,
        b = (i - 1) * n + k;
      faces.push(a, b, b + n, a, b + n, a + n);
      const l = low[j]!,
        r = low[k]!,
        u = hi[j]!,
        v = hi[k]!;
      const h = i > crownStart ? 0.21 : 0.095;
      quad(rails, trim, between(l, u, 1 - h), between(r, v, 1 - h), v, u);
      const width = j === 1 || j === Math.floor(n * 0.63) ? 0.084 : 0.022;
      quad(ribs, poles, l, between(l, r, width), between(u, v, width), u);
    }
    low = hi;
  }
  const top = sailCourses * n;
  for (let j = 1; j < n - 1; j++) faces.push(0, j + 1, j, top, top + j, top + j + 1);
  return { glass: mesh(glass, faces), transoms: mesh(rails, trim), mullions: mesh(ribs, poles) };
}

// Only the solid skin is a landing surface. The decorative fins sit
// twelve centimetres beyond the glass and cannot support a player.
export function drawSails(c: WallPen, heightAt: (x: number, z: number) => number) {
  const { lot, ox, oz, axis, base, rooftop } = c;
  c.lot = "";
  for (const tower of sails) {
    c.place(tower.x, tower.z);
    c.base = heightAt(tower.x, tower.z);
    const { glass, transoms, mullions } = facade(tower);
    c.rooftop = true;
    c.add(glass, 0, 0, 0, 1, 1, 1, "#225580");
    c.rooftop = false;
    c.add(transoms, 0, 0, 0, 1, 1, 1, "#96b8c8");
    c.add(mullions, 0, 0, 0, 1, 1, 1, "#d5e4ee");
  }
  c.lot = lot;
  c.place(ox, oz, axis);
  c.rooftop = rooftop;
  c.base = base;
}
