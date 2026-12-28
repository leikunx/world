import { ceiling, opening } from "./shuren-plan";
import { shurenDeck } from "./shuren-shell";
import { doorHalf, sideDoors, wallRuns } from "./covered-plan";
import { girlsResidenceEntry, openLeaves, residenceEntryBrick } from "./hall-doors";
import { residenceCeiling, residenceStorey, type Residence } from "./dorm-plan";
import { facade, type Builder, type Facade, pi } from "./kit";
import { facadePlan, gallery as g, porchPlan as p } from "./gallery-plan";
import type { Wing } from "./site";
import { inscription } from "./materials";

const trim = 0xf0dfc4,
  frame = 0x534a44;
const brass = 0xd0aa72;

function room(
  f: Facade,
  t: number,
  y: number,
  span: number,
  glass: number,
  dorm: boolean,
  door: boolean,
  low: boolean,
  ground: boolean,
) {
  const v = -g.recess,
    direction = dorm ? -1 : 1;
  const top = dorm ? 2.69 : 2.87;
  const u = t + direction * (door ? 0.68 : 0);
  const width = span - (door ? 1.98 : 0.83);
  const sill = dorm ? 0.98 : 0.86;
  f("block", frame, u, y + sill - 0.05, v + 0.034, width + 0.1, top - sill + 0.13, 0.105);
  f("block", glass, u, y + sill, v + 0.102, width, top - sill, 0.062, "glass");
  f("block", trim, u, y + sill - 0.145, v + 0.137, width + 0.28, 0.139, 0.35);
  f("block", frame, u, y + top - 0.5, v + 0.157, width, 0.057, 0.05);
  if (!low || ground) f("block", frame, u, y + sill, v + 0.16, 0.062, top - sill, 0.054);
  if (!door) return;
  const at = t - direction * (span * 0.5 - 0.91);
  const leaf = dorm ? 0xa56c4d : 0x57746f;
  f("block", 0x4f4037, at, y, v + 0.041, 1.19, top + 0.065, 0.112);
  f("block", leaf, at, y + 0.034, v + 0.111, 1.026, 2.24, 0.068);
  f("block", 0x819da3, at, y + 2.36, v + 0.121, 1.023, top - 2.36, 0.051, "glass");
  f("block", 0x45565a, at - direction * 0.19, y + 1.22, v + 0.16, 0.36, 0.74, 0.046, "glass");
  if (!ground) return;
  f("block", 0xb0a08a, at, y, v + 0.142, 1.19, 0.044, 0.253);
  f("block", 0xbaa27f, at + direction * 0.39, y + 0.95, v + 0.198, 0.074, 0.18, 0.04);
  f("block", brass, at + direction * 0.318, y + 1.054, v + 0.25, 0.207, 0.039, 0.067);
  f("block", 0x746456, at, y + 0.13, v + 0.157, 1, 0.144, 0.032);
  if (!low) {
    f("block", 0xaec7c5, at - direction * 0.19, y + 1.266, v + 0.186, 0.27, 0.638, 0.024, "glass");
    f("block", 0xe9d6b9, at + direction * 0.704, y + 1.85, v + 0.063, 0.158, 0.26, 0.074);
    f("block", 0x78695a, at + direction * 0.704, y + 1.934, v + 0.106, 0.096, 0.058, 0.024);
  }
}

