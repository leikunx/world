import { BufferGeometry, DoubleSide, Float32BufferAttribute, MeshLambertMaterial } from "three";
import { branch } from "../postcard-garden";
import type { Site } from "./frame";

type Point = readonly [x: number, y: number, z: number];
type Profile = (z: number) => number;
type Part = { shape: BufferGeometry; color: string };

const wallX = 9.64;
const wallBack = -0.54;
const stoneColors = ["#b1a18a", "#c6b698", "#bdae93", "#a99c87", "#cebda0"];
const leafColors = ["#46563a", "#607748", "#889855"];
const stoneFinish = new MeshLambertMaterial();
const leafFinish = new MeshLambertMaterial({ side: DoubleSide });
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function parts(colors: string[], vertices: number[][], finish: MeshLambertMaterial): Part[] {
  return colors.map((color, i) => {
    const shape = new BufferGeometry();
    shape.setAttribute("position", new Float32BufferAttribute(vertices[i]!, 3));
    shape.computeVertexNormals();
    shape.userData.finish = finish;
    return { shape, color };
  });
}

function triangle(vertices: number[], a: Point, b: Point, c: Point) {
  for (const [x, y, z] of [a, b, c]) vertices.push(x - wallX, y, z);
}

// The exposed sides of each stone have a shallow bevel and a broad split
// face. The back closes inside the continuous retaining wall.
function slab(
  out: number[],
  from: number,
  to: number,
  bottom: Profile,
  top: Profile,
  face: number,
  skewFrom: number,
  skewTo: number,
  phase: number,
) {
  const corners = [
    [0, 0.22],
    [0.13, 0],
    [0.78, 0],
    [1, 0.13],
    [1, 0.78],
    [0.84, 1],
    [0.19, 1],
    [0, 0.76],
  ] as const;
  function point(u: number, v: number, x: number): Point {
    const z = mix(from + (v - 0.5) * skewFrom, to + (v - 0.5) * skewTo, u);
    return [x, mix(bottom(z) + 0.013, top(z) - 0.014, v), z];
  }
  const edge = corners.map(([u, v]) => point(u, v, 9.52));
  const front = corners.map(([u, v], i) =>
    point(mix(0.49, u, 0.89), mix(0.48, v, 0.84), face + 0.022 * Math.sin(i * 1.81 + phase)),
  );
  const peak = point(0.43, 0.53, face - 0.016);
  const back = edge.map(([, y, z]) => [9.92, y, z] as const);
  const end = point(0.49, 0.48, 9.92);
  for (let i = 0; i < corners.length; i++) {
    const j = (i + 1) % corners.length;
    triangle(out, peak, front[i]!, front[j]!);
    triangle(out, front[i]!, edge[j]!, front[j]!);
    triangle(out, front[i]!, edge[i]!, edge[j]!);
    triangle(out, edge[i]!, back[i]!, back[j]!);
    triangle(out, edge[i]!, back[j]!, edge[j]!);
    triangle(out, end, back[j]!, back[i]!);
  }
}

function bankStone(foot: number) {
  const vertices = stoneColors.map((): number[] => []);
  const seams: Profile[] = [
    () => -0.22,
    (z) => 0.51 + 0.14 * Math.sin(z * 1.87),
    (z) => 1.25 + 0.19 * Math.sin(z * 1.17 + 0.61),
    (z) => 2.07 + 0.18 * Math.sin(z * 1.72 - 0.19),
    (z) => 3.02 + 0.13 * Math.cos(z * 1.27 + 0.32),
  ];
  const joints = [
    [0, 0.12, 0.32, 0.46, 0.61, 0.8, 1],
    [0, 0.08, 0.23, 0.39, 0.58, 0.73, 0.91, 1],
    [0, 0.18, 0.31, 0.55, 0.64, 0.84, 1],
    [0, 0.14, 0.35, 0.52, 0.75, 0.92, 1],
  ];
  for (const [row, cuts] of joints.entries()) {
    for (let i = 0; i < cuts.length - 1; i++) {
      const phase = row * 4.71 + i * 2.41;
      const lean = (u: number) => (u === 0 || u === 1 ? 0 : 0.22 * Math.sin(19 * u + row));
      const a = cuts[i]!,
        b = cuts[i + 1]!;
      slab(
        vertices[(i * 3 + row) % stoneColors.length]!,
        mix(wallBack, foot, a) + 0.009,
        mix(wallBack, foot, b) - 0.009,
        seams[row]!,
        seams[row + 1]!,
        9.429 + 0.017 * Math.cos(phase),
        lean(a),
        lean(b),
        phase,
      );
    }
  }
  // A tall, worn slab at the toe follows the silhouette in 414/实拍267.
  slab(
    vertices[1]!,
    foot - 1.12,
    foot - 0.048,
    () => -0.18,
    (z) => 1.47 + 0.32 * (z - (foot - 1.12)),
    9.388,
    0.24,
    0,
    2.4,
  );
  return parts(stoneColors, vertices, stoneFinish);
}

