import { gymRoof } from "./gym-roof";
import { drop } from "./field-plan";
import { gymPreview } from "./gym-plan";
// Short sightlines through the arcades reach solid objects in another district.
// Show their footprints with the base Sculta kit until all detail has arrived.
// The library approach shares its visible bank with the detailed waterfront.
import { bank } from "./bank";
import { southShell } from "./gym-south-shell";
import { laterBend, edition } from "./edition";
import { arbor, basketball, bridge, offset, track } from "./fixtures";
import {
  bridgeBase,
  deck,
  eighth,
  lintelRadius,
  pavilionBays,
  pavilionEntrance,
  pavilionStep,
  railDepth,
  railOffset,
  seatDepth,
  platformRadius,
} from "./lake-plan";
import { facade, type Builder } from "./kit";
import { pond } from "./site";

export function distantLake(b: Builder) {
  const xs = pond.map((p) => p[0]),
    zs = pond.map((p) => p[1]);
  const x0 = Math.min(...xs),
    z0 = Math.min(...zs);
  const width = Math.max(...xs) - x0,
    depth = Math.max(...zs) - z0;
  b.add(
    "shore",
    edition ? 0x7eadae : 0x465728,
    x0 + width / 2,
    -0.013,
    z0 + depth / 2,
    width,
    0.065,
    depth,
  );
  bank(b, true);
  const { z } = bridge;
  bridgeBase(b);
  for (const { x, y, length, roll } of deck) {
    const h = 0.121;
    b.add("block", 0x777977, x, y - h, z, length + 0.018, h, 4.12, 0, "plain", 0, roll);
    for (const side of [-1, 1]) {
      const v = z + side * railOffset,
        u = x - (length * Math.cos(roll)) / 2;
      b.add("block", 0xe4e2db, x, y, v, length, 1.04, railDepth, 0, "plain", 0, roll);
      b.box(0xebe9e2, u, bridge.top(u), v, railDepth, 1.34, railDepth);
    }
  }
  // The lakeside pack can still be in flight here. Shape both roof tiers
  // with only the base kit and keep the same entrances between stone seats.
  const [x, v] = arbor,
    floor = 2 * pavilionStep;
  // Match the south flat of the octagon using the twelve-sided base-kit column.
  const halfFace = Math.PI / 12;
  const span = (platformRadius * 2 * Math.cos(eighth)) / Math.cos(halfFace);
  b.add("column", 0xdad3c8, x, 0, v, span, floor, span, halfFace);
  pavilionEntrance(b);
  b.add("column", 0x733c31, x, 4.508, v, 3.93, 0.49, 3.93);
  b.add("column", 0xd8d4c8, x, 4.964, v, 3.97, 0.44, 3.97);
  b.add("column", 0x313338, x, 6.516, v, 0.245, 0.814, 0.245);
  for (const { frame, x: postX, z: postZ, seat } of pavilionBays) {
    b.add("column", 0xc9c7bf, postX, floor, postZ, 0.31, 3.52, 0.31);
    facade(b, ...frame)("block", 0xe3e0da, 0, 3.394, lintelRadius, 2.24, 0.39, 0.28);
    if (seat)
      b.box(
        0xd8d6ce,
        seat.center[0],
        floor,
        seat.center[1],
        seat.width,
        seat.top - floor,
        seatDepth,
        frame[2],
      );
    // One corner rib per bay keeps the lifted silhouette while the
    // individual tile fans and bracket sets are loading.
    for (const [r, y] of [
      [3.5, 3.8],
      [2.89, 5.39],
    ] as const) {
      const [u, w] = offset(frame, r * Math.tan(eighth), r);
      b.beam(
        "branch",
        0x333941,
        [x + (u - x) * 0.935, y, v + (w - v) * 0.935],
        [x + (u - x) * 1.045, y + 0.595, v + (w - v) * 1.045],
        0.194,
      );
    }
    const [u, w] = offset(frame, 0, 2.59);
    b.add(
      "hip",
      0x484c50,
      u,
      4.205 - 1.02,
      w,
      7 * Math.tan(eighth),
      2.04,
      0.22,
      frame[2],
      "plain",
      -1.13,
    );
    const [a, c] = offset(frame, 0, 1.445);
    b.add(
      "gable",
      0x484c50,
      a,
      6.025 - 1.59,
      c,
      0.16,
      3.18,
      5.8 * Math.tan(eighth),
      frame[2] + Math.PI / 2,
      "plain",
      0,
      -1.16,
    );
  }
  return b.build("屈子湖 · 远景");
}

export function distantSports(b: Builder) {
  b.box(0xddd6ce, -49.2, 0, 36, 73.3, 15.17, 31.4);
  if (laterBend) southShell(b);
  else b.box(0xe3dbce, -44, 0, 56.6, 63, 12.5, 11);
  gymPreview(b);
  if (laterBend) gymRoof(b);
  else b.add("hip", 0x6481a8, -49.2, 15.17, 36, 74.3, 2.31, 32.45);
  b.atLevel(-drop, () => {
    const f = facade(b, ...track);
    f("block", 0xb35c4f, 0, -0.02, 0, 91, 0.14, 159);
    f("block", 0x749a59, 0, 0.13, 0, 70, 0.032, 109);
    f("block", 0xcebeac, -53.6, -0.05, 0, 13, 1.2, 151);
    for (let i = 0; i < 6; i++)
      f("block", i % 2 ? 0xa0b6bf : 0xe6dbc5, -48.3 - i * 1.9, 0, 0, 1.93, 1.55 + 0.8 * i, 151);
    f("block", 0x6082ab, -52.3, 12.25, 0, 16, 0.3, 36);
    for (let i = -2; i <= 2; i++) f("block", 0xeee4da, -57.8, 4, 7.6 * i, 0.62, 8.25, 0.64);
    for (const side of [-1, 1]) {
      f("block", 0xd9e2d6, 0, 2.55, side * 52, 7.45, 0.12, 0.12);
      for (const u of [-1, 1]) {
        f("block", 0xb5b3b0, u * 46.5, 0, u > 0 && side > 0 ? 44 : side * 57, 0.36, 18, 0.36);
        f("block", 0xefebe8, u * 46.5, 17.6, u > 0 && side > 0 ? 44 : side * 57, 0.55, 1.43, 3.63);
        for (const v of [52, 54])
          f("block", 0xe8e9e0, u * 3.66, 0.16, side * v, 0.134, 2.44, 0.134);
      }
      for (let j = -8; j <= 8; j++)
        f("block", 0xedeee8, j * 0.45, 0.16, side * 54, 0.039, 2.41, 0.04);
    }
  });
  const court = facade(b, ...basketball);
  court("block", 0x658383, 0, -0.04, 0, 37, 0.15, 129);
  for (const x of [-9, 9])
    for (const v of [-48, -16, 16, 48])
      for (const direction of [-1, 1]) {
        court("block", 0x397a7e, x, 0, v + direction * 15.2, 0.34, 3.54, 0.34);
        court("block", 0xe8e4d7, x, 3.03, v + direction * 12.97, 1.8, 1.18, 0.1);
      }
  return b.build("运动区 · 远景");
}