// The upper balconies, their piers and the walkable ground gallery use the
// same bay centres on the residential blocks.
export function gallerySide(
  b: Builder,
  wing: Wing,
  side: number,
  brickwork: number,
  random: () => number,
) {
  const { x, z, width: w, depth: d, dorm, pitch, bays, n, left, end, home } = facadePlan(wing);
  const f = facade(b, x, z + (side * d) / 2, side === 1 ? 0 : pi);
  const fh = dorm ? residenceStorey : 3.65;
  const glasses = [0x889ca3, 0xa8b7b7, 0x71838c, 0x889595, 0x9caeb5];
  const back = -g.recess;
  const h = fh * n + 0.33;
  const shallowRear = home?.narrow && side === 1;
  f("block", brickwork, 0, residenceCeiling, back - 0.14, w, h - residenceCeiling, 0.28, "brick");
  if (!shallowRear)
    f(
      "block",
      0xccbaa3,
      0,
      0.005,
      (g.edge - g.recess) / 2,
      w,
      g.floor - 0.005,
      g.recess + g.edge,
      "paving",
    );
  if (!shallowRear)
    f(
      "block",
      0x978878,
      0,
      0.01,
      (g.edge + g.step) / 2,
      w,
      g.tread - 0.01,
      g.step - g.edge,
      "stone",
    );

  for (let k = 1; k < n; k++) {
    const y = k * fh + g.floor;
    f("block", trim, 0, y - 0.217, (g.edge - g.recess) / 2, w, 0.217, g.recess + g.edge);
    f("block", dorm ? 0xe2d5be : 0xb77555, 0, y, 0, w, 0.77, 0.217, dorm ? "plain" : "brick");
    f("block", 0xf2dabc, 0, y + 0.76, 0, w, 0.091, 0.31);
    f("block", frame, 0, y + 0.983, 0, w, 0.06, 0.075);
  }
  for (let i = 0; i <= bays; i++) {
    const u = side * (left + i * pitch - x);
    f(
      "block",
      dorm ? brickwork : 0xd5c5af,
      u,
      g.floor,
      0,
      g.post,
      h - g.floor,
      0.53,
      dorm ? "brick" : "plain",
    );
    f("block", 0x9b8876, u, 0.008, 0.003, g.post + 0.08, 0.51, 0.608, "stone");
    f("block", trim, u, 0.506, 0.003, g.post + 0.074, 0.104, 0.593);
    f("block", 0xe6d5bf, u, fh + g.floor - g.crossbeam, -1.1, 0.33, g.crossbeam - 0.2, 2.73);
    if (i === bays) continue;
    const t = u + (side * pitch) / 2;
    const groundWidth = Math.min(end - (left + i * pitch), pitch);
    if (groundWidth > 2 && !shallowRear) {
      if (!b.low || i % 2 === 0)
        f("block", 0xffedd1, t, fh + g.floor - 0.28, -1.07, 0.53, 0.067, 0.229, "lantern");
      if (!b.low) f("block", 0x967f68, u, g.floor + 0.001, -1.04, 0.042, 0.004, 2.61);
    }
    for (let k = 0; k < n; k++) {
      const width = k === 0 ? groundWidth : pitch;
      if (width < 2) continue;
      const glass = glasses[Math.floor(random() * glasses.length)]!;
      const door = i % 2 === 1 || (i === 0 && bays < 7);
      if (k === 0 && home) {
        const skip = side < 0 ? home.narrow || i === home.entryBay : i === home.returnBay;
        if (skip) continue;
        if (shallowRear) {
          f("block", glass, t, 1.11, 0.047, width - 0.78, 1.61, 0.133, "glass");
          f("block", trim, t, 0.99, 0.121, width - 0.58, 0.132, 0.31);
          f("block", frame, t, 1.11, 0.127, 0.064, 1.61, 0.078);
          continue;
        }
        f("block", 0x776458, t, g.floor, back + 0.045, width, 0.195, 0.128);
      }
      room(f, u + (side * width) / 2, k * fh + g.floor, width, glass, dorm, door, b.low, k === 0);
      if (k > 0 && !b.low) f("block", frame, t, k * fh + g.floor + 0.84, 0, 0.043, 0.161, 0.058);
    }
  }
}

