import { GradedPaving } from "./graded-paving";
import { Campus, post } from "./campus";
import { leaf } from "./plants";
import { fieldLevel } from "./heightmap";
import { bays, daisLevel, hall, podium, stand, seatPoint } from "./shangxian";
import { stoneCourses } from "./jiannan-seating";

import { assembleHall } from "./hall-walk";
import { auditorium, fieldStairs, hallLift } from "./hall-shell";
import { walks } from "./walk-surfaces";
import { entranceArea } from "./campus-approaches";

const limestone = "#d7c6aa";
const trim = "#eee3cf";
const granite = "#aca292";
const shadow = "#615248";

// The facing in 上弦场/02 projects between the two lower flights. The top
// joins the centre stairs, with curbs on the three exposed edges.
function dais(c: Campus) {
  const { landing, run, top } = stand;
  const w = podium.halfWidth * 2;
  const { distance: depth, height: h } = daisLevel;
  const front = landing + run;
  const mid = front - depth / 2;
  c.box(0, (h - 0.14) / 2, mid, w, h - 0.14, depth, limestone);
  c.box(0, h - 0.07, mid, w + 0.12, 0.14, depth + 0.06, trim);
  c.box(0, h + 0.09, front, w + 0.14, 0.18, 0.2, granite);
  c.solid(0, front + 0.075, w + 0.2, 0.37, h + 0.18);
  for (const side of [-1, 1]) {
    const x = side * podium.halfWidth;
    c.box(x, h + 0.09, mid, 0.16, 0.18, depth, granite);
    c.solid(x, mid, 0.16, depth, h + 0.18);
    for (const dx of [0.215, 0.915]) {
      const u = x - side * dx;
      c.box(u, 0.96, front + 0.09, 0.22, 1.84, 0.22, trim);
      c.box(u, 1.78, front + 0.1, 0.32, 0.14, 0.33, granite);
      c.box(u, 0.14, front + 0.1, 0.35, 0.28, 0.34, granite);
    }
    // Pale stone strings and short newels set off the wide centre flight.
    c.box(
      side * 5,
      top / 2 + 0.14,
      landing + run / 2,
      0.21,
      0.36,
      Math.hypot(top, run),
      trim,
      0,
      0,
      Math.atan2(top, run),
    );
    for (let i = 0; i <= 3; i++) {
      const y = (top * i) / 3;
      c.box(side * 5, y + 0.26, front - (run * i) / 3, 0.35, 0.52, 0.35, limestone);
    }
  }
  c.box(0, 0.11, front + 0.07, w, 0.22, 0.2, granite);
  c.box(0, 1.84, front + 0.09, w + 0.14, 0.11, 0.21, trim);
  // The field photo shows the gold tablet and two dark vertical
  // panels. Their hand, order and spacing come from the traced outlines.
  // Blank anchors prevent a system font flashing during the model fetch.
  c.box(0, 2.202, front + 0.06, 1.615, 0.59, 0.14, granite);
  c.box(0, 2.205, front + 0.14, 1.43, 0.508, 0.05, "#5c5b54");
  c.sign("", 0, 2.205, front + 0.17, 1.39, 0.49, "transparent", "#dec181", 0, "Field");
  for (const side of [-1, 1]) {
    const x = side * (podium.halfWidth - 0.565);
    c.box(x, 1.005, front + 0.064, 0.531, 1.56, 0.074, shadow);
    c.sign(
      "",
      x,
      1.005,
      front + 0.107,
      0.419,
      1.49,
      "transparent",
      "#dec181",
      0,
      side < 0 ? "FieldWest" : "FieldEast",
    );
  }
}

// The upper walk meets the earth behind the rail at the same datum.
function bleachers(c: Campus) {
  const { landing, top } = stand;
  dais(c);
  stoneCourses(c);
  for (const { a, b, kind } of bays) {
    if (kind !== "seats") continue;
    const rail = landing - 0.34;
    const n = Math.ceil((b - a) / 3.4);
    for (let i = 0; i <= n; i++) {
      const { x, z } = seatPoint(a + ((b - a) * i) / n, rail);
      c.box(x, top + 0.46, z, 0.24, 0.92, 0.24, trim);
      if (i === n) break;
      const next = seatPoint(a + ((b - a) * (i + 1)) / n, rail);
      const du = next.x - x,
        dv = next.z - z;
      for (const y of [0.29, 0.84])
        c.box(
          x + du / 2,
          top + y,
          z + dv / 2,
          Math.hypot(du, dv),
          0.108,
          0.14,
          limestone,
          -Math.atan2(dv, du),
        );
    }
    // Short fan palms below the white balustrade. Avoid consuming the global
    // random stream that controls planting and collisions along saved routes.
    const count = Math.floor((b - a) / 2.93);
    for (let j = 0; j < count; j++) {
      const station = a + ((b - a) * (j + 0.5)) / count;
      // Keep the full width of the door landing and the crossing walk free.
      const side = Math.abs(station);
      if (side < 7.58) continue;
      // Along the two front wings palms line the field edge of the
      // balustrade, leaving the crosswalk at depth 5.12 and both side
      // approaches open. Leave the stair ends alone.
      const { x, z } = seatPoint(station, side < 31 ? 5.85 : 4.1);
      const h = 3.62 + 0.62 * Math.sin(x);
      c.add(post, x, top + h / 2, z, 0.165, h, 0.165, "#785c44");
      for (let k = 0; k < 12; k++) {
        const yaw = j * 0.4 + 2.4 * k;
        c.add(
          leaf,
          x,
          top + h,
          z,
          0.87,
          1.23,
          0.7 + 0.06 * Math.sin(k),
          k % 2 ? "#648344" : "#415f38",
          yaw,
          0,
          (k % 4) * 0.24 - 0.15,
        );
      }
    }
  }
}

