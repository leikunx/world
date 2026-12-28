import type { Builder } from "./kit";
import type { Room } from "./desk-plan";
import { chengdeCasementGlass } from "./school-chengde-glass";
import { galleryGlass, type CourtSide } from "./school-gallery-shade";
import {
  clearHeight as ceiling,
  doorCrossbar,
  doorWidth,
  doorHeight,
  schoolDoors,
  wall,
} from "./school-plan";

const casing = 0x877664,
  aluminium = 0xc1b8a4,
  chalk = 0xfffcf1,
  sill = 0xe8e2d6,
  red = 0xb36951;
export const sillHeight = 0.93,
  head = 2.98,
  transom = 2.37;
export function casement(
  b: Builder,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  count: number,
  variant: number,
  court: CourtSide = 0,
) {
  const color = [0xb1c5c2, 0xcadbdb, 0xc0d1cf, 0x9db7bc][variant % 4]!;
  const frame = court ? 0x72645a : casing;
  const mullion = court ? 0x8e887c : aluminium;
  // The shaded face is local +Z. Rotate it on north-facing gallery panes.
  const glass = court ? galleryGlass(b, court) : chengdeCasementGlass(b, x, z);
  b.box(color, x, y, z, w, h, 0.018, court < 0 ? Math.PI : 0, glass);
  const divider = y + h - (h > 1.6 ? 0.56 : 0.39);
  for (let j = 0; j <= count; j++) {
    const edge = j === 0 || j === count;
    const at = x + (j / count - 0.5) * w;
    b.box(edge ? frame : mullion, at, y, z, edge ? 0.069 : 0.048, h, edge ? 0.106 : 0.083);
  }
  b.box(frame, x, divider, z, w, 0.052, 0.084);
  b.box(mullion, x, y, z, w, 0.053, 0.097);
  b.box(frame, x, y + h - 0.05, z, w, 0.05, 0.089);
}
function wallPiece(
  b: Builder,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  side: number,
) {
  if (w < 0.001 || h < 0.001) return;
  b.box(red, x, y, z, w, h, wall, 0, "brick");
  // Plaster the inner surface alone, without filling in the reveal.
  b.box(chalk, x, y, z - side * (wall / 2 + 0.005), w, h, 0.011);
}
export function classroomWalls(b: Builder, room: Room, court: CourtSide = 0) {
  const { left, right, front, back, y, variant } = room;
  const width = right - left,
    mid = (right + left) / 2;
  const [l, r] = schoolDoors(room);
  const doorZ = front - wall / 2;
  const end = doorWidth / 2;
  const windowStart = l + end + 0.32;
  const windowEnd = r - end - 0.32;
  const regularFrame = variant % 4 === 1 ? 0x597270 : 0x844b31;
  for (const side of [-1, 1]) {
    const frame = room.fitOut === "E206" && side < 0 ? 0x4c6d69 : regularFrame;
    const x = side < 0 ? l : r;
    const edge = side < 0 ? left : right;
    const w = Math.abs(x - edge) - end;
    wallPiece(b, edge - (side * w) / 2, y, doorZ, w, ceiling, -1);
    wallPiece(b, x - side * (end + 0.16), y, doorZ, 0.32, ceiling, -1);
    wallPiece(b, x, y + head, doorZ, doorWidth, ceiling - head, -1);
    for (const e of [-1, 1]) b.box(frame, x + e * (end + 0.034), y, doorZ, 0.077, head, 0.278);
    b.box(frame, x, y + doorHeight, doorZ, doorWidth, doorCrossbar.height, doorCrossbar.depth);
    b.box(
      0xb6ccca,
      x,
      y + doorHeight + doorCrossbar.height,
      doorZ,
      doorWidth,
      head - doorHeight - doorCrossbar.height,
      0.028,
      court === -1 ? Math.PI : 0,
      court === -1 ? galleryGlass(b, court) : "clear",
    );
    b.box(frame, x, y + head - 0.069, doorZ, doorWidth, 0.079, 0.24);
    // Leaves are held against the inside reveals, leaving both aisles clear.
    const leaf = x + side * (end + 0.033);
    b.box(frame, leaf, y + 0.019, front + 0.55, 0.061, 1.073, 1.098);
    b.box(frame, leaf, y + 1.976, front + 0.55, 0.061, 0.26, 1.098);
    for (const e of [-1, 1])
      b.box(frame, leaf, y + 1.08, front + 0.55 + e * 0.475, 0.061, 0.9, 0.15);
    b.box(0xb6cecc, leaf, y + 1.087, front + 0.55, 0.019, 0.899, 0.806, 0, "clear");
  }
  for (const sign of [-1, 1] as const) {
    const z = sign === -1 ? doorZ : back + wall / 2;
    const a = sign < 0 ? windowStart : left + 0.39,
      c = sign < 0 ? windowEnd : right - 0.39;
    const w = c - a;
    const shade = court === sign ? sign : 0;
    wallPiece(b, mid, y + head, z, w, ceiling - head, sign);
    wallPiece(b, mid, y, z, w, sillHeight - 0.054, sign);
    b.box(
      shade ? 0x9f998d : sill,
      mid,
      y + sillHeight - 0.08,
      z,
      w + 0.072,
      0.097,
      0.35,
      0,
      "stone",
    );
    b.box(0x9a9082, mid, y, z - sign * 0.126, w, 0.134, 0.052);
    if (sign === 1) {
      for (const e of [-1, 1])
        wallPiece(b, mid + e * (width / 2 - 0.195), y, z, 0.39, ceiling, sign);
      const divider = 0.55,
        opening = (w - divider) / 2;
      wallPiece(b, mid, y + sillHeight, z, divider, head - sillHeight, sign);
      for (const e of [-1, 1]) {
        const axis = mid + (e * (divider + opening)) / 2;
        casement(
          b,
          axis,
          y + sillHeight,
          z,
          opening,
          head - sillHeight,
          4,
          variant + (e > 0 ? 1 : 0),
          shade,
        );
      }
    } else casement(b, mid, y + sillHeight, z, w, head - sillHeight, 5, variant + 1, shade);
  }
}

