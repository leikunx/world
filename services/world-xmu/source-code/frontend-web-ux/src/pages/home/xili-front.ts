import { Shape, ShapeGeometry, BoxGeometry, TorusGeometry, type BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { distantShapes } from "./detail-shapes";
import {
  cornerStair,
  xiliPorch,
  xiliReturn,
  northSteps,
  xiliPoint,
  xiliSteps,
  xiliYaw,
  type XiliFront,
} from "./xili-plan";
import type { Elevation, WallPen } from "./wall-geometry";

const iron = "#293337",
  cap = "#c6bfb0",
  mortar = "#7f7568",
  tile = "#ab5442";

// Two opposed quarter circles and their tangent bars in each half bay.
// Work in metres, then normalise only the width for the last few bays.
function fanRail() {
  const rails = [0.06, 0.954].map((y) => new BoxGeometry(2, 0.038, 0.046).translate(0, y, 0));
  const parts: BufferGeometry[] = [...rails];
  for (const sign of [-1, 1]) {
    parts.push(new BoxGeometry(0.036, 1, 0.046).translate(sign * 0.981, 0.5, 0));
    for (let i = 0; i < 4; i++) {
      const r = 0.135 + i * 0.135;
      const arc = new TorusGeometry(r, 0.0135, 5, 9, Math.PI / 2);
      if (sign === -1) arc.rotateZ(Math.PI);
      // From the lower left corner into the upright right half, then
      // invert the motif about the centre of the panel.
      arc.translate(-sign * 0.28, sign > 0 ? 0.35 : 0.66, 0);
      parts.push(arc);
      parts.push(
        new BoxGeometry(0.024, 0.292, 0.026).translate(
          sign * (r - 0.28),
          sign > 0 ? 0.205 : 0.806,
          0,
        ),
      );
      parts.push(
        new BoxGeometry(0.71, 0.024, 0.026).translate(
          -sign * 0.635,
          sign > 0 ? 0.35 + r : 0.66 - r,
          0,
        ),
      );
    }
  }
  const rail = mergeGeometries(parts).scale(0.5, 1, 1);
  distantShapes.set(rail, mergeGeometries(rails).scale(0.5, 1, 1));
  return rail;
}
const fans = fanRail();

export function stepTop(stairs: ReturnType<typeof cornerStair>, ground: Elevation) {
  return ground(stairs.x, stairs.z) + stairs.count * stairs.rise;
}

export function xiliWall(
  c: WallPen,
  ground: Elevation,
  width: number,
  finish: XiliFront["finish"],
  stone: BufferGeometry,
) {
  const sample = (u: number, v = 0) => {
    const p = c.project(u, v);
    return ground(p.x, p.z);
  };
  const radius = width / 2;
  if (finish === "gallery" || finish === "brickDoor") {
    // This edge is the face of the long wing. Do not build another
    // grille inside the arcade or across the door behind the red flight.
    return;
  }
  if (finish === "drive") {
    c.base = Math.max(sample(-radius), sample(radius));
    // Separate the open concrete canopy from the white folding barrier.
    for (const i of [-1, 1]) {
      const u = i * (radius - 0.21);
      for (const v of [-0.15, -3.21]) {
        c.support(u, 1.97, v, 0.45, 3.95, 0.49, "#918f86");
        c.box(u, 3.63, v, 0.47, 1.18, 0.51, "#deddd1");
        c.solid(u, v, 0.46, 0.51, 4.21, true);
      }
      c.box(u, 4.11, -1.68, 0.505, 0.36, 3.6, "#eee8d8");
      c.support(u - i * 0.365, 0.56, 0, 0.36, 1.13, 0.39, iron);
    }
    for (const v of [-0.15, -1.69, -3.21]) c.box(0, 4.1, v, width, 0.38, 0.487, "#e9e5d8");
    const clear = width - 1.27;
    for (const h of [0.28, 1.03]) c.box(0, h, 0, clear, 0.074, 0.076, cap);
    for (let i = 0; i < 24; i++) {
      const u = clear * ((i + 0.5) / 24 - 0.5);
      c.box(u, 0.655, 0, 0.047, 0.835, 0.087, "#e5e0d7");
      c.box(u, 0.924, 0, 0.052, 0.202, 0.094, "#b34031");
    }
    c.solid(0, 0, width - 0.38, 0.31, 1.14, true);
    return;
  }
  const foot = stepTop(xiliSteps, ground);
  if (finish === "lip") {
    c.base = foot;
    c.support(0, -0.132, 0, width, 0.226, 0.24, mortar);
    c.box(0, 0, 0, width, 0.082, 0.271, cap);
    c.solid(0, 0, width, 0.241, 1.03, true, foot + 0.041);
    return;
  }
  if (finish === "landing") {
    const height = foot - c.base!;
    c.support(0, height - 0.1, 0, width, 0.2, 0.37, mortar);
    c.box(0, height + 0.484, 0, width, 1.07, 0.28, "#b5a896");
    c.box(0, height + 1.053, 0, width + 0.04, 0.096, 0.34, cap);
    c.solid(0, 0, width, 0.34, 2.2, true, foot + 1.108);
    return;
  }
  if (finish === "brickRail" || finish === "cheek") {
    const red = finish === "brickRail";
    const steps = red ? northSteps : xiliSteps;
    // These two runs wind in opposite directions round each landing.
    const first =
      Math.hypot(c.ox - steps.edges[0]![0], c.oz - steps.edges[0]![1]) <
      Math.hypot(c.ox - steps.edges[3]![0], c.oz - steps.edges[3]![1]);
    const dir = first ? 1 : -1;
    const top = stepTop(steps, ground);
    const pitch = red ? steps.rise : 0;
    c.base = top;
    for (let i = 0; i <= steps.count; i++) {
      const span = i === steps.count ? width - steps.run * steps.count : steps.run;
      const u = dir * (i * steps.run - radius + span / 2);
      const h = -Math.max(0, steps.count - i - 1) * pitch;
      c.support(u, h - 0.04, 0, span + 0.006, 0.137, 0.21, mortar);
      c.box(u, h + 0.026, 0, span + 0.012, 0.084, 0.244, cap);
      if (i % 2 === 0 || i === steps.count) c.box(u, h + 0.508, 0, 0.053, 0.98, 0.053, iron);
    }
    const flight = steps.run * steps.count,
      climb = (steps.count - 1) * pitch;
    for (const y of [0.224, 0.964]) {
      c.box(
        dir * (flight / 2 - radius),
        y - climb / 2,
        0,
        Math.hypot(flight, climb) + 0.028,
        0.052,
        0.053,
        iron,
        0,
        dir * Math.atan2(climb, flight),
      );
      c.box((dir * flight) / 2, y, 0, width - flight + 0.019, 0.052, 0.053, iron);
    }
    c.solid(0, 0, width + 0.02, 0.22, steps.count * steps.rise + 1, true, top + 1);
    return;
  }

  const low = finish === "fanLow";
  const count = Math.ceil(width / 2.29);
  for (let i = 0; i < count; i++) {
    const span = width / count,
      u = (i + 0.5) * span - radius;
    const a = sample(u - span / 2),
      b = sample(u + span / 2);
    const top = low ? Math.max(a, b) + 0.18 : foot;
    c.base = top;
    const h = top - Math.min(a, b) + 0.19;
    c.support(u, -h / 2 - 0.03, 0, span + 0.014, h, 0.36, mortar);
    if (!low) c.add(stone, u, -h, 0, span, h, 0.621, "#b19979");
    c.box(u, -0.038, 0, span + 0.014, 0.089, 0.435, cap);
    c.add(fans, u, 0.017, 0, span, 1, 1, iron);
    c.box(u - span / 2, 0.514, 0, 0.067, 1.044, 0.079, iron);
    if (i === count - 1) c.box(radius, 0.514, 0, 0.067, 1.044, 0.079, iron);
    c.solid(u, 0, span + 0.018, 0.415, h + 1, true, top + 1.044);
  }
}

// Visual treads use the same front and width as the walk surfaces.
// Place the cheeks outside the clear strip and keep every nosing visible.
export function xiliFlights(c: WallPen, ground: Elevation) {
  for (const steps of [xiliSteps, northSteps, cornerStair(ground)]) {
    const { x, z, yaw, count, run, rise, width, depth, red } = steps;
    c.place(x, z, yaw);
    c.base = stepTop(steps, ground);
    for (let i = 0; i <= count; i++) {
      const span = i === count ? depth - count * run : run;
      if (span < 0.001) continue;
      const w = width - (i === count && !red ? 0 : 0.13);
      const v = -i * run - span / 2;
      const h = -Math.max(0, count - 1 - i) * rise;
      const color = red ? tile : "#a79f96";
      c.support(0, h - 0.12, v, w, 0.24, span + 0.006, color);
      c.box(0, h - 0.026, v + span / 2 - 0.034, w + 0.02, 0.052, 0.072, red ? "#dd9574" : cap);
    }
  }
}

// The housing block's low wing forms the street boundary itself. The
// south-east corner, regular open bays and recessed ground-floor doors
// follow the two street panoramas. Hidden depth and roof are estimates.
export function xiliWing(c: WallPen, ground: Elevation) {
  const old = c.rooftop;
  c.rooftop = false;
  const front = -4.95,
    back = -15.55,
    a = -18.6,
    b = 92.5;
  const mid = (a + b) / 2,
    v = (front + back) / 2;
  c.place(...xiliPoint(0, 0), xiliYaw);
  const top = stepTop(northSteps, ground) + 10.88;
  c.base = top;
  const stone = "#bab5ac",
    white = "#eee8dd",
    glass = "#35474e";
  const sill = stepTop(northSteps, ground) - top;
  const floors = 3;
  // Recess the core on *both* sides. A full-depth filler would hide
  // the rear windows from the courtyard and bury the gallery reveals.
  c.support(mid, -7.03, v, b - a, 13.8, front - back - 1.64, stone);
  c.solid(mid, v, b - a, front - back, 15.7, true, top + 0.224);
  const count = 14,
    bay = (b - a) / count;
  for (const side of [-1, 1]) {
    const face = side > 0 ? front : back;
    for (let floor = 0; floor < floors; floor++) {
      const y = sill + floor * 3.44;
      c.box(mid, y + 1.42, face - side * 0.69, b - a, 2.91, 0.16, glass);
      c.box(mid, y + 0.66, face - side * 0.125, b - a, 1.28, 0.255, stone);
      c.box(mid, y + 1.34, face - side * 0.106, b - a, 0.104, 0.355, white);
      c.box(mid, y, face - side * 0.29, b - a, 0.158, 0.591, white);
      c.box(mid, y + 3.17, face - side * 0.62, b - a, 0.386, 0.295, stone);
      // A drain pipe runs just below the open slab along the road.
      if (side === 1) c.box(mid, y + 2.92, face - 0.48, b - a, 0.082, 0.1, "#974133");
    }
    for (let i = 0; i <= count; i++) {
      const x = a + i * bay;
      c.support(
        x - 0.165 * ((2 * i) / count - 1),
        -5.52,
        face - side * 0.17,
        0.403,
        10.86,
        0.437,
        white,
      );
      if (i === count) continue;
      const u = x + bay / 2;
      c.support(u, sill - 1.33, face - side * 0.55, bay, 2.67, 0.57, "#aaa099");
      c.support(u, sill - 0.9, face - side * 0.354, 3.65, 1.71, 0.391, glass);
      for (const offset of [-1.21, 1.21])
        c.box(u + offset, sill + 5.02, face - side * 0.578, 0.071, 10.09, 0.085, "#88867d");
    }
  }
  // The red stair reaches a recessed pair of doors above street level.
  for (const side of [-1, 1]) {
    c.box(61.12 + side * 0.721, sill + 1.23, front + 0.066, 1.425, 2.45, 0.147, glass);
    c.box(61.12 + side * 1.474, sill + 1.24, front + 0.052, 0.081, 2.52, 0.2, white);
    c.box(61.12 + side * 0.14, sill + 1.08, front + 0.177, 0.044, 0.51, 0.052, cap);
  }
  c.box(61.12, sill + 2.49, front + 0.04, 3.02, 0.137, 0.264, white);
  for (const end of [a, b]) {
    const side = end === a ? -1 : 1;
    for (let floor = 0; floor < floors; floor++) {
      const y = sill + 0.46 + floor * 3.44;
      c.box(end + 0.03 * side, y + 0.87, v, 0.116, 2.72, front - back - 0.38, glass);
      c.box(end + 0.087 * side, y + 0.2, v, 0.162, 1.28, front - back, stone);
      c.box(end + 0.121 * side, y + 0.88, v, 0.22, 0.101, front - back, white);
    }
    c.support(end, sill - 1.41, v, 0.21, 2.86, front - back, stone);
    for (const d of [back + 0.18, v, front - 0.2])
      c.support(end, -5.52, d, 0.425, 10.88, 0.382, white);
    for (const d of [v - 2.44, v + 2.44])
      c.support(end + 0.109 * side, sill - 1.06, d, 0.136, 2.21, 2.55, glass);
  }
  c.box(mid, -0.16, v, b - a + 0.27, 0.32, front - back + 0.284, white);
  c.rooftop = true;
  c.box(mid, 0.105, v, b - a + 0.45, 0.237, front - back + 0.454, "#bd8067");
  c.rooftop = false;

  const porch = stepTop(xiliSteps, ground);
  c.base = porch;
  c.add(porchTop, 0, 0, 0, 1, 1, 1, "#c9bfb5");
  const { edge, back: inner, start, end } = xiliReturn;
  const w = inner - edge,
    depth = start - end,
    u = (edge + inner) / 2,
    z = (start + end) / 2;
  const elevation = top - porch;
  c.support(u, elevation / 2 - 0.87, z, w - 1.08, elevation + 1.64, depth, stone);
  c.solid(u, z, w, depth, elevation + 2.31, true, top + 0.092);
  for (const s of [-1, 1]) {
    const face = s > 0 ? inner : edge;
    c.support(face - s * 0.26, -0.17, z, 0.61, 0.34, depth, "#908679");
    for (let i = 0; i < 4; i++) {
      const row = end + ((i + 0.5) * depth) / 4;
      c.box(face - s * 0.483, 1.52, row, 0.245, 3.11, depth / 4, white);
      c.box(face - s * 0.362, 1.39, row, 0.174, 2.81, 3.16, glass);
      c.box(face - s * 0.23, 1.41, row, 0.093, 2.85, 0.075, iron);
      c.support(
        face - s * 0.09,
        elevation / 2,
        row - depth / 8 + 0.2,
        0.428,
        elevation,
        0.44,
        white,
      );
    }
    for (let i = 0; i < floors; i++) {
      const y = elevation - 10.88 + i * 3.44;
      c.box(face - s * 0.428, y + 1.78, z, 0.24, 3.35, depth, glass);
      c.box(face - s * 0.12, y + 0.66, z, 0.26, 1.36, depth, stone);
      c.box(face - s * 0.15, y + 1.35, z, 0.31, 0.084, depth, white);
      c.box(face - s * 0.201, y, z, 0.53, 0.18, depth, white);
    }
  }
  for (let i = 0; i < 4; i++) {
    const y = elevation - 10.88 + i * 3.44;
    c.box(u, y - 1.21, end - 0.021, w - 1.1, 1.72, 0.088, glass);
    for (const s of [-1, 0, 1])
      c.box(u + s * 3.24, y - 1.21, end - 0.075, 0.164, 1.83, 0.11, white);
    c.box(u, y, end, w + 0.26, 0.33, 0.44, white);
  }
  c.rooftop = true;
  c.box(u, elevation - 0.065, z, w + 0.265, 0.314, depth, "#bd8067");
  c.rooftop = old;
}

function makePorch() {
  const shape = new Shape();
  for (const [i, [x, z]] of xiliPorch.entries()) {
    if (!i) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  }
  shape.closePath();
  return new ShapeGeometry(shape).rotateX(-Math.PI / 2);
}
const porchTop = makePorch();