// The west doors meet the surveyed road. A narrower landing connects
// the east steps beneath the continuous tree canopy in the aerial image.
// The paving width and tree centres are estimates, not surveyed door pins.
function sideApron(c: Campus) {
  const { base } = c;
  c.base = undefined;
  const stone = new GradedPaving(c);
  stone.box(24, 0.007, -35.49, 7.08, 0.038, 38.7, "#b3ac9e", true);
  stone.box(27.06, 0.007, -30.2, 2.59, 0.038, 63.2, "#b3ac9e", true);
  stone.box(26.56, 0.006, -0.79, 3.55, 0.038, 3.71, "#b3ac9e", true);
  for (const d of auditorium.side) {
    for (const s of [-1, 1]) stone.box(24.52, 0.032, -d + 1.82 * s, 5.94, 0.014, 0.12, "#837c72");
  }
  stone.finish();
  const start = c.game.obstacles.length;
  for (const [u, d, scale] of [
    [31.2, 5.8, 1.53],
    [32.6, 17.75, 1.42],
    [31.97, 27.6, 1.28],
    [33.89, 38.22, 1.43],
    [32.34, 50.63, 1.65],
    [30.2, 59.4, 1.4],
  ] as const) {
    const height = 4.41 * scale;
    c.add(post, u, height / 2, -d, 0.238 * scale, height, 0.238 * scale, "#5b493c");
    c.solid(u, -d, 0.388 * scale, 0.388 * scale, height);
    c.crown(u, -d, scale, height);
  }
  c.markMovedObstacles(start);
  c.base = base;
}

function floorPlan(c: Campus) {
  const surface = walks(c),
    datum = c.base!;
  const [start, end, drop] = auditorium.rake as [number, number, number];
  surface.room(c, -19.8, 19.8, -start, 0, 0, "建南大会堂 · 南门厅");
  surface.room(c, -20, 20, -end, -start, -drop / 2, "建南大会堂 · 一楼观众席", {
    gradient: drop / (end - start),
  });
  surface.room(c, -14, 14, -61, -53, -0.25, "建南大会堂 · 舞台");
  surface.room(c, -20, 20, -51, 0, auditorium.balcony, "建南大会堂 · 二楼");
  const [front, pitch, rise, count] = auditorium.terraces as [number, number, number, number];
  for (let i = 1; i < count; i++) {
    const z = i * pitch - front;
    surface.room(
      c,
      -16.8,
      16.8,
      z - pitch / 2,
      z + pitch / 2,
      auditorium.balcony + i * rise,
      "建南大会堂 · 二楼后座",
    );
  }
  // Each continuous bank blocks its own storey. Keep the middle, side
  // and transverse aisles open without indexing thousands of individual legs.
  for (const bank of auditorium.banks) {
    const [x, d, y, n, spacing] = bank as [number, number, number, number, number, number];
    surface.wall(c, x, -d, n * spacing - 0.04, 0.49, datum + y - 0.035, datum + y + 0.93);
  }
}

export function southHall(c: Campus) {
  const { base, lot, rooftop, ox, oz, axis } = c;
  const recording = !!c.scene.userData.recordLot;
  if (!recording) c.lot = "";
  c.place(hall.x, hall.z, hall.yaw);
  c.base = recording ? (base ?? fieldLevel) : fieldLevel;
  c.rooftop = false;
  bleachers(c);
  fieldStairs(c);
  c.base += hallLift;
  assembleHall(c, auditorium, c.base);
  if (!recording) {
    entranceArea(c, "建南大会堂", "Jiannan Auditorium", 0, -29.6, 51.8, 66.4);
    floorPlan(c);
    sideApron(c);
  }
  c.sign("", 0, 14.012, 2.077, 3.52, 0.812, "transparent", "#ece0bd", 0, "Hall");
  c.base = base;
  c.rooftop = rooftop;
  c.lot = lot;
  c.place(ox, oz, axis);
}
