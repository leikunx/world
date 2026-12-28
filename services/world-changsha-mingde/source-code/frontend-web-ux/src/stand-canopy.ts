import { offset, track } from "./fixtures";
import { deck, drop, rostrum } from "./field-plan";
import type { Builder, Facade } from "./kit";
import {
  shortSlotJoints,
  stagePiers,
  stageRear,
  stageRoof,
  streetEnd,
  streetStageTop,
  westBack,
  wingEnd,
  wingLintel,
  wingSill,
  wingStart,
  wingTop,
} from "./stand-plan";

const plaster = 0xe7dfd4;
const brick = 0xc58068;
const streetBrick = 0xae7060;
const steel = 0x6d6c65;

// The field-side short slots and tall openings are framed by the rear wall.
export function standRearFrame(f: Facade) {
  const { u, depth, jamb, middle, shortSill, shortHead, openSill, openHead, headDepth } = stageRear;
  const edge = rostrum.edge;
  f("block", brick, u, deck, 0, depth, shortSill - deck, 2 * edge, "brick");
  f("block", plaster, u, shortHead, 0, depth, openSill - shortHead, 2 * edge);
  f("block", plaster, u, openHead, 0, depth, headDepth, 2 * edge);
  // The unlit sign strip sits on the field-facing lintel.
  f("block", 0x41423f, u + depth / 2 + 0.022, openHead + 0.06, 0, 0.045, 0.32, 20.6);
  f("block", plaster, u, shortSill, 0, depth, openHead - shortSill, middle);
  for (const side of [-1, 1]) {
    f(
      "block",
      plaster,
      u,
      shortSill,
      side * ((edge + jamb) / 2),
      depth,
      openHead - shortSill,
      edge - jamb,
    );
    for (const v of shortSlotJoints(side))
      f("block", plaster, u, shortSill, v, depth, shortHead - shortSill, 0.4);
  }
  const supportBase = stageRear.openHead + stageRear.headDepth;
  for (const v of stagePiers)
    f(
      "block",
      plaster,
      stageRear.u,
      supportBase,
      v,
      stageRear.depth,
      stageRoof.bearing - supportBase,
      v === 0 ? stageRear.middle : 0.4,
    );
}

type WindowRow = readonly [bottom: number, top: number];

function windowWall(
  f: Facade,
  from: number,
  to: number,
  count: number,
  top: number,
  rows: readonly WindowRow[],
) {
  const u = westBack;
  const thickness = 1.07;
  const face = u - thickness / 2;
  const span = (to - from) / count;
  const trim = 0.37;
  let base = -2.85;
  for (const [bottom, head] of rows) {
    f("block", streetBrick, u, base, (from + to) / 2, thickness, bottom - base, to - from, "brick");
    const width = span * 0.62;
    const side = (span - width) / 2;
    for (let i = 0; i < count; i++) {
      const mid = from + (i + 0.5) * span;
      for (const dir of [-1, 1])
        f(
          "block",
          streetBrick,
          u,
          bottom,
          mid + (dir * (width + side)) / 2,
          thickness,
          head - bottom,
          side,
          "brick",
        );
      f("block", 0x655445, face + 0.12, bottom, mid, 0.07, head - bottom, width);
      for (let j = -1; j <= 1; j++)
        f(
          "block",
          0x748894,
          face + 0.075,
          bottom + 0.068,
          mid + (j * width) / 3,
          0.035,
          head - bottom - 0.136,
          width / 3 - 0.074,
          "glass",
        );
      f("block", plaster, face - 0.01, bottom - 0.105, mid, 0.16, 0.095, width + 0.15);
    }
    base = head;
  }
  f("block", streetBrick, u, base, (from + to) / 2, thickness, top - base, to - from, "brick");
  for (let i = 0; i < count; i++)
    f("block", plaster, face - 0.024, 0.08, from + i * span, 0.32, top - 0.08, trim);
}