function leaflet(out: number[], [x, y, z]: Point, length: number, heading: number, fold: number) {
  const dy = length * Math.sin(heading),
    dz = length * Math.cos(heading);
  const start: Point = [x, y, z];
  const tip: Point = [x + fold, y + dy, z + dz];
  const ridge: Point = [x - 0.025, y + 0.52 * dy, z + 0.52 * dz];
  const left: Point = [x + 0.018, y + 0.42 * dy - 0.26 * dz, z + 0.42 * dz + 0.26 * dy];
  const right: Point = [x + 0.016, y + 0.46 * dy + 0.24 * dz, z + 0.46 * dz - 0.24 * dy];
  triangle(out, start, left, ridge);
  triangle(out, ridge, left, tip);
  triangle(out, ridge, tip, right);
  triangle(out, start, ridge, right);
}

const vines = [
  [0.22, 0.66, 0.12],
  [0.51, 0.89, -0.21],
  [2.92, 0.79, 0.19],
  [3.4, 1.28, -0.21],
  [3.7, 1.04, 0.2],
  [4.98, 0.78, -0.21],
] as const;

// The exposed leaves and wall crest are visible in 414/实拍267. The
// exact plant positions are estimated within the existing bank footprint.
const tufts = [
  [0.21, 3.18, 0.31, 0.31, 2.97],
  [0.61, 3.34, 0.39, 0.49, 2.97],
  [2.68, 3.14, 0.35, 0.32, 2.85],
  [3.19, 3.38, 0.47, 0.59, 2.85],
  [3.73, 3.19, 0.31, 0.44, 2.86],
  [4.93, 3.18, 0.31, 0.37, 2.94],
  [5.25, 1.09, 0.29, 0.25, 0.48],
] as const;

function vinePoint(z: number, drop: number, drift: number, t: number): Point {
  return [9.392 + 0.31 * (1 - t) ** 8, 3.14 - drop * t, z + drift * t + 0.065 * Math.sin(t * 9)];
}

function bankLeaves(high: boolean) {
  const vertices = leafColors.map((): number[] => []);
  // Small clumps follow the wall crest. The existing trees provide the
  // upper silhouette, leaving the turn and the rail visible below it.
  for (const [z, y, ry, rz] of tufts) {
    const count = high ? 38 : 26;
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + z;
      const r = Math.sqrt((i + 0.5) / count);
      const x = 9.64 + 0.1 * Math.sin(i * 2.18 + z);
      const point: Point = [x, y + ry * r * Math.cos(a), z + rz * r * Math.sin(a)];
      const length = 0.098 + 0.13 * (0.5 + 0.5 * Math.sin(i * 3.41));
      leaflet(vertices[i % leafColors.length]!, point, length, a + 0.7, 0.11 * Math.cos(a * 1.7));
    }
  }
  for (const [z, drop, drift] of vines) {
    const count = high ? 13 : 9;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.4) / count;
      const a = i % 2 ? 3.8 : -0.39;
      const length = mix(0.21, 0.096, t) * (0.86 + 0.14 * Math.sin(z + 3.1 * i));
      leaflet(vertices[i % leafColors.length]!, vinePoint(z, drop, drift, t), length, a, -0.01);
    }
  }
  return parts(leafColors, vertices, leafFinish);
}

let stones: Part[] | undefined;
const leaves = new Map<boolean, Part[]>();

export function europeCentreBank(s: Site, low: number, foot: number) {
  const center = (wallBack + foot) / 2;
  const length = foot - wallBack;
  // Retain the collision volume of the original wall. The stone faces and
  // every leaf stay to the right of the stair and landing edge (x = 9.36).
  s.block(wallX, center, 0.58, length, low - 0.23, low + 2.88);
  s.box(9.73, center, 0.38, length, low - 0.23, low + 2.88, "#978670");

  stones ??= bankStone(foot);
  for (const { shape, color } of stones) s.c.add(shape, wallX, low, 0, 1, 1, 1, color);

  s.c.scene.userData.artDetail?.(true);
  function twig([x, y, z]: Point, [endX, endY, endZ]: Point, radius: number) {
    branch(s.c, x, low + y, z, endX - x, endY - y, endZ - z, radius, "#655b3e");
  }
  for (const [z, y, ry, rz, root] of tufts) {
    const fork: Point = [9.66, Math.max(y - ry * 0.44, root + 0.1), z + 0.04];
    twig([9.77, root, z], fork, 0.021);
    twig(fork, [9.59, y + ry * 0.58, z - rz * 0.48], 0.012);
    twig(fork, [9.72, y + ry * 0.12, z + rz * 0.57], 0.014);
    twig(fork, [9.58, y - ry * 0.25, z - rz * 0.63], 0.009);
  }
  for (const [z, drop, drift] of vines) {
    for (let i = 0; i < 5; i++) {
      twig(
        vinePoint(z, drop, drift, i / 5),
        vinePoint(z, drop, drift, (i + 1) / 5),
        0.012 - i * 0.0015,
      );
    }
  }
  const high = s.c.high;
  let plants = leaves.get(high);
  if (!plants) {
    plants = bankLeaves(high);
    leaves.set(high, plants);
  }
  for (const { shape, color } of plants) s.c.add(shape, wallX, low, 0, 1, 1, 1, color);
  s.c.scene.userData.artDetail?.(false);
}
