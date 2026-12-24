import network from "../../../data/survey/avenues.json";
import { distance, local, type Point, type Pose } from "./survey";

// The registered road axes are shared with sculta/avenues.py. Sample on
// arc length so shade trees and pavement details follow the curved verge,
// including the bend around the baseball field.
export function centreline(nodes: number[][]) {
  const poly = [nodes[0]!];
  for (let i = 1; i < nodes.length - 1; i++) {
    const a = nodes[i - 1]!,
      b = nodes[i]!,
      c = nodes[i + 1]!;
    for (let j = 0; j <= 14; j++) {
      const t = j / 14;
      poly.push(b.map((v, k) => v + 0.5 * ((a[k]! - v) * (1 - t) ** 2 + (c[k]! - v) * t * t)));
    }
  }
  poly.push(nodes.at(-1)!);
  return poly.map(([x, z]) => ({ x: x!, z: z! }));
}
export type Street = (typeof network)[keyof typeof network];
export function alignment(road: Street) {
  const line = centreline(road.anchors);
  const parts: (Pose & { start: number; w: number })[] = [];
  let length = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!,
      b = line[i]!,
      w = distance(a, b);
    if (w < 0.0001) continue;
    parts.push({ ...a, start: length, w, yaw: Math.atan2(a.z - b.z, b.x - a.x) });
    length += w;
  }
  return {
    length,
    inJunction(p: Point, margin = 0) {
      return road.junctions.some(([x, z, r]) => Math.hypot(p.x - x!, p.z - z!) < r! + margin);
    },
    at(station: number, lateral = 0) {
      const k = parts.find((p) => p.start + p.w >= station) ?? parts.at(-1)!;
      return { ...local(k, station - k.start, lateral), yaw: k.yaw };
    },
  };
}

export const avenues = Object.entries(network).map(([name, road]) => ({
  name,
  ...road,
  ...alignment(road),
}));
export const streetTrees = avenues.flatMap((road) => {
  const trees: (Pose & { height: number; side: number; index: number })[] = [];
  for (const side of [-1, 1]) {
    const n = Math.floor(road.length / road.spacing);
    for (let i = 0; i < n; i++) {
      const d = road.length * ((i + 0.51) / n);
      if (road.inJunction(road.at(d))) continue;
      const p = road.at(d, side * (road.width / 2 + road.verge));
      trees.push({ ...p, height: road.height, side, index: i });
    }
  }
  return trees;
});
