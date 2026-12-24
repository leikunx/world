import type { Place, Point } from "../site";

// The long eastern edge of OSM way 1575637338 runs parallel to 新联路.
// The name and parcel are mapped. All dimensions inside it are estimates.
export const marketId = 1575637338;
export const marketAngle = Math.atan2(66.7, 26.4);
const c = Math.cos(marketAngle),
  s = Math.sin(marketAngle);
export const marketPoint = (u: number, v: number): Point => [
  -202 + c * u + s * v,
  -392 - s * u + c * v,
];
export const marketLocal = (x: number, z: number): Point => [
  c * (x + 202) - s * (z + 392),
  s * (x + 202) + c * (z + 392),
];

export const marketViews = [
  marketPoint(0, 34.4),
  marketPoint(-22, 28),
  marketPoint(22, 28),
] as const;
const [x, z] = marketViews[0];
export const marketPlace: Place = {
  id: "market",
  name: "豹子岭生鲜超市",
  x,
  z,
  heading: (-marketAngle * 180) / Math.PI,
  pitch: 6,
  pin: [-202, 8.5, -392],
  note: "位于新联路西侧、豹子岭社区旁。穿过绿色雨篷可进店。店名和地块来自地图，建筑与摊位为推定设计。",
};
