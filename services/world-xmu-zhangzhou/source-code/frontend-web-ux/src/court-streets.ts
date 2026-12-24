import { Finish as F, Pieces, type Kit, white, trim } from "./kit";
import { blocks } from "./sport-model";
import {
  treeWells,
  common,
  galleries,
  gardenGate,
  gardenWall,
  gatePosts,
  shelterParts,
  towers,
} from "./foothill-sites";
import tower from "../../../data/survey/qunxian-level.json";
import gate from "../../../data/survey/garden-entrance.json";
import * as T from "three";
import { local } from "./survey";

// Through-openings in the coloured masonry (EW17-23). Share a centred
// relief between the individual wall panels. The reveal has its own
// normals, so the back edge stays visible through the aperture.
function aperture() {
  const points: number[] = [],
    indices: number[] = [];
  for (let n = 0; n < 32; n++) {
    const root = points.length / 3;
    for (const i of [n, n + 1]) {
      const u = Math.cos((Math.PI * i) / 16),
        v = Math.sin((Math.PI * i) / 16),
        h = 0.5 / Math.max(Math.abs(u), Math.abs(v));
      for (const z of [-0.5, 0.5])
        points.push(u * h, v * h, z, u * 0.306, v * 0.306, z, u * 0.306, v * 0.306, z);
    }
    for (const j of [0, 3]) {
      if (j === 0) indices.push(root, root + 1, root + 6, root + 1, root + 7, root + 6);
      else indices.push(root + 3, root + 9, root + 4, root + 4, root + 9, root + 10);
    }
    indices.push(root + 2, root + 5, root + 8, root + 8, root + 5, root + 11);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
function wall(b: Pieces, x: number, width: number, tone: number, cut: boolean) {
  if (!cut || width < 4) {
    b.box(x, 0.93, 0, width + 0.04, 1.86, 0.327, tone, F.Paint);
    return;
  }
  const start = x - width / 2;
  let last = start;
  for (const [s, y, d] of [
    [0.186, 1.26, 0.58],
    [0.427, 0.917, 0.813],
    [0.637, 1.24, 0.494],
    [0.813, 1.035, 0.553],
  ] as const) {
    const c = start + width * s,
      left = c - d / 2;
    b.box((left + last) / 2, 0.93, 0, left - last, 1.86, 0.327, tone, F.Paint);
    b.put("aperture", c, y, 0, d, d, 0.327, tone, F.Paint);
    const below = y - d / 2,
      above = 1.86 - y - d / 2;
    b.box(c, below / 2, 0, d, below, 0.327, tone, F.Paint);
    b.box(c, 1.86 - above / 2, 0, d, above, 0.327, tone, F.Paint);
    last = c + d / 2;
  }
  const end = x + width / 2;
  b.box((last + end) / 2, 0.93, 0, end - last, 1.86, 0.327, tone, F.Paint);
}

const colours = [0xf387a2, 0xf6dc56, 0xe65a29, 0x38a7df, 0x91bd68];
export function streets(kit: Kit, material: T.Material) {
  const b = new Pieces();
  if (!kit.has("aperture")) kit.set("aperture", aperture());
  // 093. The towers share the component transforms read back from the linked
  // floor instances in Blender. No near detail enters the survey panel table.
  for (const t of towers) {
    const k = t.w / 46;
    const data = Object.fromEntries(
      Object.entries(tower.level).map(([name, rows]) => [
        name,
        rows.map(([x, y, z, w, h, d, yaw, roll]) => [x! * k, y!, z!, w! * k, h!, d!, yaw!, roll!]),
      ]),
    );
    for (let n = 0; n < tower.floors; n++) blocks(b, t, data, n * tower.pitch);
  }
  blocks(b, common, shelterParts);
  blocks(b, gardenGate, gate);
  for (const [i, p] of gardenWall.entries()) {
    b.frame(p);
    const count = Math.round(p.w / 6.6);
    const width = p.w / Math.max(1, count);
    for (let j = 0; j < Math.max(1, count); j++) {
      const x = width * (j + 0.5) - p.w / 2;
      const tone = colours[(i + j) % colours.length]!;
      wall(b, x, width, tone, i < 5 || i >= gardenWall.length - 3);
      b.box(x, 0.185, 0, width + 0.09, 0.37, 0.39, 0xc2b197, F.Stone);
      b.box(x, 1.877, 0, width + 0.02, 0.11, 0.41, white);
      const n = Math.ceil(width / 1.31);
      for (let u = 0; u < n; u++)
        b.box(x + width * ((u + 0.5) / n - 0.5), 1.984, 0, 0.71, 0.144, 0.39, white);
      if (!(i === 0 && j === 0)) {
        const edge = x - width * 0.5;
        b.post(edge, 1.14, 0, 0.46, 2.28, colours[(i + j + 2) % colours.length]!, F.Paint);
        b.post(edge, 2.25, 0, 0.473, 0.18, white, F.Paint);
        b.post(edge, 2.373, 0, 0.342, 0.118, tone, F.Paint);
      }
    }
  }
  for (const p of galleries) {
    b.frame(p);
    for (const top of [3.86, 7.66, 11.51]) {
      b.box(0, top - 0.19, -1.07, p.w + 0.24, 0.38, 2.39, 0xe3d5bb);
      b.box(0, top + 0.24, 0.026, p.w + 0.14, 0.555, 0.181, 0xf4e9d9);
      b.box(0, top + 0.54, 0.03, p.w + 0.139, 0.07, 0.209, white);
      if (top > 10) b.box(0, top + 0.785, 0.03, p.w + 0.12, 0.046, 0.045, trim, F.Steel);
    }
  }
  for (const p of treeWells) {
    b.frame(p);
    b.box(0, 0.225, 0, 1.74, 0.45, 1.74, 0x6e543b, F.Stone);
    for (const s of [-1, 1]) {
      b.box(s * 0.872, 0.279, 0, 0.179, 0.558, 1.918, 0xc8bb9d, F.Stone);
      b.box(0, 0.279, s * 0.872, 1.57, 0.558, 0.179, 0xc8bb9d, F.Stone);
      b.box(s * 0.875, 0.574, 0, 0.231, 0.094, 1.989, white, F.Stone);
      b.box(0, 0.574, s * 0.875, 1.52, 0.094, 0.231, white, F.Stone);
    }
  }
  b.frame(common);
  for (let i = 0; i < 7; i++)
    b.put(
      "inlay",
      0,
      0.181 + i * 0.0006,
      0,
      7.27 + 0.38 * i,
      0.002,
      7.27 + 0.38 * i,
      0xa37448,
      F.Timber,
    );
  b.frame();
  for (const p of gatePosts) b.post(p.x, 5.74, p.z, 0.34, 11.48, 0xe2dccf, F.Paint);
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const p = local(common, 3 * Math.cos(a), 3 * Math.sin(a));
    b.post(p.x, 3.22, p.z, 0.107, 0.094, 0xa7714b, F.Timber);
  }
  return b.build(kit, material);
}
