import type { Point } from "../geography";
import {
  driveway,
  itinerary,
  lake,
  north,
  plan,
  reverse,
  south,
  type Destination,
  type Segment,
} from "./routes";
import { eastbound, westbound } from "./tracks";

const stops = [
  { name: "尹山湖", portal: "1 号口", gate: [5810.444, 7219.353], east: 0, west: 44 },
  { name: "独墅湖南", portal: "", gate: undefined, east: 4, west: 38 },
  { name: "独墅湖邻里中心", portal: "3 号口", gate: [8481.568, 6578.928], east: 26, west: 15 },
  { name: "月亮湾", portal: "2 号口", gate: [8970.877, 5861.024], east: 38, west: 0 },
] as const;
const at = (id: Destination) => (id === "yinshanhu" ? 0 : id === "zhongmeng" ? 2 : 3);
export function connection(id: Destination): Segment[] {
  const gate = [...stops[at(id)].gate] as Point;
  // All three connectors follow walkable street edges in either direction.
  if (id === "yinshanhu")
    return [
      ["郭新东路", [gate, [5711.8, 7197.5], [5434.4, 7195.5], [5159.5, 7196.1]]],
      ["东安路", [[5208.9, 7393.9], lake]],
    ];
  if (id === "zhongmeng")
    return [
      [
        "若水路",
        [
          gate,
          [8497.5, 6618.2],
          [8600.4, 6626.6],
          [8637.8, 6627.6],
          [8652.96, 6627.92],
          [8722.37, 6625.62],
          [8835.43, 6610.28],
          [8922.8, 6589.77],
          [8947.96, 6583.86],
          [8963.7, 6578.7],
          [9162.5, 6501.1],
        ],
      ],
      ...south.slice(2),
      driveway(id),
    ];
  return [["月亮湾", [gate, [8981, 5838.9]]], ...north, driveway(id)];
}
export function transitPlan(to: Destination, from: Destination) {
  const a = at(from),
    b = at(to);
  if (a === b) {
    const access = itinerary(plan(to, from));
    return { access, path: access };
  }
  const east = b > a;
  const dir = east ? "east" : "west";
  const track = east ? eastbound : westbound;
  const first = stops[a][dir],
    last = stops[b][dir];
  const route: Segment = ["地铁 2 号线", track.slice(first, last + 1)];
  const rail = itinerary([route]);
  const platforms = stops
    .filter((s) => s[dir] >= first && s[dir] <= last)
    .sort((u, v) => u[dir] - v[dir])
    .map((s) => {
      const index = s[dir] - first;
      const leg = rail.legs[index] ?? rail.legs.at(-1)!;
      return {
        name: s.name,
        gate: s.gate ? ([...s.gate] as Point) : undefined,
        portal: s.portal,
        at: track[s[dir]]!,
        distance: index === rail.legs.length ? rail.total : leg.start,
        yaw: leg.yaw,
      };
    });
  const entry = connection(from).reverse().map(reverse);
  const exit = connection(to);
  const path = itinerary([...entry, route, ...exit]);
  return {
    access: itinerary(entry),
    egress: itinerary(exit),
    rail,
    platforms,
    path,
    direction: east ? "桑田岛" : "尹山湖",
  };
}
export type Platform = NonNullable<ReturnType<typeof transitPlan>["platforms"]>[number];