export function porchCore(b: Builder, wing: Wing, h: number, color: number, bottom: number) {
  const { x, z, width: w, depth: d, lobby: s, photoHall, porchX } = facadePlan(wing);
  const face = z + (s * d) / 2;
  const yaw = s === 1 ? 0 : pi;
  const offset = (porchX - x) * s;
  const f = facade(b, x, face, yaw);
  const entry = offset ? facade(b, porchX, face, yaw) : f;
  const v = -p.recess;
  if (photoHall) {
    shurenDeck(b);
    f("block", color, 0, ceiling + 0.205, -d / 2, w - 0.72, h - ceiling - 0.205, d - 0.94, "brick");
    for (const sign of [-1, 1]) {
      const span = w / 2 - 12;
      f(
        "block",
        color,
        sign * (12 + span / 2),
        p.soffit + 0.22,
        -d / 2,
        span - 0.07,
        ceiling - p.soffit,
        d - 0.94,
        "brick",
      );
      f("block", trim, sign * (12 + span / 2), p.soffit, -d / 2, span - 0.08, 0.235, d + 0.04);
    }
  } else
    f("block", color, 0, p.soffit + 0.21, -d / 2, w - 0.72, h - p.soffit - 0.21, d - 0.94, "brick");
  for (const [a, b] of wallRuns(-w / 2, w / 2, offset, photoHall ? opening : p.half))
    f("block", 0x988e80, (a + b) / 2, 0, -0.4, b - a, bottom, 1.01, "stone");
  for (const sign of [-1, 1]) {
    if (sign * s > 0)
      f("block", 0x988e80, sign * (w / 2 - 0.18), 0, -d / 2, 0.54, bottom, d, "stone");
    if (!photoHall)
      entry(
        "block",
        0x818d90,
        (sign * (p.half + p.clear)) / 2,
        p.floor,
        v,
        p.half - p.clear,
        p.soffit - p.floor,
        0.18,
        "glass",
      );
  }
  const door = s === 1 ? sideDoors.library : sideDoors.sizhen;
  for (const [a, end] of wallRuns(z - d / 2, z + d / 2, door.z)) {
    b.box(color, door.x + 0.24, 0, (a + end) / 2, 0.61, p.soffit, end - a, 0, "brick");
    b.box(0x988e80, door.x + 0.18, 0, (a + end) / 2, 0.54, bottom, end - a, 0, "stone");
  }
  const west = facade(b, door.x, door.z, -pi / 2);
  openLeaves(west, 0, p.floor, 0, doorHalf, p.soffit);
  west("block", 0xe3d8c3, 0, 0.13, 0.54, 3.34, 0.11, 1.08, "stone");
  west("block", 0xb7a17c, 0, 0.235, 1.02, 3.34, 0.009, 0.06);
  f("block", 0x988e80, 0, 0, -d + 0.21, w, bottom, 0.64, "stone");
  f("block", 0xe4d1b5, 0, 0.02, -d * 0.5, w, p.floor - 0.02, d, "paving");
  if (photoHall) return;
  f("block", trim, 0, p.soffit, -d / 2, w - 0.2, 0.24, d + 0.04);
  entry("block", 0xffeccf, 0, p.soffit - 0.05, -1.2, 0.78, 0.055, 0.35, "lantern");
  openLeaves(entry, 0, p.floor, v, p.clear, p.soffit);

  for (const sign of [-1, 1]) {
    const half = (p.half + p.clear) / 2;
    entry("block", frame, sign * half, p.floor, -0.012, p.half - p.clear, 3.12, 0.16);
    entry(
      "block",
      0x86a0a5,
      sign * half,
      p.floor + 0.16,
      0.088,
      p.half - p.clear - 0.18,
      2.14,
      0.078,
      "glass",
    );
    entry(
      "block",
      0x9eaeb0,
      sign * half,
      p.floor + 2.41,
      0.089,
      p.half - p.clear - 0.18,
      0.57,
      0.071,
      "glass",
    );
    entry("block", frame, sign * (p.clear + 0.05), p.floor, -0.64, 0.118, 2.3, 1.35);
    entry(
      "block",
      0x73909a,
      sign * (p.clear + 0.05),
      p.floor + 0.127,
      -0.64,
      0.125,
      2.067,
      1.16,
      "glass",
    );
    entry("block", brass, sign * (p.clear - 0.041), p.floor + 0.85, -1.118, 0.047, 0.69, 0.049);
    entry("block", 0xdda35d, sign * (p.clear - 0.043), p.floor + 0.74, -0.64, 0.038, 0.046, 1.19);
    entry(
      "block",
      0x806a57,
      sign * (p.half - 0.075),
      p.floor,
      v / 2,
      0.15,
      p.soffit - p.floor,
      p.recess,
      "stone",
    );
    entry("block", 0x73858c, sign * 2.04, p.floor + 0.21, v + 0.11, 0.95, 2.37, 0.159, "glass");
  }
  entry("block", frame, 0, p.floor + 2.3, 0, p.clear * 2, 0.82, 0.15);
  entry("block", 0x89a1a5, 0, p.floor + 2.39, 0.099, p.clear * 2 - 0.1, 0.59, 0.072, "glass");
  entry("block", brass, 0, p.floor + 0.001, -0.04, p.clear * 2, 0.012, 0.081);
}

