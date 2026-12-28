import { BufferGeometry, Float32BufferAttribute } from "three";
import type { Campus } from "./campus";
import { map, type Pair } from "./geography";
import { GradedPaving } from "./graded-paving";

const [, width, , points] = map.roads.find(([id]) => id === 479151628)!;
const start = points[1]!,
  end = points[2]!;
const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
const dx = (end[0] - start[0]) / length,
  dz = (end[1] - start[1]) / length;
const shoulder = width / 2;

function slopePoint(along: number, across: number): Pair {
  return [start[0] + dx * along - dz * across, start[1] + dz * along + dx * across];
}

const shortGrass = new BufferGeometry();
const blades: number[] = [];
for (let i = 0; i < 13; i++) {
  const angle = i * 2.4;
  const spread = 0.032 * i;
  const x = Math.cos(angle) * spread;
  const z = Math.sin(angle) * spread;
  const ax = x + Math.sin(angle) * 0.024;
  const az = z - Math.cos(angle) * 0.024;
  const bx = x - Math.sin(angle) * 0.024;
  const bz = z + Math.cos(angle) * 0.024;
  const tip = [x * 1.21, 0.17 + 0.085 * Math.sin(i * 3.6), z * 1.21];
  blades.push(ax, 0, az, bx, 0, bz, ...tip, bx, 0, bz, ax, 0, az, ...tip);
}
shortGrass.setAttribute("position", new Float32BufferAttribute(blades, 3));
shortGrass.computeVertexNormals();

// The review walk shows a soft verge opposite the built frontage. Keep the
// scale and road alignment from OSM 479151628. The soil and scrub are visual
// estimates within the existing terrain and stop short of both junctions.
export function teachingStreet(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const paving = new GradedPaving(c);
  const inside: Pair[] = [],
    outside: Pair[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const along = 9 + (length - 12) * t;
    const inner = shoulder + 0.43 + 0.1 * Math.sin(i * 2.7);
    const depth = 0.17 + Math.sin(t * Math.PI) * (0.51 + 0.28 * Math.sin(i * 1.6));
    inside.push(slopePoint(along, inner));
    outside.push(slopePoint(along, inner + depth));
  }
  paving.polygon(
    [...inside, ...outside.reverse()],
    0.016,
    "#827d60",
    (x, z) => 1 + 0.16 * Math.sin(x * 2.1 + z) + 0.1 * Math.sin(x * 0.41 + z * 1.8),
  );
  paving.finish();

  const { lot, rooftop, base, ox, oz, axis } = c;
  c.lot = "";
  c.rooftop = false;
  c.base = undefined;
  c.place();
  const shades = ["#6d7844", "#7c814d", "#7b8d4d"];
  for (let along = 10, i = 0; along < length - 3; along += 1.65 + 1.1 * Math.sin(i * 2.4), i++) {
    if (i % 5 === 4) continue;
    const [x, z] = slopePoint(along, shoulder + 1.43 + 0.37 * Math.cos(i * 3.1));
    const size = 0.64 + 0.33 * Math.sin(0.92 + i * 1.77);
    c.add(shortGrass, x, 0.012, z, size, size, size, shades[i % shades.length]!, i * 2.4);
  }
  c.lot = lot;
  c.rooftop = rooftop;
  c.base = base;
  c.place(ox, oz, axis);
}
