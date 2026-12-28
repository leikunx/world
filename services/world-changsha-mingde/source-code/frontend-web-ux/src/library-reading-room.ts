import { porchPlan as p } from "./gallery-plan";
import type { Facade, Material } from "./kit";
import { southReadingPrint } from "./library-print";
import {
  southChairSize,
  southDuctBranches,
  southReadingRoom as room,
  southTableChairs,
  southTableHeight,
} from "./library-reading-plan";

const plaster = 0xe7e5df;
const skirting = 0x515451;
const timber = 0x9e6338;
const tableTop = 0xc5894a;
const metal = 0x87908c;
const ductBody = 0x303637;
const trim = 0x464b48;

function windowWalls(f: Facade, low: boolean) {
  const sill = p.floor + 0.98;
  const head = p.soffit - 0.62;
  const middle = (room.west + room.east) / 2;
  for (const { v, inside, windows } of room.windowWalls) {
    f("block", plaster, middle, p.floor, v, room.length, sill - p.floor, room.wall);
    f("block", plaster, middle, head, v, room.length, p.soffit - head, room.wall);
    f("block", plaster, middle, head, v + inside * 0.105, room.length, 0.16, 0.11);
    f("block", skirting, middle, p.floor, v + inside * 0.074, room.length, 0.085, 0.022, "stone");

    let cursor = room.east;
    for (const [a, b] of windows) {
      const width = b - a;
      const at = (a + b) / 2;
      f("block", plaster, (cursor + b) / 2, sill, v, cursor - b, head - sill, room.wall);
      cursor = a;
      f("block", 0xd4d1ca, at, sill - 0.018, v + inside * 0.021, width, 0.058, 0.192, "stone");
      f("block", 0xaab7ae, at, sill + 0.043, v, width - 0.048, head - sill - 0.071, 0.021, "clear");
      for (const edge of [a + 0.023, at, b - 0.023])
        f("block", 0x777b72, edge, sill + 0.034, v, 0.043, head - sill - 0.034, 0.052);
      f("block", 0x777b72, at, head - 0.039, v, width, 0.039, 0.052);

      if (inside < 0)
        for (const edge of [a, b])
          f(
            "block",
            0x9b5341,
            edge,
            sill,
            v - inside * 0.005,
            0.042,
            head - sill,
            room.wall,
            "brick",
          );

      const curtainShades = [0x6b5642, 0x806a51, 0x978167, 0x756149];
      const count = low ? 5 : 9;
      const foldWidth = (0.37 * width) / count;
      for (const end of [-1, 1]) {
        const start = end < 0 ? a + 0.018 : b - count * foldWidth - 0.018;
        for (let i = 0; i < count; i++) {
          const u = start + (i + 0.5) * foldWidth;
          const vFold = v + inside * (0.104 + 0.022 * (i % 2));
          f(
            "block",
            curtainShades[i % curtainShades.length]!,
            u,
            sill - 0.11,
            vFold,
            foldWidth + 0.002,
            head - sill + 0.09,
            0.061,
          );
        }
      }
    }
    f(
      "block",
      plaster,
      (cursor + room.west) / 2,
      sill,
      v,
      cursor - room.west,
      head - sill,
      room.wall,
    );
  }
  f(
    "block",
    plaster,
    room.west,
    p.floor,
    room.center,
    room.wall,
    p.soffit - p.floor,
    room.roomWidth,
  );
  f(
    "block",
    skirting,
    room.west + 0.077,
    p.floor,
    room.center,
    0.024,
    0.085,
    room.roomWidth,
    "stone",
  );
}

function periodicalRack(f: Facade, spines: Material[]) {
  const { u, v, w, d, h } = room.rack;
  const bottom = 0.092;
  const cap = 0.058;
  const upright = 0.05;
  const bay = (d - 2 * upright) / 5;
  const level = (h - bottom - cap) / 6;
  const lacquer = 0xbb945f;

  f("block", lacquer, u, p.floor, v, w, bottom, d);
  f("block", lacquer, u, p.floor + h - cap, v, w, cap, d);
  f("block", 0x595d56, u - w / 2 + 0.02, p.floor + bottom, v, 0.04, h - bottom - cap, d);
  for (const side of [-1, 1])
    f(
      "block",
      lacquer,
      u,
      p.floor + bottom,
      v + (side * (d - upright)) / 2,
      w,
      h - bottom - cap,
      upright,
    );
  for (let j = 1; j < 5; j++)
    f("block", metal, u, p.floor + bottom, v + (j - 2.5) * bay, w - 0.012, h - bottom - cap, 0.034);
  for (let i = 1; i < 6; i++)
    f("block", metal, u, p.floor + bottom + level * i, v, w - 0.019, 0.024, d - 2 * upright);

  for (let col = 0; col < 5; col++) {
    for (let row = 0; row < 6; row++) {
      const base = p.floor + bottom + level * row + (row ? 0.024 : 0);
      const at = v + (col - 2) * bay;
      const gap = ((col * 3 + row) % 5) * 0.015;
      const width = bay - 0.049 - gap;
      const height = level - 0.053 - ((col + row * 3) % 4) * 0.013;
      f("block", 0xb2a794, u + 0.016, base, at, 0.29, height, width);
      f(
        "block",
        0xffffff,
        u + 0.164,
        base,
        at,
        width,
        height,
        0.014,
        spines[(row + col) % spines.length]!,
        Math.PI / 2,
      );
    }
  }

  const cabinet = room.cabinet;
  f("block", 0x625042, cabinet.u, p.floor, cabinet.v, cabinet.w, cabinet.h - 0.037, cabinet.d);
  f(
    "block",
    0x473c32,
    cabinet.u,
    p.floor + cabinet.h - 0.037,
    cabinet.v,
    cabinet.w,
    0.037,
    cabinet.d,
  );
}

