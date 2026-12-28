import { rearBays } from "./shuren-plan";
import { porchPlan as p, type facadePlan } from "./gallery-plan";
import { sideDoors, wallRuns } from "./covered-plan";
import type { Facade } from "./kit";

const walnut = 0x86543e,
  edge = 0x5e483b;

export function displayCase(f: Facade, u: number, v: number, w: number, d: number, low: boolean) {
  const y = p.floor;
  for (const side of [-1, 1]) {
    f("block", edge, u + (side * (w - 0.16)) / 2, y, v, 0.13, 2.46, d);
    f("block", walnut, u, y + 0.425, v, w, 1.99, d * 0.53);
    f("block", 0xefe1c6, u, y + 0.5, v + side * 0.3 * d, w - 0.22, 1.78, 0.08);
    for (let i = -1; i <= 1; i++) {
      const a = u + i * w * 0.285;
      f("block", 0x6c4838, a, y + 0.75, v + side * d * 0.388, w * 0.229, 1.23, 0.07);
      f(
        "block",
        [0x8d9f99, 0x8599a1, 0xc18e70][i + 1]!,
        a,
        y + 0.82,
        v + side * d * 0.442,
        w * 0.208,
        1.08,
        0.044,
      );
      if (!low) {
        f("block", 0xf1d6ad, a, y + 1.13, v + side * d * 0.48, w * 0.14, 0.51, 0.025);
        for (let j = -1; j <= 1; j++)
          f(
            "block",
            0x6f4936,
            a + w * 0.041 * j,
            y + 1.15,
            v + side * d * 0.501,
            w * 0.022,
            0.31,
            0.022,
          );
        f("block", 0x8f4f39, a, y + 1.46, v + side * d * 0.503, w * 0.128, 0.063, 0.024);
      }
    }
  }
  f("block", edge, u, y + 2.39, v, w + 0.07, 0.09, d + 0.026);
}

export function plazaRoom(f: Facade, plan: ReturnType<typeof facadePlan>, low: boolean) {
  const y = p.floor;
  for (const { u, v, w, d, kind } of plan.furniture) {
    if (kind === "column") {
      f("block", 0xeae1d2, u, y, v, w, p.soffit - y, d);
      f("block", 0x877b6c, u, y, v, w + 0.04, 0.37, d + 0.04);
      f("block", 0xc3b19f, u, p.soffit - 0.25, v, w + 0.11, 0.25, d + 0.11);
    } else if (kind === "display") displayCase(f, u, v, w, d, low);
    else if (kind === "bench") {
      f("block", walnut, u, y + 0.38, v, w, 0.097, d);
      for (const side of [-1, 1]) f("block", edge, u + side * w * 0.35, y, v, 0.18, 0.39, d * 0.81);
    } else if (kind === "reading") {
      f("block", 0xcd9e73, u, y + 0.704, v, w, 0.076, d * 0.54);
      for (const side of [-1, 1]) {
        f("block", walnut, u + side * w * 0.388, y, v, 0.147, 0.72, 1.02);
        f("block", walnut, u, y + 0.39, v + side * 0.96, w - 0.12, 0.08, 0.35);
        for (const j of [-1, 1])
          f("block", edge, u + j * w * 0.34, y, v + side * 0.96, 0.14, 0.39, 0.29);
      }
    }
  }
  const door = plan.lobby === 1 ? sideDoors.library : sideDoors.sizhen;
  const opening = (door.z - plan.z) * plan.lobby - plan.depth / 2;
  const end = -0.345,
    start = -plan.depth - end;
  for (const side of [-1, 1]) {
    // The local axis is reversed in the south hall.
    const lining = side * plan.lobby < 0 ? wallRuns(start, end, opening) : [[start, end] as const];
    for (const [a, b] of lining) {
      f(
        "block",
        0xe2d1bb,
        side * (plan.width / 2 - 0.49),
        y,
        (a + b) / 2,
        0.21,
        p.soffit - y,
        b - a,
      );
      f("block", 0x976850, side * (plan.width / 2 - 0.38), y, (a + b) / 2, 0.07, 1.03, b - a);
    }
    f("block", 0x918878, side * 2.55, y + 0.001, -plan.depth / 2, 0.084, 0.003, plan.depth - 1.6);
  }
  if (plan.photoHall) {
    for (const sign of [-1, 1]) {
      // Leave the inner lining open behind the glazed east bays.
      const start = sign < 0 ? plan.pitch * rearBays : 4.52;
      const width = (plan.width - 0.83) / 2 - start;
      f(
        "block",
        0xf2eade,
        sign * (start + width / 2),
        y,
        -plan.depth + 0.62,
        width,
        p.soffit - y,
        0.22,
      );
    }
  } else f("block", 0xf2eade, 0, y, -plan.depth + 0.62, plan.width - 0.83, p.soffit - y, 0.22);
  for (let i = -4; i <= 4; i++) {
    if (plan.photoHall && Math.abs(i) < 3) continue;
    const u = i * 5.7;
    const room = plan.southReading;
    const cut = room && u > room.west && u < room.east;
    const beamBack = -plan.depth + 0.51;
    const beamFront = cut ? room.north - room.wall / 2 : -0.51;
    f(
      "block",
      0xddc8aa,
      u,
      p.soffit - 0.12,
      cut ? (beamBack + beamFront) / 2 : -plan.depth / 2,
      0.31,
      0.136,
      cut ? beamFront - beamBack : plan.depth - 1.02,
    );
    for (const v of [5.72, plan.depth - 4.4]) {
      if (cut && -v >= room.north) continue;
      if (plan.lobby > 0) {
        for (const offset of [-0.48, 0.48])
          f("block", 0x968c80, i * 5.7, p.soffit - 0.364, -v + offset, 0.018, 0.26, 0.018);
        f("block", 0xb4b3ad, i * 5.7, p.soffit - 0.41, -v, 0.202, 0.068, 1.24);
        for (const a of [-0.045, 0.045])
          f("block", 0xfffbe8, i * 5.7 + a, p.soffit - 0.45, -v, 0.073, 0.042, 1.195, "lantern");
        continue;
      }
      f("block", 0x71685c, i * 5.7, p.soffit - 0.175, -v, 0.41, 0.073, 1.26);
      f("block", 0xffefce, i * 5.7, p.soffit - 0.203, -v, 0.35, 0.035, 1.12, "lantern");
    }
  }
}
