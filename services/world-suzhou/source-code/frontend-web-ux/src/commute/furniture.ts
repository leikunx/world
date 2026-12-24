import { Display, Wood } from "../finishes";
import { frame, type Batch } from "../mesh";
import type { Station } from "./offices";
export function furnishings(
  b: Batch,
  origin: ReturnType<typeof frame>,
  accent: number,
  oak: number,
) {
  const { at, box } = origin;
  const y = 0.106,
    coal = 0x21323a,
    linen = 0xeae5d8,
    alloy = 0x8d999b;
  const bar = (u: number, v: number, r: number, lo: number, hi: number, c: number, top = r) => {
    const [x, , z] = at(u, 0, v);
    b.pole(x, lo, z, r, hi - lo, c, 10, top);
  };
  const light = (u: number, h: number, v: number, w: number, d: number) => {
    box(u, h + 0.048, v, w + 0.09, 0.074, d + 0.06, coal);
    b.surface = Display;
    box(u, h, v, w, 0.023, d, 0xfff6d3);
    b.surface = 0;
  };
  function fern(u: number, v: number, base: number, r: number) {
    bar(u, v, 0.73 * r, base, base + 1.5 * r, 0xc7c3b7, r);
    bar(u, v, 0.92 * r, base + 1.5 * r, base + 1.56 * r, 0x423d33);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.399,
        dx = Math.cos(a) * r,
        dz = Math.sin(a) * r,
        h = base + (3 + (i % 4) * 0.59) * r;
      const foot = at(u, base + r * 1.51, v),
        tip = at(u + dx * 1.53, h, v + dz * 1.53),
        mid = at(u + dx * 0.62, h - 0.52 * r, v + dz * 0.62);
      for (const side of [-1, 1]) {
        const edge = at(
          u + dx * 0.56 + dz * side * 0.35,
          h - 1.27 * r,
          v + dz * 0.56 - dx * side * 0.35,
        );
        b.tri(foot, edge, mid, 0x275539, 0x55854a, 0x739445);
        b.tri(mid, edge, tip, 0x639853, 0x618745, 0x85a359);
      }
    }
  }
  function chair(u: number, v: number, c: number) {
    bar(u, v, 0.043, y + 0.1, y + 0.43, alloy);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4,
        x = u + 0.284 * Math.cos(a),
        z = v + 0.284 * Math.sin(a);
      b.beam(at(u, 0.259, v), at(x, 0.198, z), 0.04, 0.041, coal);
      bar(x, z, 0.037, y, y + 0.081, coal);
    }
    box(u, 0.573, v, 0.548, 0.108, 0.507, c);
    box(u, 0.899, v + 0.25, 0.494, 0.652, 0.082, coal);
    box(u, 0.958, v + 0.201, 0.442, 0.46, 0.052, c);
    for (const s of [-1, 1]) {
      box(u + 0.278 * s, 0.68, v, 0.036, 0.31, 0.06, coal);
      box(u + 0.278 * s, 0.84, v, 0.065, 0.043, 0.319, coal);
    }
  }
  function deskSet({ id, u, v, seat }: Station) {
    const main = id === "A";
    const w = main ? 2 : 1.82;
    for (const s of [-1, 1]) {
      box(u + s * (w / 2 - 0.212), 0.463, v, 0.064, 0.72, 0.54, 0x6a706e);
      box(u + s * (w / 2 - 0.212), 0.142, v, 0.116, 0.071, 0.77, alloy);
    }
    b.surface = Wood;
    box(u, 0.838, v, w, 0.069, 0.934, oak);
    b.surface = 0;
    box(u, 0.877, v + 0.18, w * 0.72, 0.009, 0.46, coal);
    box(u, 0.897, v - 0.208, 0.33, 0.032, 0.21, 0x353c40);
    box(u, 1.11, v - 0.287, 0.073, 0.45, 0.061, 0x464d52);
    box(u, 1.29, v - 0.202, 0.976, 0.582, 0.081, 0x161e24);
    b.surface = Display;
    box(u, 1.298, v - 0.158, 0.926, 0.508, 0.011, main ? 0x112939 : 0x244059);
    b.surface = 0;
    {
      for (let j = 0; j < 6; j++)
        box(
          u - 0.21 + (j % 3) * 0.05,
          1.46 - 0.05 * j,
          v - 0.149,
          0.31 + (j % 2) * 0.13,
          0.018,
          0.004,
          j % 2 ? 0x95bad1 : 0xe8a957,
        );
    }
    box(u, 0.911, v + 0.192, 0.51, 0.046, 0.17, 0x162028);
    for (let j = 0; j < 5; j++) {
      for (let i = 0; i < 15; i++)
        box(
          u - 0.232 + i * 0.033,
          0.94,
          v + 0.132 + j * 0.029,
          0.029,
          0.014,
          0.023,
          i === 14 ? accent : 0x53606c,
        );
    }
    box(u + 0.41, 0.911, v + 0.193, 0.079, 0.053, 0.127, linen);
    bar(u - 0.646, v + 0.14, 0.061, 0.877, 1.008, linen);
    bar(u - 0.646, v + 0.14, 0.052, 1.008, 1.012, 0x543927);
    // A second, portrait display for the status board, mounted on an arm.
    box(u + 0.706, 1.067, v - 0.274, 0.054, 0.366, 0.054, alloy);
    box(u + 0.706, 0.907, v - 0.242, 0.242, 0.055, 0.204, coal);
    box(u + 0.706, 1.303, v - 0.181, 0.343, 0.576, 0.047, coal, -0.04);
    b.surface = Display;
    box(u + 0.706, 1.306, v - 0.154, 0.31, 0.537, 0.018, 0x173947);
    for (let j = 0; j < 6; j++) {
      const h = 0.033 * (1 + ((j + id.charCodeAt(0)) % 5));
      box(
        u + 0.58 + j * 0.047,
        1.191 + h / 2,
        v - 0.141,
        0.029,
        h,
        0.01,
        j % 2 ? 0x63cebd : 0xeff7eb,
      );
    }
    b.surface = 0;
    fern(u - 0.69, v - 0.241, 0.875, 0.078);
    chair(u, seat, main ? accent : 0x41505a);
  }
  return { bar, fern, chair, deskSet, light };
}
