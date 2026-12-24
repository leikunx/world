import { facade, type Builder, type Facade } from "./kit";
import { inscription } from "./materials";
import {
  canopy,
  diningBack,
  diningCeiling as top,
  diningFloor as floor,
  diningRooms,
  type DiningRoom,
} from "./dining-plan";

const trim = 0xeee4cc,
  brick = 0xbc6649,
  bronze = 0x5c493f;

// Open the middle lights between the tiled sill and the glazed transom.
// The same opening can be seen from either side of the wall.
function frontage(f: Facade, room: DiningRoom) {
  const { half, opening } = room;
  const n = half > 12 ? 3 : 2;
  const span = (half - opening) / n;
  for (const side of [-1, 1]) {
    const u = (side * (half + opening)) / 2;
    f("block", brick, u, 0, -0.2, half - opening, 1.13, 0.4, "brick");
    f("block", trim, u, 1.1, -0.2, half - opening, 0.13, 0.67);
    f("block", brick, u, 3.4, -0.2, half - opening, top - 3.4, 0.4, "brick");
    f("block", 0x97aeb6, u, 2.84, -0.21, half - opening, 0.59, 0.12, "glass");
    f("block", bronze, u, 2.8, -0.21, half - opening, 0.085, 0.18);
    for (let i = 0; i < n; i++) {
      const x = side * (opening + i * span + 0.19);
      f("block", trim, x, 0, -0.15, 0.38, top, 0.61);
      for (const j of [1, 2])
        f("block", bronze, x + (side * j * span) / 3, 1.23, -0.21, 0.084, 2.17, 0.17);
    }
    // Fully open leaves, with a metal kick plate and handles on the aisle side.
    const edge = side * opening;
    const height = 2.9 - floor;
    f("block", bronze, edge, floor, -opening / 2, 0.096, height, opening);
    f(
      "block",
      0xbbd5de,
      edge,
      floor + 0.36,
      -opening / 2,
      0.1,
      height - 0.46,
      opening - 0.18,
      "glass",
    );
    f("block", 0xb19d7d, edge, floor, -opening / 2, 0.107, 0.32, opening);
    f("block", 0xe6cd98, edge - side * 0.083, 1.03, -opening + 0.19, 0.09, 0.52, 0.061);
  }
  f("block", bronze, 0, 2.9, -0.18, 2 * opening, top - 2.9, 0.45);
  f("block", 0x88a6af, 0, 2.99, -0.18, 2 * opening - 0.22, 0.61, 0.49, "glass");
}

function entrance(f: Facade, room: DiningRoom) {
  const student = room.title === "学生食堂";
  const width = canopy(room);
  f("block", 0xd4c7b1, 0, 0.015, room.apron / 2, width, 0.105, room.apron, "paving");
  for (const sign of [-1, 1]) {
    const u = sign * (room.opening + 1.47);
    f("panel", 0xffffff, u, 0.121, 1.94, 1.0, 0.005, 1.5, "shadow");
    f("pillar", brick, u, 0.12, 1.94, 0.42, 3.05, 0.42, "brick");
    f("coping", trim, u, 0.12, 1.94, 0.54, 0.46, 0.54);
    f("coping", trim, u, 2.93, 1.94, 0.54, 0.22, 0.54);
    f("block", 0xffefca, sign * 1.32, 3.07, 1.23, 0.45, 0.074, 0.45, "lantern");
  }
  f("block", trim, 0, 3.12, 1.22, width, 0.35, 2.64);
  f("block", 0x754537, 0, 3.45, 1.22, width - 0.19, 0.32, 2.53);
  f("coping", trim, 0, 3.75, 1.22, width, 0.12, 2.64);
  // At the student entrance the return of the covered walk overlaps
  // this porch. Suspend the name in its first clear bay, below the
  // soffit and between the posts at x = 38.64 and x = 43.67.
  const u = student ? -1.155 : 0;
  const v = student ? 2.98 : 2.57;
  const y = student ? 2.76 : 3.04;
  const height = student ? 0.77 : 0.98;
  f("block", 0xc49454, u, y, v, 3.83, height, 0.16);
  if (student)
    for (const side of [-1, 1])
      f("block", bronze, u + 1.45 * side, y + 0.46, 2.68, 0.075, 0.14, 0.56);
  if (typeof document !== "undefined")
    f(
      "block",
      0xffffff,
      u,
      y + 0.055,
      v + 0.096,
      3.71,
      height - 0.11,
      0.04,
      inscription(room.title, student ? "#733529" : "#2d524c", "#ffe2a2", student ? 215 : 248),
    );
}

export function diningShell(b: Builder) {
  // Join the staff landing to the south path, keeping the existing tree line.
  const pathEnd = b.beginFeature("approach");
  b.path(0xe2d9c5, [16.7, 119], [5.12, 122.6], 2.85, 0.095, 0.12, "paving");
  pathEnd();
  b.box(0xe3dcce, 40, 0, 110, 34, floor, 44, 0, "stone");
  b.box(0xfff9e7, 40, top, 110, 34, 0.3, 44);
  for (const [x, z, w, d] of diningBack) b.box(brick, x, 0, z, w, top, d, 0, "brick");
  for (const room of diningRooms) {
    const [cx, cz, yaw] = room.frame;
    const f = facade(b, cx, cz, yaw);
    const { half, depth } = room;
    frontage(f, room);
    entrance(f, room);
    f("block", trim, 0, floor, -depth + 0.22, 2 * half, top - floor, 0.44);
    for (const sign of [-1, 1]) {
      const u = sign * (half - 0.19);
      f("block", brick, u, 0, -depth / 2, 0.38, top, depth, "brick");
      f("block", trim, u - sign * 0.205, floor, -depth / 2, 0.043, top - floor, depth - 0.78);
      for (const v of room.beams) {
        f("pillar", trim, sign * room.pier, floor, v, 0.46, top - floor, 0.46);
        f("block", 0xac9f8e, sign * room.pier, floor, v, 0.52, 0.21, 0.52);
      }
    }
    for (const v of room.beams) f("block", trim, 0, top - 0.32, v, 2 * half - 0.73, 0.32, 0.51);
  }
}