export function dormShell(b: Builder, h: Residence, brick: number) {
  const y = g.floor;
  const center = (h.left + h.right) / 2;
  const middle = (h.court + h.rear) / 2;
  const entry = h.west ? facade(b, h.left, h.door, -pi / 2) : facade(b, h.door, h.court, pi);
  b.box(0xe1d5c2, center, 0.02, middle, h.width, y - 0.02, h.rear - h.court, 0, "gallery");
  b.box(0xfff9e9, center, residenceCeiling, middle, h.width, 0.23, h.rear - h.court);
  const girlsEntry = h.westEntry;
  const jamb = h.left + (girlsEntry?.depth ?? 0);
  const baseBrick = b.lib.materials.brick;
  const entryBrick =
    girlsEntry && baseBrick?.map
      ? residenceEntryBrick(baseBrick, jamb, h.door, h.opening)
      : "brick";
  for (const { x, z, w, d } of h.walls) {
    const westJamb =
      Math.abs(x - w / 2 - jamb) < 1e-6 &&
      Math.abs(Math.abs(z - h.door) - d / 2 - h.opening) < 1e-6;
    b.box(brick, x, 0, z, w, residenceCeiling, d, 0, westJamb ? entryBrick : "brick");
  }
  if (girlsEntry) girlsResidenceEntry(entry, y, h.opening, residenceCeiling, girlsEntry);
  else openLeaves(entry, 0, y, 0, h.opening, residenceCeiling, h.narrow);
  // Wayfinding on public transoms only. Building names and directions
  // are model labels. Private doors stay closed and unnumbered.
  const sign =
    !girlsEntry && typeof document !== "undefined"
      ? inscription(h.name, "#284846", "#ffedc6", 196, "PingFang SC, sans-serif")
      : undefined;
  function mark(f: Facade) {
    if (!sign) return;
    const width = h.name.length > 4 ? 2.37 : 1.72;
    f("block", brass, 0, y + 2.356, 0.112, width + 0.06, 0.462, 0.051);
    f("block", 0xffffff, 0, y + 2.382, 0.151, width, 0.41, 0.04, sign);
  }
  mark(entry);
  if (h.through !== undefined) {
    const end = facade(b, h.through, h.returnZ, 0);
    openLeaves(end, 0, y, 0, h.opening, residenceCeiling, true);
    mark(end);
    end("block", 0xffefd5, 0, residenceCeiling - 0.09, -3.2, 0.9, 0.1, 0.29, "lantern");
  }
  if (!h.narrow) return;
  for (let i = 0; i < h.bays; i++) {
    if (i === h.entryBay) continue;
    const u = h.left + (i + 0.5) * h.pitch;
    const w = h.pitch - 0.76;
    b.box(0x758287, u, 1.18, h.court + 0.092, w, 1.49, 0.246, 0, "glass");
    b.box(frame, u, 1.16, h.court + 0.091, 0.072, 1.56, 0.289);
    b.box(frame, u, 2.35, h.court + 0.076, w, 0.056, 0.319);
    b.box(0xd1c1aa, u, 1.09, h.court + 0.092, w + 0.31, 0.127, 0.385);
  }
}
