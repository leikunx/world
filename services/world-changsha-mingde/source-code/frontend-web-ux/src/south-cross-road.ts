import { walks } from "./covered-plan";
import type { Builder } from "./kit";
import { line, pathWidth, type Point } from "./site";

export const southCrossRoadWay = 470178153;
const [west, crossing, east, bend] = line(southCrossRoadWay) as [Point, Point, Point, Point];
const width = pathWidth("residential");
const roadTop = 0.078;
const roadTint = 0x767675;
const paint = 0xeae5d7;
const curb = 0xb78a33;

export const southCrossFloor = {
  x: walks[1].x,
  width: 4.17,
  north: crossing[1] - width / 2,
  south: crossing[1] + width / 2,
  base: -0.02,
  top: 0.13,
};

function atX(a: Point, c: Point, x: number): Point {
  return [x, a[1] + ((x - a[0]) * (c[1] - a[1])) / (c[0] - a[0])];
}

export function renderSouthCrossRoad(b: Builder) {
  const { x, width: floorWidth, north, south, base, top } = southCrossFloor;
  // Limit the finish to the two tree-lined approaches in fb39c53ab419.
  // The footage has no measured paint or curb endpoints.
  const start = atX(west, crossing, x - 11);
  const end = atX(crossing, east, x + 11);
  const left = atX(west, crossing, x - floorWidth / 2);
  const right = atX(crossing, east, x + floorWidth / 2);

  function asphalt(a: Point, c: Point, tint: number) {
    const dx = c[0] - a[0];
    const dz = c[1] - a[1];
    b.box(
      tint,
      (a[0] + c[0]) / 2,
      roadTop - 0.12,
      (a[1] + c[1]) / 2,
      Math.hypot(dx, dz),
      0.12,
      width,
      -Math.atan2(dz, dx),
      "asphalt",
    );
  }
  // Retain the surveyed pavement widths, end caps and both junction pads.
  asphalt(atX(west, crossing, west[0] - 0.02), start, 0x888888);
  asphalt(start, crossing, roadTint);
  asphalt(crossing, end, roadTint);
  asphalt(end, atX(crossing, east, east[0] + 0.02), 0x888888);
  b.path(0x888888, east, bend, width, roadTop, 0.12, "asphalt");
  b.add("column", roadTint, crossing[0], -0.04, crossing[1], 7.55, 0.115, 7.55, 0, "asphalt");
  b.add("column", 0x888888, east[0], -0.04, east[1], 7.55, 0.115, 7.55, 0, "asphalt");

  // The asphalt across the gallery uses the existing slab's walking level.
  b.box(roadTint, x, base, (north + south) / 2, floorWidth, top - base, width, 0, "asphalt");
  for (const [a, c] of [
    [start, left],
    [right, end],
  ] as const) {
    const dx = c[0] - a[0];
    const dz = c[1] - a[1];
    const length = Math.hypot(dx, dz);
    const yaw = -Math.atan2(dz, dx);
    const cx = (a[0] + c[0]) / 2;
    const cz = (a[1] + c[1]) / 2;
    for (const sign of [-1, 1]) {
      const stripeOffset = sign * (width / 2 - 0.33);
      const curbOffset = sign * (width / 2 + 0.11);
      b.box(
        paint,
        cx - (dz / length) * stripeOffset,
        roadTop,
        cz + (dx / length) * stripeOffset,
        length,
        0.004,
        0.12,
        yaw,
      );
      b.box(
        curb,
        cx - (dz / length) * curbOffset,
        0,
        cz + (dx / length) * curbOffset,
        length,
        roadTop + 0.08,
        0.18,
        yaw,
      );
    }
  }
  for (const z of [north + 0.33, south - 0.33]) b.box(paint, x, top, z, floorWidth, 0.004, 0.12);
}
