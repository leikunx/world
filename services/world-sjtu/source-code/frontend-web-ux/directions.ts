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
  const path = g.route(begin, end) as Point[];
  if (!path.length) throw Error("No connected route");
  const [x, y] = path.at(-1)!;
  const gap = Math.hypot(end[0] - x, end[1] - y);
  // The last line to a door is a bearing, not necessarily a road. Leave
  // small registration offsets alone. The guide advances at 13 metres.
  const approach = gap > 13 ? gap : 0;
  // Starting on the road node itself must not give an arbitrary north
  // arrow or conceal the last walking section until the player moves.
  const onRoad = Math.hypot(begin[0] - path[0][0], begin[1] - path[0][1]) < 0.5;
  return { target: site, points: onRoad ? [...path, end] : [begin, ...path, end], approach };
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
