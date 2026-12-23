import { frame, tone, type Batch } from "../mesh";
import type { Sign } from "../region/landmark";
import { Display, Glass, Wood } from "../finishes";
import type { Level } from "./levels";
import { furnishings } from "./furniture";

// The architect describes a basement dining room lit by a sunken courtyard.
// The tables, serving counter and planted stair are game-scale interpretations.
export function diningHall(b: Batch, level: Level, signs: Sign[], oak: number) {
  const {
    feature: [x, z],
    pantry: [cx, cz],
    accent,
  } = level;
  const box = b.box.bind(b);
  const { bar, fern, light } = furnishings(b, frame(b, 0, 0, 0), accent, oak);
  const porcelain = 0xfff3da,
    steel = 0x23404a,
    orange = 0xe5853b,
    teal = 0x24655e;
  const tile = 0xdad3c0;
  function wood(u: number, y: number, v: number, w: number, h: number, d: number) {
    b.surface = Wood;
    box(u, y, v, w, h, d, oak);
    b.surface = 0;
  }
  // The two furniture islands have the same extents as the walking plan.
  for (const [u, v, w, d] of [level.feature, level.pantry]) {
    box(u, 0.122, v, w, 0.035, d, 0xb58459);
    box(u, 0.146, v, w - 0.11, 0.022, d - 0.11, tile);
  }
  // Two trestle tables with bench seats and porcelain set on individual trays.
  for (const side of [-1, 1]) {
    const u = x + side * 1.153;
    for (const a of [-1, 1]) {
      box(u + a * 0.681, 0.536, z, 0.095, 0.767, 0.776, steel);
      for (const t of [-1, 1]) box(u + a * 0.673, 0.356, z + t * 0.846, 0.093, 0.404, 0.302, steel);
      wood(u, 0.566, z + a * 0.846, 1.86, 0.092, 0.436);
      box(u, 0.641, z + a * 0.846, 1.802, 0.069, 0.387, a === 1 ? teal : accent);
    }
    wood(u, 0.946, z, 1.923, 0.086, 1.026);
    for (const a of [-1, 1]) {
      const r = u + a * 0.474,
        v = z + a * side * 0.228;
      box(r, 1, v, 0.591, 0.026, 0.406, steel);
      bar(r - 0.04, v, 0.082, 1.01, 1.123, porcelain, 0.16);
      bar(r - 0.04, v, 0.134, 1.123, 1.132, 0xcf7c2c);
      for (const d of [0.161, 0.199]) box(r + d, 1.025, v, 0.016, 0.025, 0.281, oak);
      bar(r - 0.25, v - a * side * 0.284, 0.056, 0.988, 1.133, teal);
    }
    fern(u, z, 0.989, 0.103);
    fern(x + side * 2.287, z - 1.064, 0.157, 0.222);
    // Pendant lamps hung clear of the aisle sign.
    bar(u, z, 0.016, 2.62, 3.86, steel);
    bar(u, z, 0.376, 2.319, 2.644, orange, 0.094);
    b.surface = Display;
    bar(u, z, 0.331, 2.302, 2.32, 0xfff2c0);
    b.surface = 0;
  }
  const signZ = z + 1.354;
  for (const side of [-1, 1]) box(x + side * 1.33, 3.492, signZ, 0.03, 0.727, 0.033, steel);
  box(x, 2.933, signZ, 3.33, 0.558, 0.119, steel);
  signs.push({
    at: [x, 2.933, signZ + 0.067],
    angle: 0,
    w: 3.26,
    h: 0.5,
    title: level.label + "  " + level.name,
    color: "#15544c",
  });

  // Counter facing the work bays with a lit pass and open tray storage.
  wood(cx, 0.645, cz, 4.275, 0.977, 1.085);
  box(cx, 1.165, cz, 4.393, 0.085, 1.191, porcelain);
  for (let j = -3; j <= 3; j++) {
    const u = cx + j * 0.594;
    box(u, 0.65, cz + 0.555, 0.537, 0.747, 0.041, j % 3 ? steel : accent);
    for (let n = 0; n < 4; n++) box(u, 0.374 + n * 0.157, cz + 0.595, 0.471, 0.04, 0.061, oak);
  }
  for (const side of [-1, 1]) box(cx + side * 2.06, 1.68, cz - 0.415, 0.099, 3.047, 0.126, steel);
  for (const offset of [-1.54, -0.77, 0, 0.77, 1.54]) {
    box(cx + offset, 1.231, cz, 0.704, 0.079, 0.645, 0x859596);
    box(cx + offset, 1.276, cz, 0.633, 0.035, 0.571, offset < 0 ? 0xe9bb63 : 0x658644);
    for (let j = -1; j <= 1; j++)
      bar(cx + offset + j * 0.164, cz + 0.103, 0.059, 1.293, 1.361, porcelain);
  }
  b.surface = Glass;
  box(cx, 1.89, cz + 0.409, 4.156, 0.36, 0.039, 0x5b8588);
  b.surface = 0;
  box(cx, 2.134, cz, 4.251, 0.143, 1.087, orange);
  for (const side of [-1, 1]) box(cx + side * 2.035, 1.664, cz + 0.399, 0.071, 0.927, 0.067, steel);
  for (let i = -1; i <= 1; i++) light(cx + i * 1.36, 2.028, cz, 1.187, 0.211);
  wood(cx, 2.892, cz - 0.451, 4.328, 0.673, 0.18);
  signs.push({
    at: [cx, 2.897, cz - 0.35],
    angle: 0,
    w: 3.26,
    h: 0.486,
    title: "自助取餐",
    color: "#853f21",
  });

  // A two-flight stair rises from the court to street level. The facade
  // opening is real, but the retaining walls and stair are outside the glass.
  const top = -level.height;
  const rise = (top - 0.1) / 24;
  const run = 0.305;
  const landing = 1.41;
  const bottom = -18.61;
  const stairX = 2.67;
  const end = bottom - 24 * run - landing;
  box(0, -0.032, -22.34, 17.56, 0.264, 10.15, tile);
  for (let f = 0; f < 2; f++) {
    const begin = bottom - f * (12 * run + landing),
      base = 0.1 + f * 12 * rise;
    for (let i = 0; i < 12; i++) {
      const v = begin - (i + 0.5) * run,
        y = base + (i + 1) * rise;
      box(stairX, y / 2, v, 3.121, y, run, tone(tile, i % 2 ? 1.01 : 0.92));
      box(stairX, y - 0.025, v + run / 2 + 0.009, 3.107, 0.049, 0.022, 0x948877);
    }
    for (const side of [-1, 1]) {
      const u = stairX + side * 1.43;
      b.beam(
        [u, base + 0.981, begin],
        [u, base + 12 * rise + 0.981, begin - 12 * run],
        0.059,
        0.059,
        steel,
      );
      for (let i = 0; i <= 12; i += 3)
        box(u, base + i * rise + 0.482, begin - i * run, 0.049, 1.013, 0.049, steel);
      if (!f)
        box(
          u,
          base + 12 * rise + 0.981,
          begin - 12 * run - landing / 2,
          0.059,
          0.059,
          landing,
          steel,
        );
    }
    if (!f)
      box(
        stairX,
        (base + 12 * rise) / 2,
        begin - 12 * run - landing / 2,
        3.121,
        base + 12 * rise,
        landing,
        tile,
      );
  }
  for (const s of [-1, 1]) {
    box(8.723 * s, top / 2, -22.41, 0.321, top, 10.23, 0x95a095);
    for (let i = 0; i < 3; i++) {
      const width = s > 0 ? 4.28 : 9.36;
      const u = s > 0 ? 6.39 : -3.761;
      const v = -20.321 - i * 2.508;
      const h = 0.683 + i * 1.13;
      box(u, h / 2, v, width, h, 2.455, 0xb0b3a5);
      box(u, h, v, width + 0.087, 0.113, 2.487, porcelain);
      box(u, h + 0.101, v, width - 0.261, 0.107, 2.146, 0x587249);
      for (let j = 0; j < (s > 0 ? 4 : 9); j++)
        fern(
          u - width / 2 + 0.58 + j * 1.017,
          v + 0.332 * Math.sin(j * 6.76 + i),
          h + 0.153,
          0.288 + ((i + j) % 3) * 0.087,
        );
    }
  }
  box(0, top / 2, end - 0.26, 17.485, top, 0.52, 0x99a39f);
  box(0, top - 0.07, end - 2.64, 18.283, 0.14, 4.24, tile);
  // The far wing repeats the blue glazed bays and projecting warm soffit.
  b.surface = Glass;
  for (let i = -5; i <= 5; i++)
    box(i * 1.821, top + 3.403, end - 4.16, 1.815, 6.813, 0.234, i % 3 ? 0x4d788f : 0x345970);
  b.surface = 0;
  for (let i = -5; i <= 5; i++)
    box((i - 0.5) * 1.821, top + 3.42, end - 3.99, 0.088, 6.932, 0.221, steel);
  box(0, top + 3.432, end - 2.876, 20.347, 0.305, 3.058, orange);
}
