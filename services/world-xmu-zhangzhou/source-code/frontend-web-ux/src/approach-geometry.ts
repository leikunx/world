// A shared surface per finish keeps the twin ramps and bowed stair on
// the low-detail walk, the white model and the plan at six draw calls.
import { BufferGeometry, Float32BufferAttribute } from "three";
import type { Kit, Pieces, Finish } from "./kit";
import { rows, lanes, segments, planter, end, type Section } from "./library-approach";

const tones = {
  risers: 0xa29d93,
  granite: 0xbcb9b3,
  graniteB: 0xa8a5a0,
  driveway: 0x96969a,
  bed: 0x536931,
  coping: 0xe0d9cf,
};
export type CourtPart = keyof typeof tones;
const names = Object.keys(tones) as CourtPart[];
export function putApproach(p: Pieces, stone: Finish, paint: Finish) {
  for (const name of names)
    p.put(name, 0, 2, 13, 80, 5, 28, tones[name], name === "bed" ? paint : stone, 0, 0, 0, false);
}

type Point = [number, number, number];
type Points = { positions: number[]; index: number[] };
export function readApproach(kit: Kit) {
  const data = new Map<CourtPart, Points>(names.map((k) => [k, { positions: [], index: [] }]));
  function face(k: CourtPart, a: Point, b: Point, c: Point, d: Point) {
    const { positions, index } = data.get(k)!;
    const n = positions.length / 3;
    for (const [x, y, z] of [a, b, c, d]) positions.push(x / 80, (y - 2) / 5, (z - 13) / 28);
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  // Front left, front right, rear right and rear left in the campus frame.
  function band(k: CourtPart, a: Point, b: Point, c: Point, d: Point, low = 0) {
    face(k, a, b, c, d);
    const u: Point = [a[0], low, a[2]],
      v: Point = [b[0], low, b[2]],
      w: Point = [c[0], low, c[2]],
      q: Point = [d[0], low, d[2]];
    face("risers", u, v, b, a);
    face("risers", v, w, c, b);
    face("risers", w, q, d, c);
    face("risers", q, u, a, d);
  }
  for (let i = 0; i + 1 < rows.length; i++) {
    const a = rows[i]!,
      b = rows[i + 1]!;
    const p = (section: Section, t: number): Point => [
      t * section.x,
      a.level,
      section.z - section.bow * t * t,
    ];
    for (let j = 0; j < segments; j++) {
      const t = (2 * j) / segments - 1,
        r = (2 * (j + 1)) / segments - 1;
      const left = p(a, t),
        right = p(a, r);
      // EW63-20. Use the two longitudinal paths in the front
      // landing, distinct from the western, lakeside paving.
      const aisle = i >= 18 && (j === segments / 2 - 8 || j === segments / 2 + 7);
      face(
        aisle ? "risers" : (i * 2 + j) % 7 > 1 ? "granite" : "graniteB",
        left,
        right,
        p(b, r),
        p(b, t),
      );
      const h = i ? rows[i - 1]!.level : 0;
      if (a.level > h) face("risers", [left[0], h, left[2]], [right[0], h, right[2]], right, left);
    }
    for (const sign of [-1, 1]) {
      function strip(k: CourtPart, left: number, right: number, h: number, f = h, base = 0) {
        const start = sign > 0 ? left : right,
          stop = sign > 0 ? right : left;
        band(
          k,
          [sign * (a.x + start), h, end(a)],
          [sign * (a.x + stop), h, end(a)],
          [sign * (b.x + stop), f, end(b)],
          [sign * (b.x + start), f, end(b)],
          base,
        );
      }
      strip("driveway", 0, lanes, a.slope, b.slope, -0.004);
      strip("coping", lanes - 0.393, lanes + 0.054, a.slope + 0.919, b.slope + 0.919);
      if (i === rows.length - 2) continue;
      strip("coping", -0.026, 0.29, Math.max(a.level, b.slope) + 0.279);
      if (i < 18) {
        const top = (Math.floor(i / 3) + 1) * 0.51 + 0.533;
        strip("granite", -4.31, 0.014, top);
        strip("bed", -4.1, -0.15, top + 0.412, top + 0.412, top - 0.01);
      }
    }
  }
  for (const [k, { positions, index }] of data) {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(positions, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    kit.set(k, g);
  }
}

export function roundBeds(p: Pieces, stone: Finish, paint: Finish) {
  const [x, z, r] = planter;
  for (const side of [-1, 1]) {
    p.put("drum", side * x, 2.925, z, 2 * r, 1.49, 2 * r, 0xa7a39e, stone);
    p.put("drum", side * x, 3.76, z, 2 * r + 0.23, 0.18, 2 * r + 0.23, 0xddd5c6, stone);
    p.put("drum", side * x, 4.108, z, 2 * r - 0.19, 0.516, 2 * r - 0.19, 0x566e36, paint);
    p.put("drum", side * x, 4.45, z, 2 * r - 1.27, 0.214, 2 * r - 1.27, 0x60743a, paint);
  }
}