function tables(f: Facade, low: boolean) {
  for (const { u, v, w, d } of room.tables) {
    const top = p.floor + southTableHeight;
    f("block", tableTop, u, top - 0.065, v, w, 0.065, d);
    for (const side of [-1, 1]) {
      f("block", timber, u, top - 0.147, v + side * (d / 2 - 0.073), w - 0.18, 0.091, 0.051);
      for (const end of [-1, 1])
        f(
          "block",
          timber,
          u + end * (w / 2 - 0.125),
          p.floor,
          v + side * (d / 2 - 0.087),
          0.069,
          southTableHeight - 0.065,
          0.069,
        );
    }
    if (v === room.center) {
      f("block", 0x87584a, u, top, v, 0.235, 0.018, 0.31, "plain", -0.15);
      f("block", 0xdcd2ba, u - 0.033, top + 0.018, v, 0.207, 0.015, 0.27, "plain", 0.12);
    }

    const chair = southChairSize;
    const seat = p.floor + 0.405;
    for (const { u: x, v: z, side } of southTableChairs({ u, v, w, d })) {
      const back = z + side * (chair.d / 2 - 0.021);
      f("block", timber, x, seat, z, chair.w, 0.041, chair.d);
      f("block", tableTop, x, p.floor + chair.h - 0.077, back, chair.w - 0.02, 0.077, 0.04);
      for (const post of [-1, 1]) {
        const at = x + post * (chair.w / 2 - 0.035);
        f("block", timber, at, p.floor, back, 0.041, chair.h - 0.05, 0.042);
        f(
          "block",
          timber,
          at,
          p.floor,
          z - side * (chair.d / 2 - 0.03),
          0.041,
          seat - p.floor,
          0.042,
        );
      }
      if (!low) f("block", timber, x, p.floor + 0.185, back, chair.w - 0.05, 0.027, 0.023);
    }
  }
}

function ceiling(f: Facade, low: boolean, grille: Material) {
  const { duct } = room;
  const length = room.length;
  const beamY = p.soffit - 0.21;
  f(
    "block",
    plaster,
    (room.west + room.east) / 2,
    p.soffit - 0.03,
    room.center,
    length,
    0.028,
    room.roomWidth,
  );
  f("block", plaster, (room.west + room.east) / 2, beamY, room.center, length, 0.19, 0.21);
  for (const offset of [2.02, 6.14, 9.5])
    f("block", plaster, room.east - offset, beamY, room.center, 0.21, 0.19, room.roomWidth - 0.12);

  const steps = 8;
  const span = (room.roomWidth - 0.29) / steps;
  for (const u of duct.mains) {
    for (let j = 0; j < steps; j++) {
      const v = room.center + (j + 0.5 - steps / 2) * span;
      f("block", ductBody, u, duct.y, v, duct.mainWidth, duct.height, span);
      if (j === 0) continue;
      const seam = v - span / 2;
      f("block", trim, u, duct.y - 0.006, seam, duct.mainWidth + 0.012, duct.height + 0.013, 0.021);
    }
    f("block", 0x777f6e, u, duct.y - 0.044, room.south - 0.17, 0.29, 0.32, 0.29);
    for (const offset of [-0.095, 0.095])
      f("block", 0xbfbbae, u + offset, duct.y + 0.207, room.south - 0.071, 0.031, 0.03, 0.15);
    f("block", 0xbfbbae, u, duct.y + 0.207, room.south - 0.012, 0.2, 0.03, 0.032);
    for (const offset of [-1.7, -0.53, 0.59, 1.67])
      f(
        "block",
        trim,
        u,
        duct.y + duct.height,
        room.center + offset,
        0.015,
        beamY - duct.y - duct.height,
        0.015,
      );
  }
  for (const { u, v, length: run } of southDuctBranches) {
    f("block", ductBody, u, duct.y, v, run, duct.height, duct.branchWidth);
    f("panel", 0xffffff, u, duct.y - 0.022, v, 0.213, 0.021, 0.213, grille);
    if (!low)
      f(
        "block",
        trim,
        u + run * 0.38,
        duct.y - 0.005,
        v,
        0.024,
        duct.height + 0.012,
        duct.branchWidth + 0.01,
      );
  }

  for (const row of [-1, 0, 1]) {
    const v = room.center + row * 1.92 + 0.12;
    for (const position of [1.18, 3.03, 5.29, 7.43, 9.53, 11.39]) {
      const u = room.east - position + row * 0.17;
      const y = duct.y + 0.012;
      f("block", 0xbebeb6, u, y, v, 1.08, 0.043, 0.085);
      f("block", 0xfffdeb, u, y - 0.019, v, 1.035, 0.026, 0.059, "lantern");
      for (const offset of [-0.39, 0.39])
        f("block", 0x91918b, u + offset, y + 0.037, v, 0.012, beamY - y - 0.037, 0.012);
    }
  }
}

export function furnishSouthReadingRoom(f: Facade, low: boolean) {
  const { terrazzo, grille, spines } = southReadingPrint(low);
  f(
    "panel",
    0xffffff,
    (room.west + room.east) / 2,
    p.floor + 0.001,
    room.center,
    room.length,
    0.006,
    room.roomWidth,
    terrazzo,
  );
  windowWalls(f, low);
  periodicalRack(f, spines);
  tables(f, low);
  ceiling(f, low, grille);
}