// The west facade is a separate window wall below the field apertures.
// At centre, its vent openings align with the short slots in the inner wall.
export function standStreetWall(f: Facade) {
  const u = westBack;
  const { jamb, middle, shortHead, shortSill } = stageRear;
  const centralSill = shortSill - drop;
  windowWall(f, -jamb, jamb, 4, centralSill, [[1.26, 2.09]]);
  f(
    "block",
    streetBrick,
    u,
    shortHead - drop,
    0,
    1.07,
    streetStageTop - (shortHead - drop),
    2 * jamb,
    "brick",
  );
  f("block", plaster, u, centralSill, 0, 1.1, shortHead - shortSill, middle);
  for (const side of [-1, 1]) {
    for (const v of shortSlotJoints(side))
      f("block", streetBrick, u, centralSill, v, 1.07, shortHead - shortSill, 0.4, "brick");
  }
  const windowRows = [
    [1.26, 2.15],
    [3.27, 4.18],
  ] as const;
  windowWall(f, -wingStart, -jamb, 1, wingSill, windowRows);
  windowWall(f, jamb, wingStart, 1, wingSill, windowRows);
  for (const side of [-1, 1]) {
    const from = side < 0 ? -wingEnd : wingStart;
    const to = side < 0 ? -wingStart : wingEnd;
    // Seven south openings can be counted in the street photo. The northern
    // stretch retains the eight intervals of the field review.
    const count = side < 0 ? 8 : 7;
    windowWall(f, from, to, count, wingSill, windowRows);
    f(
      "block",
      streetBrick,
      u,
      -2.85,
      (side * (wingEnd + streetEnd)) / 2,
      1.07,
      wingSill + 2.85,
      streetEnd - wingEnd,
      "brick",
    );
    f("block", plaster, u, wingLintel, (from + to) / 2, 1.24, wingTop - wingLintel, to - from);
    f("block", plaster, u, wingSill - 0.135, (from + to) / 2, 1.18, 0.135, to - from);
    const span = (to - from) / count;
    for (let i = 0; i <= count; i++)
      f(
        "block",
        plaster,
        u,
        wingSill - 0.08,
        from + i * span,
        1.24,
        wingLintel - wingSill + 0.08,
        0.45,
      );
  }
  f("block", 0xc2b4a9, u, 0.03, 0, 1.144, 0.7, 2 * streetEnd, "stone");
}

// Thin repeated chords and webs on both axes. Use the same bundled box mesh
// in each detail tier. Coordinates are field-relative, under the existing roof.
export function standRoofTrusses(b: Builder) {
  const rows = b.low
    ? [stageRear.u, -57.8, -51.1, -44.52]
    : [stageRear.u, -57.8, -53.4, -48.96, -44.52];
  const half = 17.8;
  const low = stageRoof.bearing;
  const high = 12.2;
  const panels = 8;
  const point = (u: number, y: number, v: number) => {
    const [x, z] = offset(track, u, v);
    return [x, y, z];
  };
  for (const u of rows) {
    for (const y of [low, high])
      b.beam("block", steel, point(u, y, -half), point(u, y, half), 0.105);
    for (let i = 0; i < panels; i++) {
      const left = (2 * half * i) / panels - half;
      const right = (2 * half * (i + 1)) / panels - half;
      const peak = point(u, high, (left + right) / 2);
      b.beam("block", steel, point(u, low, left), peak, 0.078);
      b.beam("block", steel, peak, point(u, low, right), 0.078);
    }
  }
  const ribs = b.low ? [-half, 0, half] : [-half, -half / 2, 0, half / 2, half];
  for (const v of ribs) {
    const start = rows[0]!;
    const end = rows[rows.length - 1]!;
    for (const y of [low, high])
      b.beam("block", steel, point(start, y, v), point(end, y, v), 0.105);
    for (let i = 1; i < rows.length; i++) {
      const back = rows[i - 1]!;
      const front = rows[i]!;
      const peak = point((back + front) / 2, high, v);
      b.beam("block", steel, point(back, low, v), peak, 0.078);
      b.beam("block", steel, peak, point(front, low, v), 0.078);
    }
  }
}
