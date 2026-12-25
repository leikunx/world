import { edition } from "./edition";
import { artDoors } from "./arts-square-plan";
import { artsEntry, offset } from "./fixtures";
import { facade, pi, type Builder, type Material } from "./kit";
import { inscription } from "./materials";
import { openLeaves } from "./hall-doors";
import {
  artWest,
  artEast,
  artOpening,
  artFloor as y,
  artCeiling as ceiling,
  artSteps,
  artWalls,
  arcBays,
  curvature,
  foyer as g,
  ramp,
  rampFront,
} from "./hall-plan";

const cream = 0xe6daca,
  dark = 0x5f493c,
  brick = 0xa5523c;
export function artRoom(b: Builder, west: boolean) {
  const { x, z, w, d, turn } = west ? artWest : artEast;
  b.box(0xbd9c7b, x, 0, z, w, y, d, 0, "floor");
  b.box(cream, x, ceiling, z, w, 0.29, d);
  for (const wall of artWalls(west)) {
    const { x, z, w, d } = wall;
    b.box(brick, x, 0, z, w, ceiling, d, 0, "brick");
    b.box(0xb9aa94, x, 0, z, w + 0.075, y - 0.045, d + 0.075, 0, "stone");
  }
  if (!edition) {
    const opening = west
      ? facade(b, artDoors.west, 52.66, 0)
      : facade(b, 29.04, artDoors.east, -pi / 2);
    for (const s of [-1, 1]) opening("block", dark, s * artOpening, y, 0, 0.114, 2.59, 0.444);
    opening("block", dark, 0, y + 2.59, 0, 2 * artOpening + 0.18, ceiling - y - 2.59, 0.446);
  }
  const door = west ? facade(b, 29.56, turn, pi / 2) : facade(b, turn, 53.44, pi);
  for (const s of [-1, 1]) door("block", dark, s * artOpening, y, 0, 0.114, 2.59, 0.44);
  door("block", dark, 0, y + 2.59, 0, 2 * artOpening + 0.16, ceiling - y - 2.59, 0.43);
}