const flax = [0xe3c796, 0xa78461, 0xead6ae, 0xb29572, 0xc5ac86];
function drape(
  b: Builder,
  x: number,
  y: number,
  z: number,
  side: number,
  length: number,
  variant: number,
) {
  const parts = b.low ? 5 : 8;
  for (let i = 0; i < parts; i++) {
    const t = i / (parts - 1);
    const a = x + side * length * t,
      knot = x + side * (0.06 + 0.163 * t);
    const depth = z - (i % 2 === 1 ? 0.058 : 0.004);
    const color = flax[(i + variant) % flax.length]!;
    b.beam(
      "block",
      color,
      [a, y + 3.12, depth],
      [knot, y + 1.56, depth + 0.015],
      length / parts + 0.036,
      0.064,
    );
    b.beam(
      "block",
      color,
      [knot, y + 1.55, depth],
      [x + side * (0.034 + 0.28 * t), y + 0.84 + 0.03 * (i % 2), depth - 0.05],
      0.085,
      0.063,
    );
  }
  b.box(0x967158, x + side * 0.153, y + 1.51, z - 0.026, 0.326, 0.09, 0.165);
}
function e206Curtains(b: Builder, room: Room, detail: boolean) {
  const { left, right, front, back, y } = room;
  const [first, second] = schoolDoors(room);
  const start = first + doorWidth / 2 + 0.32;
  const end = second - doorWidth / 2 - 0.32;
  const middle = (left + right) / 2;
  const from = left + 0.39;
  const to = right - 0.39;
  b.box(0x756a5b, middle, y + 3.126, front + 0.12, end - start, 0.036, 0.043);
  b.box(0x756a5b, middle, y + 3.126, back - 0.12, to - from, 0.036, 0.043);

  // Keep the observed straight folds south of the room and the drawn
  // stacks at the corridor windows. They use the existing window spans.
  function curtain(a: number, c: number, z: number) {
    const colors = [0x805f43, 0x907052, 0x72563f];
    const count = Math.ceil((c - a) / (detail && !b.low ? 0.095 : 0.18));
    const width = (c - a) / count;
    for (let i = 0; i < count; i++) {
      const x = a + (i + 0.5) * width;
      b.box(
        colors[i % colors.length]!,
        x,
        y + 0.72,
        z + (i % 2) * 0.021,
        width + 0.004,
        2.4,
        0.041,
      );
    }
  }
  curtain(start + 0.07, start + 0.52, front + 0.123);
  curtain(end - 0.52, end - 0.07, front + 0.123);
  curtain(from + 0.06, middle - 0.52, back - 0.123);
  curtain(middle + 0.52, to - 0.06, back - 0.123);
}
// E206 keeps the curtains in the adjacent-room tier. Small handles and
// window fittings only need to be resolved in the near tier.
export function insideWindows(b: Builder, room: Room, detail = true) {
  const e206 = room.fitOut === "E206";
  if (e206) e206Curtains(b, room, detail);
  if (!detail) return;
  const { left, right, front, back, y, variant } = room;
  const width = right - left,
    mid = (left + right) / 2;
  if (!e206) {
    b.box(0xb9ae9e, mid, y + 3.108, back - 0.133, width - 0.34, 0.051, 0.051);
    b.box(0xfffcf1, mid, y + 3.134, back - 0.182, width - 0.21, 0.125, 0.22);
  }
  for (const e of [-1, 1]) {
    if (!e206) {
      const x = mid + e * (width / 2 - 0.29);
      drape(b, x, y, back - 0.13, -e, 0.54 + 0.106 * (variant % 5), variant);
      drape(b, mid + 0.177 * e, y, back - 0.136, e, 0.37 + 0.12 * ((variant + 1) % 3), variant);
    }
    const hinge =
      (e < 0 ? schoolDoors(room)[0] : schoolDoors(room)[1]) + e * (doorWidth / 2 + 0.033);
    const insert = e206 && e < 0 ? 0x42635f : 0x864924;
    for (const j of [-1, 1]) {
      b.box(insert, hinge + 0.033 * j, y + 0.194, front + 0.55, 0.016, 0.711, 0.82, 0, "lacquer");
      b.box(0xb8a67a, hinge + 0.045 * j, y + 0.793, front + 1, 0.035, 0.218, 0.052);
      b.box(0xd1b989, hinge + 0.077 * j, y + 0.925, front + 0.95, 0.077, 0.038, 0.158);
    }
    for (const zz of [front - 0.08, back + 0.105]) {
      const xx = mid + e * (zz > back ? width * 0.25 : width * 0.161);
      b.box(0x625646, xx, y + sillHeight + 0.063, zz, 0.056, 1.356, 0.025);
      b.box(0x665449, xx, y + 1.47, zz, 0.061, 0.142, 0.111);
    }
    b.box(
      0xeae5d9,
      mid + e * (width / 2 - 0.016),
      y + 0.138,
      (front + back) / 2,
      0.028,
      0.87,
      back - front,
      0,
      "stone",
    );
    b.box(
      0xa59d8f,
      mid + e * (width / 2 - 0.021),
      y,
      (front + back) / 2,
      0.047,
      0.139,
      back - front,
    );
  }
}
