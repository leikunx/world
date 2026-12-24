import { RoadNetwork } from "./network.js";
import { jsonAsset, type Place, type Saved } from "./places";
import type { Route, Point } from "./map";
type Graph = { nodes: Point[]; links: number[][] };
let source: Promise<Graph> | undefined;
const nets = new Map<number, RoadNetwork>();
export async function guideTo(p: Saved, site: Place): Promise<Route> {
  const end: Point = [site.door.x, site.door.y],
    begin: Point = [p.x, p.y];
  const flag = p.mode === "walk" ? 1 : p.mode === "bike" ? 2 : p.mode === "car" ? 4 : 0;
  if (!flag) return { target: site, points: [begin, end] };
  let g = nets.get(flag);
  if (!g) {
    source ??= jsonAsset<Graph>("paths.bin").catch((e) => {
      source = undefined;
      throw e;
    });
    g = new RoadNetwork(await source, flag);
    nets.set(flag, g);
  }
  const path = g.path(g.snap(begin), g.snap(end), new Map()) as Point[];
  if (!path.length) throw Error("No connected route");
  return { target: site, points: [begin, ...path, end] };
}
export function remaining(p: Saved, r: Route) {
  const points = r.points;
  let i = 0,
    best = Infinity;
  for (let k = 0; k <= Math.min(points.length - 2, 30); k++) {
    const d = Math.hypot(points[k][0] - p.x, points[k][1] - p.y);
    if (d < best) {
      i = k;
      best = d;
    }
  }
  if (i > 0 && best < 13) points.splice(0, i);
  let sum = 0,
    x = p.x,
    y = p.y;
  for (let j = 1; j < points.length; j++) {
    const [u, v] = points[j];
    sum += Math.hypot(u - x, v - y);
    x = u;
    y = v;
  }
  const [a, b] = points[1] ?? points[0];
  return { sum, yaw: Math.atan2(a - p.x, b - p.y) };
}
