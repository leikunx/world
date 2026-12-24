import type { Footprint } from "../site";
import { marketLocal, marketPoint } from "./market-location";
export { marketId, marketPlace } from "./market-location";

// Shop-local coordinates. Positive v points out of the door toward 新联路.
function outline(u: number, v: number, w: number, d: number): Footprint {
  const a = w / 2,
    b = d / 2;
  return [
    marketPoint(u - a, v - b),
    marketPoint(u + a, v - b),
    marketPoint(u + a, v + b),
    marketPoint(u - a, v + b),
  ];
}
export const marketRing = outline(0, 0, 45, 30);
export function inMarket(x: number, z: number) {
  const [u, v] = marketLocal(x, z);
  return (Math.abs(u) < 25 && v > -16 && v < 31) || (Math.abs(u) < 3.5 && v >= 31 && v < 39);
}
export function marketClearance(x: number, z: number) {
  const [u, v] = marketLocal(x, z);
  return (Math.abs(u) < 29 && v > -21 && v < 34) || (Math.abs(u) < 6 && v >= 34 && v < 44);
}

export const marketFloor = 0.095;
export const marketPillars = [-20, -12, -4, 4, 12, 20];
export const marketAisles = [-17, -11, -5, 5, 11, 17];
export const marketStalls = marketAisles.flatMap((u, i) =>
  [-5, 5].map((v, j) => ({ u, v, type: (i + j * 4) % 6 })),
);
export const marketTills = [-14, -8, 8, 14];

// Keep the open floor and the underside of each overhang clear. A player
// inside the shop cannot take off through the roof or land in a display.
export const marketBounds: { ring: Footprint; high: number; low: number }[] = [];
function solid(u: number, v: number, w: number, d: number, high: number, low = 0) {
  marketBounds.push({ ring: outline(u, v, w, d), low, high });
}
solid(0, -14.8, 45, 0.4, 6);
for (const side of [-1, 1]) {
  solid(side * 22.3, 0, 0.4, 29.2, 6);
  solid(side * 12.5, 14.8, 20, 0.4, 6);
}
solid(0, 14.8, 5, 0.4, 6, 3.6);
solid(0, 0, 46.6, 31, 6.43, 5.4);
solid(0, 0, 38, 9.4, 8.6, 6.35);
solid(0, 17.6, 45.6, 5.2, 4.54, 3.68);
solid(0, 19.8, 10, 0.8, 7.1, 4.48);
for (const u of marketPillars) solid(u, 19.5, 0.52, 0.52, 3.8);
for (const { u, v } of marketStalls) solid(u, v, 2.4, 6, 1.28);
for (const u of marketTills) solid(u, 11.6, 1.4, 2.8, 1.55);
solid(0, -13.8, 42, 1.6, 2.745);
for (const u of marketAisles) solid(u, 7.55, 2.72, 0.14, 6, 2.86);
for (const side of [-1, 1])
  for (const u of [5.5, 16.5]) solid(side * u, -15.44, 6.2, 0.88, 3.975, 3.695);