export function artFoyer(
  b: Builder,
  plaque: (text: string) => Material = (text) => inscription(text, "#773c2e", "#ffefd5", 216),
) {
  const f = facade(b, ...artsEntry);
  const span = g.span / 8;
  for (const a of arcBays) {
    const { u, v, w, yaw, back } = a;
    // The tangents rather than a flat backing describe the bowed frontage.
    f("block", 0xc0a691, u, 0, (back + v + 0.31) / 2, span, y - 0.002, v + 0.31 - back, "floor");
    f(
      "block",
      0xc5987a,
      u,
      ceiling + 0.06,
      (v + back - 0.15) / 2,
      span,
      4.76,
      v - back - 0.15,
      "brick",
    );
    f("block", cream, u, ceiling, (v + back) / 2, span, 0.09, v - back);
    f("block", brick, u, ceiling, v, w + 0.053, 4.86, 0.52, "brick", yaw);
    f("block", cream, u, 8.9, v, w + 0.091, 0.19, 0.77, "stone", yaw);
    if (a.glass) {
      f("block", 0x789397, u, y, v, w + 0.017, ceiling - y, 0.057, "clear", yaw);
      f("block", 0xc5b8a5, u, 2.57, v, w + 0.026, 0.067, 0.123, "plain", yaw);
      f("block", 0xbfb5a5, u + span / 2, y, curvature(u + span / 2), 0.066, ceiling - y, 0.134);
      if (a.i % 2 === 0) {
        f("block", dark, u, 5.27, v + 0.239, w * 0.74, 1.75, 0.188, "plain", yaw);
        f("block", 0x647377, u, 5.36, v + 0.323, w * 0.61, 1.57, 0.13, "glass", yaw);
      }
    }
    f("block", 0xd9cdbb, u, 0, v + 0.53, span, y, 1.68, "stone");
    for (const [j, step] of artSteps.entries()) {
      const start = step.edge - (j === 0 ? 0.77 : g.run);
      const mid = (step.edge + start) / 2,
        depth = (step.edge - start) * Math.cos(yaw);
      const extent = w + depth * Math.abs(Math.tan(yaw)) + 0.038;
      f("block", 0xd9cdbb, u, 0, v + mid, extent, step.y, depth + 0.024, "stone", yaw);
      f("block", 0x9e9485, u, step.y - 0.047, v + step.edge, w + 0.048, 0.03, 0.045, "plain", yaw);
    }
  }
  const edge = -g.span,
    last = arcBays[0]!;
  f(
    "block",
    brick,
    edge,
    0,
    (last.back + curvature(edge)) / 2,
    0.28,
    8.9,
    curvature(edge) - last.back,
    "brick",
  );
  if (!edition) {
    const end = arcBays.at(-1)!;
    f(
      "block",
      brick,
      g.span,
      0,
      (end.back + curvature(g.span)) / 2,
      0.28,
      8.9,
      curvature(g.span) - end.back,
      "brick",
    );
  }
  openLeaves(f, 0, y, 0, g.half, ceiling);
  // Older comparison editions placed the title on the northeast side.
  // Current R10 uses this opening as a secondary teaching-side entrance.
  if (edition) {
    f("block", 0xb52f25, 0, y + 2.335, 0.104, 2 * g.half + 0.23, 0.355, 0.034);
    f("block", 0x82291d, 0, y + 2.316, 0.105, 2 * g.half + 0.23, 0.023, 0.048);
    for (const [j, text] of [..."弼时艺术馆"].entries()) {
      const u = (j - 2) * 1.13,
        v = curvature(u) + 0.4,
        angle = Math.asin(u / g.radius);
      f("block", dark, u, 5.39, v, 0.73, 0.85, 0.32, "brick", angle);
      f(
        "block",
        0xffffff,
        u + Math.sin(angle) * 0.179,
        5.42,
        v + Math.cos(angle) * 0.179,
        0.69,
        0.78,
        0.067,
        plaque(text),
        angle,
      );
    }
  }
  const { start, end, mid, w } = ramp;
  const point = (u: number, h: number, v: number) => {
    const [x, z] = offset(artsEntry, u, v);
    return [x, h, z];
  };
  const landingMid = (end - g.span) / 2,
    length = -g.span - end;
  f(
    "block",
    0xbfb29c,
    landingMid,
    0,
    (ramp.back + rampFront) / 2,
    length,
    y,
    rampFront - ramp.back,
    "stone",
  );
  for (const v of [ramp.back, rampFront]) {
    f("block", dark, landingMid, y + 0.92, v, length, 0.067, 0.067);
    for (let j = 0; j <= 3; j++)
      f("column", dark, end + (length * j) / 3, y, v, 0.054, 0.94, 0.054);
  }
  for (const [u, a, c] of [
    [end, ramp.back, mid - w / 2],
    [-g.span, 0.54, rampFront],
  ] as const) {
    for (let j = 0; j <= 3; j++) f("column", dark, u, y, a + ((c - a) * j) / 3, 0.061, 0.94, 0.061);
    f("block", dark, u, y + 0.92, (a + c) / 2, 0.07, 0.067, c - a);
  }
  const slope = Math.atan2(y - 0.095, end - start);
  const [x, z] = offset(artsEntry, (start + end) / 2, mid);
  b.add(
    "block",
    0xc0b9aa,
    x,
    (y + 0.095) / 2 - 0.19,
    z,
    Math.hypot(end - start, y - 0.095),
    0.19,
    w,
    artsEntry[2],
    "stone",
    0,
    slope,
  );
  for (const side of [-1, 1]) {
    const v = mid + (side * w) / 2;
    for (const h of [0.53, 0.94])
      b.beam("column", dark, point(start, h + 0.095, v), point(end, h + y, v), 0.061);
    for (let j = 0; j <= 12; j++) {
      const t = j / 12;
      f("column", dark, start + (end - start) * t, 0.095 + (y - 0.095) * t, v, 0.046, 0.94, 0.046);
    }
  }
}
