import { BoxGeometry, ExtrudeGeometry, Shape, type Vector3Tuple } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { WallPen } from "./wall-geometry";

// Viewed from the lake, the raised ends and the middle of each green
// ridge stand clear of the lower roofs. The straight red ridge of No. 4
// ends at a stepped stone parapet instead.
function sweep(pavilion: boolean) {
  const mesh = new BoxGeometry(2, 0.092, 2, 16, 1, 12);
  const xyz = mesh.getAttribute("position");
  for (let i = 0; i < xyz.count; i++) {
    const u = Math.abs(xyz.getX(i)),
      v = Math.abs(xyz.getZ(i));
    const pitch = Math.min(1 - v, pavilion ? (1 - u) * 1.85 : 1);
    const curl = (pavilion ? 0.34 : 0.055) * u ** 5 * v ** 3;
    xyz.setY(i, xyz.getY(i) + Math.max(0, pitch) ** 1.32 + curl);
  }
  mesh.computeVertexNormals();
  return mesh;
}
const tower = sweep(true),
  wing = sweep(false);
const brick = "#8f472e";
const eaves = "#653c2d";
// Raised mortar along the bends of the tiles. The coordinates use the
// same normalized eaves and rise as sweep(), keeping the hip and drip
// coincident when the three tower plans have different depths.
function strip(
  xs: number,
  ys: number,
  zs: number,
  sample: (t: number) => Vector3Tuple,
  steps = 16,
) {
  const b = new BoxGeometry(2, 2, 2, steps, 1, 1);
  const p = b.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = sample(p.getX(i));
    p.setXYZ(i, x + xs * p.getZ(i), y + ys * p.getY(i), z + zs * p.getZ(i));
  }
  b.computeVertexNormals();
  return b;
}
function trim(pavilion: boolean) {
  const cap = strip(0, 0.047, 0.014, (t) => [
    t * (pavilion ? 0.506 : 1.013),
    1.061 + (pavilion ? 0.14 : 0.114) * t ** 8,
    0,
  ]);
  const parts = [cap];
  for (const s of [-1, 1]) {
    parts.push(
      strip(0, 0.035, 0.014, (t) => [t, 0.032 + (pavilion ? 0.34 : 0.055) * Math.abs(t) ** 5, s]),
    );
    if (!pavilion) {
      // Join the two roof pitches across a short, slightly raised gable.
      parts.push(
        strip(-0.009, 0.043, 0, (t) => [
          s * 0.99,
          (1 - Math.abs(t)) ** 1.32 + 0.086 + 0.089 * t ** 6,
          t,
        ]),
      );
      continue;
    }
    for (const k of [-1, 1]) {
      parts.push(
        strip(
          -k * 0.013,
          0.049,
          s * 0.017,
          (t) => {
            const v = 0.5 * (1 + t),
              u = 1 - (1 - v) / 1.85;
            const bend = (1 - v) ** 1.32 + 0.34 * u ** 5 * v ** 3;
            return [s * u, bend + 0.081 + 0.119 * v ** 16, k * v];
          },
          12,
        ),
      );
    }
  }
  return mergeGeometries(parts);
}
const hips = trim(true),
  ribs = trim(false);
const ornament = mergeGeometries([
  new BoxGeometry(0.089, 0.58, 0.089),
  new BoxGeometry(0.17, 0.164, 0.17).rotateZ(Math.PI / 4).translate(0, 0.205, 0),
  ...[-1, 1].map((s) =>
    new BoxGeometry(0.041, 0.244, 0.077).rotateZ(-s * 0.62).translate(s * 0.091, -0.01, 0),
  ),
]);
export function furongRoof(
  c: WallPen,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  rise: number,
  raised: boolean,
  tile: string,
  pale = raised,
) {
  const shape = raised ? tower : wing;
  c.rooftop = true;
  c.add(shape, x, y, z, w / 2, rise, d / 2, tile);
  c.rooftop = false;
  c.add(raised ? hips : ribs, x, y, z, w / 2, rise, d / 2, pale ? "#cec8af" : "#95482e");
  if (raised) {
    for (const side of [-1, 1]) {
      for (const end of [-1, 1])
        c.add(
          ornament,
          x + end * w * 0.5,
          y + rise * 0.539 + 0.225,
          z + side * d * 0.5,
          1,
          1,
          1,
          "#ac8754",
        );
      for (let j = -5; j <= 5; j++) {
        const t = j / 6;
        c.box(
          x + t * w * 0.48,
          y - 0.287 + rise * 0.25 * Math.abs(t) ** 5,
          z + side * (d / 2 - 0.69),
          0.124,
          0.163,
          1.275,
          "#6e402d",
          0,
          0,
          -side * 0.094,
        );
      }
    }
  }
  c.add(shape, x, y - 0.22, z, w / 2 - 0.109, rise, d / 2 - 0.112, eaves);
}

function outline() {
  const s = new Shape();
  s.moveTo(-5.54, -0.12);
  s.lineTo(-5.54, 0.06);
  s.bezierCurveTo(-4.58, 0.06, -4.14, 0.17, -4.14, 0.66);
  s.lineTo(-3.4, 0.66);
  s.bezierCurveTo(-2.66, 0.66, -2.15, 0.84, -2.15, 1.4);
  s.lineTo(-1.51, 1.4);
  s.lineTo(0, 2.76);
  s.lineTo(1.51, 1.4);
  s.lineTo(2.15, 1.4);
  s.bezierCurveTo(2.15, 0.84, 2.66, 0.66, 3.4, 0.66);
  s.lineTo(4.14, 0.66);
  s.bezierCurveTo(4.14, 0.17, 4.58, 0.06, 5.54, 0.06);
  s.lineTo(5.54, -0.12);
  s.closePath();
  return new ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 5 });
}
const crest = outline();
export function stoneCrest(c: WallPen, x: number, y: number, z: number, face: string) {
  c.add(crest, x, y + 0.155, z - 0.38, 1.015, 1.02, 0.388, brick);
  c.add(crest, x, y, z - 0.39, 1, 1, 0.455, face);
}

// A low crossed gable sits within the upper face of the hipped roof.
// Its lower edge is buried in the pitch instead of floating above it.
const face = new Shape();
face.moveTo(-3.19, 0);
face.lineTo(0, 1.754);
face.lineTo(3.19, 0);
face.closePath();
const pediment = new ExtrudeGeometry(face, { depth: 1, bevelEnabled: false });
export function endGable(c: WallPen, x: number, y: number, depth: number) {
  const t = depth * 0.226;
  c.add(pediment, x, y + 1.286, 0.12 - t, 1, 1, t * 2, "#b96742");
  c.box(x, y + 3.102, 0.12, 0.217, 0.201, 2 * t + 0.61, "#ddcfac");
  for (const side of [-1, 1]) {
    c.box(
      x + side * 1.594,
      y + 2.213,
      0.12,
      3.763,
      0.178,
      t * 2 + 0.37,
      "#5b8a77",
      0,
      -side * 0.504,
    );
    for (const s of [-1, 1]) {
      c.box(
        x + side * 1.598,
        y + 2.304,
        0.12 + s * (t + 0.176),
        3.832,
        0.174,
        0.19,
        "#dfcfae",
        0,
        -side * 0.504,
      );
      c.box(
        x + side * 0.076,
        y + 3.283,
        0.12 + s * (t + 0.2),
        0.101,
        0.514,
        0.127,
        "#d6c9a9",
        0,
        -side * 0.53,
      );
    }
  }
}
