import { offset, track } from "./fixtures";
import { facade, type Builder } from "./kit";
import { drop, pitchY } from "./field-plan";
import { endBay } from "./south-bend";

type Profile = readonly [v: number, y: number];

export function standSlab(
  b: Builder,
  u: number,
  width: number,
  [from, low]: Profile,
  [to, high]: Profile,
  stone: number,
) {
  const run = to - from;
  const rise = high - low;
  const tilt = -Math.atan(rise / run);
  const thickness = 0.23;
  const [x, z] = offset(track, u, (from + to - Math.sin(tilt) * thickness) / 2);
  const y = (low + high - thickness * (1 + Math.cos(tilt))) / 2;
  b.add("block", stone, x, y, z, width, thickness, Math.hypot(run, rise), track[2], "stone", tilt);
}

export const northWingEnd = endBay - 5.57;
const northFace = -49.455;
export const northSkin = 0.28;
const ash = 0xece4da;
const brick = 0xc58068;
const base = 0xc2b4a9;
const rail = 0x73665c;
const stone = 0xded6c8;

// 29c11ae35402 and fd39ec9b882e show the field-facing windows and lower door.
// Ranges are estimates within the existing end tower and blocked stand strip.
export function northStand(b: Builder) {
  const f = facade(b, ...track);
  const fieldFace = northFace - northSkin / 2;
  const inner = -endBay + 6.66;
  const mid = -endBay - 0.38;
  const outer = -endBay - 6.66;
  for (const v of [inner, mid, outer])
    f("block", ash, northFace + 0.06, pitchY, v, 0.42, 15.95, 0.48);

  function brickwork(from: number, to: number, bottom: number, top: number) {
    f(
      "block",
      brick,
      fieldFace,
      bottom,
      (from + to) / 2,
      northSkin,
      top - bottom,
      to - from,
      "brick",
    );
  }

  function upperBay(from: number, to: number, count: number) {
    const bottom = 3.58;
    const top = 7.6;
    const spacing = (to - from) / count;
    const window = 0.8;
    brickwork(from, to, 2.76, bottom);
    brickwork(from, to, top, 10.59);
    let left = from;
    for (let i = 0; i < count; i++) {
      const v = from + (i + 0.5) * spacing;
      brickwork(left, v - window / 2, bottom, top);
      f("block", 0x5e6260, northFace - 0.215, bottom, v, 0.07, top - bottom, window);
      f(
        "block",
        0x748894,
        northFace - 0.171,
        bottom + 0.11,
        v,
        0.026,
        top - bottom - 0.22,
        window - 0.12,
        "glass",
      );
      if (!b.low) f("block", 0xbeb8ac, northFace - 0.14, bottom + 2.07, v, 0.044, 0.078, window);
      left = v + window / 2;
    }
    brickwork(left, to, bottom, top);
  }
  upperBay(mid, inner, 2);
  upperBay(outer, mid, 3);
  f("block", ash, northFace - 0.08, 2.31, (inner + outer) / 2, 0.49, 0.45, inner - outer);

  const door = outer + 1.65;
  const window = mid + 1.79;
  const plinth = pitchY + 0.69;
  brickwork(outer, door - 0.67, plinth, 2.31);
  brickwork(door + 0.67, window - 1.08, plinth, 2.31);
  brickwork(window + 1.08, inner, plinth, 2.31);
  brickwork(door - 0.67, door + 0.67, pitchY + 2.3, 2.31);
  brickwork(window - 1.08, window + 1.08, plinth, pitchY + 0.99);
  brickwork(window - 1.08, window + 1.08, pitchY + 2.16, 2.31);
  for (const [from, to] of [
    [outer, door - 0.67],
    [door + 0.67, inner],
  ] as const)
    f(
      "block",
      base,
      fieldFace,
      pitchY,
      (from + to) / 2,
      northSkin,
      plinth - pitchY,
      to - from,
      "stone",
    );
  f("block", 0x555451, northFace - 0.22, pitchY, door, 0.105, 2.3, 1.34);
  f("block", ash, northFace + 0.24, pitchY + 2.3, door, 0.72, 0.19, 1.71);
  f("block", 0x748894, northFace - 0.2, pitchY + 0.99, window, 0.1, 1.17, 2.16, "glass");

  // The outside stair remains inside the old stand's blocked footprint. Its
  // upper end meets the lowest seating tier at the existing field-relative 2.86 m.
  const u = -48.38;
  const width = 1.78;
  const upper: Profile = [-64.1, 2.86 - drop];
  const middle: Profile = [-67.36, pitchY + 0.95];
  const lower: Profile = [-68.1, middle[1]];
  const foot: Profile = [-69.78, pitchY];
  const sideRail = u + width / 2 - 0.04;
  const flights = [
    [foot, lower, 5],
    [middle, upper, 10],
  ] as const;
  for (const [start, end, count] of flights) {
    standSlab(b, u, width, [start[0], start[1] - 0.12], [end[0], end[1] - 0.12], stone);
    const run = (end[0] - start[0]) / count;
    const rise = (end[1] - start[1]) / count;
    for (let i = 0; i < count; i++) {
      const v = start[0] + (i + 0.5) * run;
      const y = start[1] + i * rise;
      f("block", stone, u, y - 0.137, v, width, rise + 0.137, run, "stone");
      if (!b.low || i % 2 === 0) f("block", rail, sideRail, y + rise, v, 0.033, 0.89, 0.033);
    }
  }
  const top: Profile = [-northWingEnd, upper[1]];
  for (const [[from, y], [to]] of [
    [lower, middle],
    [upper, top],
  ] as const)
    f("block", stone, u, y - 0.29, (from + to) / 2, width, 0.29, to - from, "stone");
  const railPoint = ([v, y]: Profile) => {
    const [x, z] = offset(track, sideRail, v);
    return [x, y + 1.02, z];
  };
  for (const [from, to] of [
    [foot, lower],
    [lower, middle],
    [middle, upper],
    [upper, top],
  ] as const)
    b.beam("block", rail, railPoint(from), railPoint(to), 0.072, 0.065);
  for (const [v, y] of [lower, middle, upper, top])
    f("block", rail, sideRail, y, v, 0.053, 0.99, 0.053);
}
