import { BoxGeometry, MeshLambertMaterial } from "three";
import { post, type Campus } from "./campus";
import { GradedPaving } from "./graded-paving";
import { walks } from "./walk-surfaces";
import { bicycle } from "./street-details";
import { terrainHeight } from "./relief";
import {
  catLane,
  approachPosts,
  postOffice,
  crossings,
  eastVerge,
  westVerge,
  entrance,
  foot,
  fromFront,
  marketRoad,
  muralPanels,
  overhead,
  pawStation,
  rack,
  railings,
  stalls,
  streetAt,
  trees,
  westRoad,
  type Frame,
} from "./street-plan";
import type { Pair } from "./geography";

const steel = "#466266";
// The campus stone shader identifies blue planes as lit windows. Counters,
// awnings and painted panels are opaque timber or metal in both light modes.
const paintedBox = new BoxGeometry();
paintedBox.userData.finish = new MeshLambertMaterial();
export const awnings = [
  "#b84532",
  "#174f57",
  "#27866e",
  "#92382e",
  "#c97927",
  "#2b6993",
  "#9a3e2b",
  "#217a75",
];

// Physical silhouettes load with collision. Food, light strings, artwork and
// controls stream separately on approach. Keep the rest of the world seed stable.
export function streetFurniture(c: Campus) {
  const seed = c.seed;
  const surfaces = walks(c);
  const p = new GradedPaving(c, (outline, offset) => surfaces.pave(outline, offset));
  const align = (f: Frame) => {
    c.place(f.x, f.z, f.yaw);
    c.base = terrainHeight(f.x, f.z);
    return c.base;
  };
  function path(
    line: Pair[],
    start: number,
    stop: number,
    lateral: number,
    width: number,
    y: number,
    shade: string,
  ) {
    // Both offset edges meet on the bisector at real road vertices. Let
    // GradedPaving cut this strip into terrain triangles and clear the grass.
    const centres = [streetAt(line, start)];
    let distance = 0;
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1]!,
        [u, v] = line[i]!;
      distance += Math.hypot(u - x, v - z);
      if (distance > start + 0.01 && distance < stop - 0.01) centres.push({ x: u, z: v, yaw: 0 });
    }
    centres.push(streetAt(line, stop));
    const normals = centres.slice(1).map((b, i) => {
      const a = centres[i]!,
        dx = b.x - a.x,
        dz = b.z - a.z,
        len = Math.hypot(dx, dz);
      return { x: -dz / len, z: dx / len, len };
    });
    const edges = centres.map((a, i) => {
      const u = normals[Math.max(0, i - 1)]!,
        v = normals[Math.min(i, normals.length - 1)]!;
      const scale = 1 / (1 + u.x * v.x + u.z * v.z);
      const offset = (d: number): Pair => [
        a.x + (u.x + v.x) * scale * d,
        a.z + (u.z + v.z) * scale * d,
      ];
      return [offset(lateral - width / 2), offset(lateral + width / 2)] as const;
    });
    let phase = start;
    for (const [i, n] of normals.entries()) {
      const a = centres[i]!,
        [l, r] = edges[i]!,
        [u, v] = edges[i + 1]!;
      const corners = [l, r, v, u];
      if (width > 0.8)
        p.strip(
          corners,
          a.x + n.x * lateral,
          a.z + n.z * lateral,
          Math.atan2(n.x, n.z),
          width,
          phase,
          1,
          { color: shade, height: y },
        );
      else p.quad(corners, y, 0, shade);
      phase += n.len;
    }
  }
  function crossing(line: Pair[], at: number, count: number, spacing: number) {
    align(streetAt(line, at));
    for (let i = 0; i < count; i++)
      p.box(0, 0.028, (i - (count - 1) / 2) * spacing, 3, 0.008, spacing * 0.55, "#f2efe0");
  }
  // One crossing south of the dorm gate. Do not infer another from a reverse
  // photograph or continue the shop thresholds across the pedestrian path.
  crossing(marketRoad, 24.8, 12, 0.78);
  for (const [start, end] of [
    [5, 117],
    [128, 161],
  ] as const) {
    path(marketRoad, start, end, -8.5, 6.95, 0.023, "#789e94");
    path(marketRoad, start, end, -7.22, 0.35, 0.033, "#e2ba59");
    path(marketRoad, start, end, -5.1, 0.18, 0.036, "#b2bbb0");
  }
  path(marketRoad, 130, 157, -14.8, 5.72, 0.019, "#b0a18d");
  path(marketRoad, 5, 27, 6.85, 3.63, 0.02, "#82a299");
  for (const [i, f] of trees.entries()) {
    align(f);
    p.box(0, 0.032, 0, 1.26, 0.028, 1.23, "#685441");
    for (const sign of [-1, 1]) {
      p.box(0, 0.07, sign * 0.59, 1.28, 0.08, 0.085, "#b5afa2");
      p.box(sign * 0.59, 0.07, 0, 0.085, 0.08, 1.15, "#a4a393");
    }
    c.tree(0, 0, false, i < 2 ? 1.56 : 1.08);
  }
  align(rack);
  c.solid(0, 0, 4.06, 1.8, 1.1, true);
  for (const d of [-1, 1]) {
    c.support(2.005 * d, 1.09, -0.75, 0.066, 2.18, 0.066, steel, 0, post);
    c.box(2.005 * d, 2.08, 0.06, 0.07, 0.074, 1.88, steel, 0, 0, -0.052);
    c.box(0, 0.325, d * 0.463, 3.89, 0.045, 0.046, steel);
  }
  c.box(0, 2.164, 0.03, 4.285, 0.092, 1.94, "#527b82", 0, 0, -0.052);
  c.box(0, 2.202, 1.01, 4.31, 0.095, 0.059, "#bdc6be");
  for (let i = 0; i < 5; i++) {
    const a = fromFront(rack, (i - 2) * 0.78, 0.08 * Math.sin(i));
    align({ ...a, yaw: rack.yaw - 1.24 + 0.08 * Math.sin(i * 9) });
    bicycle(c, i);
  }
  const defaultBox = c.block;
  c.block = paintedBox;
  for (const f of stalls) {
    align(f);
    const paint = awnings[f.index % awnings.length]!;
    c.support(0, 0.46, 0, 3.48, 0.82, 1.86, paint);
    c.box(0, 0.93, 0.11, 3.62, 0.105, 1.83, "#e0cfaf");
    c.box(0, 1.54, -0.91, 3.45, 1.44, 0.09, "#654533");
    for (const x of [-1.68, 1.68]) {
      c.support(x, 1.27, 0.83, 0.065, 2.46, 0.065, steel);
      c.support(x, 1.32, -0.88, 0.085, 2.56, 0.085, steel);
    }
    c.box(0, 2.55, -0.03, 3.88, 0.12, 2.74, paint, 0, 0, 0.12);
    c.box(0, 2.768, 1.25, 3.86, 0.696, 0.159, paint);
    c.box(0, 3.122, 1.25, 3.92, 0.049, 0.19, steel);
    c.box(0, 2.364, -0.91, 3.45, 0.58, 0.115, paint);
    for (const d of [-1, 1]) {
      c.box(1.68 * d, 1.831, -0.555, 0.071, 1.728, 0.706, paint);
      c.box(1.68 * d, 2.291, 0.38, 0.091, 0.384, 1.19, paint);
      c.box(1.68 * d, 2.081, 0.38, 0.094, 0.032, 1.19, "#f5cc83");
    }
    c.solid(0, 0.02, 3.5, 1.89, 2.48, true);
  }
  // The striped crossing is across the smaller Ding'aozai street only.
  // Neither the Yanwu median nor the far stair across Siming Road is opened.
  path(eastVerge, 0, 180, 8.72, 6.24, 0.018, "#b58f80");
  path(westVerge, 8, 133, 8.78, 6.38, 0.017, "#be998a");
  path(eastVerge, 0, 180, 6.74, 0.35, 0.026, "#e6bc68");
  path(westVerge, 8, 133, 6.75, 0.35, 0.026, "#e6bc68");
  crossing(westRoad, 8.1, 8, 0.69);
  for (const direction of [-1, 1]) {
    // Join each end of the crossing to the pavement instead of leaving
    // a strip of grass between the last stripe and the tactile path.
    path(westRoad, 5.85, 11, direction * 4.07, 3.05, 0.021, "#b4a38f");
    path(westRoad, 6.55, 12, direction * 4.13, 0.29, 0.027, "#cc9e4c");
    path(westRoad, 11, 189, direction * 4.25, 2.4, 0.016, "#b4a38f");
    path(westRoad, 11, 189, direction * 2.82, 0.096, 0.024, "#d8b35c");
    path(westRoad, 12, 188, direction * 4.13, 0.29, 0.024, "#cc9e4c");
  }
  path(catLane, 43, 104, 0, 4.18, 0.026, "#aaa39a");
  for (const side of [-1, 1]) {
    path(catLane, 6, 42.35, side * 3.5, 1.23, 0.022, "#a4a3a0");
    path(catLane, 42.35, 103.65, side * 2.59, 1.15, 0.019, "#a9a19b");
  }
  for (const f of overhead) {
    align(f);
    for (const s of [-1, 1]) {
      const z = (s * f.span) / 2,
        h = 2.98 + (0.093 * f.span) / 4;
      c.support(0, h / 2, z, 0.043, h, 0.043, steel, 0, post);
      c.add(post, 0, h, z, 0.061, 0.072, 0.061, "#986847");
      c.solid(0, z, 0.09, 0.09, h, true);
    }
  }
  for (const side of [-1, 1]) path(catLane, 7, 68, side * 1.92, 0.07, 0.034, "#e2b750");
  for (const f of [...approachPosts, ...crossings]) {
    align(f);
    c.solid(0, 0, 0.152, 0.152, "distance" in f ? 0.69 : 3, true);
  }
  align(postOffice);
  c.solid(0, 0, 3.6, 0.16, 2.32, true);
  for (const f of muralPanels) {
    const ground = align(f);
    const tint = ["#abcddd", "#cce4e7", "#9ec3da", "#e6bab0"][f.i % 4]!;
    c.support(0, 1.29, 0, f.width, 2.61, 0.18, tint);
    c.box(0, 2.62, 0, f.width + 0.06, 0.074, 0.26, "#687985");
    c.support(0, 0.24, 0.034, f.width, 0.51, 0.205, "#528bb3");
    c.solid(0, 0, f.width, 0.21, 2.64, true);
    // The striped valance projects 0.974 m into the alley. Leave the pavement
    // open below it, but keep the portrait chase camera in front of the cloth.
    if (f.awning) surfaces.wall(c, 0, 0.49, f.width, 0.98, ground + 2.05, ground + 2.45);
  }
  align(pawStation);
  c.support(0, 1.25, 0, 4.6, 2.53, 0.25, "#527fab");
  c.solid(0, 0.125, 4.6, 0.53, 2.55, true);
  align(foot);
  c.support(0, 0.46, 0, 3.88, 0.93, 1.47, "#70a8c6");
  c.solid(0, 0, 3.88, 1.48, 2.36, true);
  // Staggered rails leave the centre accessible in both directions.
  for (const r of railings) {
    align(r);
    for (const sign of [-1, 1])
      c.support(0, 0.49, sign * 0.61, 0.033, 0.98, 0.033, "#c7d1cf", 0, post);
    for (const y of [0.36, 0.98]) c.box(0, y, 0, 0.054, 0.054, 1.28, "#e0dfd9");
    c.solid(0, 0, 0.09, 1.28, 1, true);
  }
  align(entrance);
  for (const s of [-1, 1]) {
    c.support(-0.49, 1.54, 2.08 * s, 0.092, 3.09, 0.092, steel, 0, post);
    c.box(-0.246, 3.018, 2.08 * s, 0.68, 0.107, 0.106, steel);
    c.support(-0.048, 0.38, s * 2, 1.63, 0.78, 1.31, "#a1bec5");
    c.solid(-0.048, s * 2, 1.65, 1.32, 2.37, true);
  }
  p.finish();
  c.block = defaultBox;
  c.seed = seed;
  c.place();
  c.base = undefined;
}
