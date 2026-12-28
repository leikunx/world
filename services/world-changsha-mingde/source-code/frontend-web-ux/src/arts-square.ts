import { inscription } from "./materials";
import { facade, pi, type Builder, type Facade, type Material } from "./kit";
import { revisedGround } from "./edition";
import { artEntranceFinishes } from "./arts-reflections";
import { offset } from "./fixtures";
import {
  rooftop,
  artDoors,
  artCorner as origin,
  frontage,
  bayAngle,
  chord,
  doorHalfWidth,
  frontPosts,
  streetDoor,
  sideSlope as slope,
  rampEdge,
  squareTrees,
  squarePaving,
  topSoil,
  rimWidth,
  rimDepth,
} from "./arts-square-plan";
import { artFloor as floor, artSteps, artCeiling as ceiling } from "./hall-plan";

// 023 · 画廊 shows the name above the entrance from outside the south gate.
// Keep each letter separate. The smoked glass and door leaves can be
// inspected from both sides. The interior and the exact heights are inferred.
const metal = 0xcacbc7,
  glazingTrim = 0xc9d1cf,
  glazingFixing = 0x66716e,
  dark = 0x464441,
  granite = 0xc6c1b4,
  red = 0xad4b36,
  stripe = 0xb32119;
const { x: ox, z: oz, radius: r } = origin;
const middle = -pi / 4;
export function artSquare(
  b: Builder,
  plaque: (text: string) => Material = (text) => inscription(text, "#643529", "#fff5e5", 256),
) {
  const quarter = (color: number, y: number, h: number, radius: number, finish: Material) =>
    b.add(
      "quarterLanding",
      color,
      ox - radius / 2,
      y,
      oz + radius / 2,
      radius,
      h,
      radius,
      0,
      finish,
    );
  // Every tread is a capped sector. The small dark joint belongs to the
  // riser and leaves a level top face all the way around the circumference.
  for (const [i, step] of artSteps.entries()) {
    const below = artSteps[i + 1]?.y ?? 0.033;
    const rad = r + step.edge;
    quarter(0x908c85, below, step.y - below - 0.048, rad - 0.012, "stone");
    quarter(i === 0 ? 0xe1d8c8 : 0xd7d1c3, step.y - 0.048, 0.048, rad, "stone");
  }
  quarter(0xcfcabf, ceiling, 0.086, r + 0.17, "plain");
  quarter(red, ceiling + 0.086, 4.86 - 0.086, r + 0.19, "brick");
  quarter(0xe6ddd2, 8.9, 0.19, r + 0.33, "stone");
  quarter(0x685951, 9.09, 0.028, r + 0.16, "roof");
  const finishes = revisedGround ? artEntranceFinishes(b) : undefined;
  const pane = finishes?.glass ?? "foyerPane";
  const radial = (angle: number) => facade(b, ox, oz, angle);
  const height = ceiling - floor;
  const glassJoint = floor + 1.541;
  for (const { yaw, index, glass } of frontage) {
    const f = radial(yaw);
    if (glass) {
      f("block", 0x464e53, 0, floor + 0.043, r, chord(r) + 0.006, height - 0.052, 0.036, pane);
      f("block", metal, 0, floor + 0.025, r, chord(r) + 0.013, 0.066, 0.114);
      f("block", glazingTrim, 0, glassJoint - 0.009, r, chord(r) + 0.015, 0.018, 0.054);
      f("block", metal, 0, ceiling - 0.07, r, chord(r) + 0.013, 0.069, 0.114);
      if (index === 9 || index === 14)
        f("block", stripe, 0, floor + 0.91, r + 0.027, chord(r) - 0.044, 0.093, 0.014);
    }
    if (index > 10 && index < 14) continue;
    const seam = radial(yaw - bayAngle / 2);
    seam("block", glazingTrim, 0, floor, r, 0.028, height, 0.07);
    // The close view shows point fixings at the seams just right of the entrance.
    if (index < 15 || index > 17) continue;
    for (const x of [-0.046, 0.046])
      for (const y of [-0.049, 0.015])
        seam("block", glazingFixing, x, glassJoint + y, r + 0.032, 0.038, 0.034, 0.025);
  }
  for (const [x, z] of frontPosts) {
    b.add("column", 0xfffcf2, x, floor, z, 0.472, height, 0.472);
    b.add("column", 0x797363, x, floor, z, 0.495, 0.36, 0.495);
  }
  const f = radial(middle);
  const half = doorHalfWidth;
  const at = streetDoor;
  if (finishes) mainDoorFrame(b, f, finishes.steel);
  else {
    f("block", metal, 0, floor + 2.31, at, 2 * half + 0.17, 0.249, 0.236);
    f("block", 0xd0d1cb, 0, floor + 2.553, at + 0.107, 2 * half + 0.26, 0.073, 0.143);
  }
  f("block", 0x495760, 0, floor + 2.57, at, 2 * half, ceiling - floor - 2.57, 0.051, pane);
  for (const side of [-1, 1]) {
    if (!revisedGround) {
      f("block", metal, side * half, floor, at, 0.127, height, 0.176);
      for (const trim of side < 0 ? [0, 0.53] : [0.53])
        f("block", metal, side * half * trim, floor + 2.57, at, 0.056, height - 2.57, 0.122);
    }
    const u = side * half;
    f("block", 0x506469, u, floor + 0.069, at - 0.598, 0.047, 2.184, 1.09, pane);
    f("block", stripe, u, floor + 0.91, at - 0.598, 0.064, 0.093, 1.09);
    f("block", metal, u, floor, at - 1.13, 0.095, 2.31, 0.085);
    for (const y of [floor, floor + 2.24]) f("block", metal, u, y, at - 0.598, 0.092, 0.07, 1.14);
    f("block", dark, u - side * 0.073, floor + 0.71, at - 1.008, 0.046, 0.674, 0.046);
  }
  // Three vertical windows on each side. Their small transom is recessed
  // in a dark surround. None of the openings crosses a character panel.
  for (const side of [-1, 1])
    for (const n of [4.86, 6.97, 9.07]) {
      const f = radial(middle + (side * n) / (r + 0.19));
      f("block", 0x553d34, 0, 5.42, r + 0.207, 0.879, 1.956, 0.175);
      f("block", 0x677173, 0, 5.497, r + 0.286, 0.738, 1.807, 0.084, "glass");
      f("block", dark, 0, 6.847, r + 0.339, 0.785, 0.052, 0.051);
      f("block", 0xa09181, 0, 5.395, r + 0.284, 0.917, 0.074, 0.15);
    }
  for (const [i, ch] of [..."弼时艺术馆"].entries()) {
    const f = radial(middle + ((i - 2) * 1.342) / (r + 0.19));
    f("block", 0x613426, 0, 5.639, r + 0.257, 0.91, 0.917, 0.18);
    f("block", 0xffffff, 0, 5.68, r + 0.36, 0.835, 0.834, 0.044, plaque(ch));
  }
  fitOut(b);
  forecourt(b);
}

// d829e9bdfa7b and 6b0fa2eb6263 show a mitered silver surround and two
// interior mullions above it. The clear jamb edges and the lintel soffit
// retain the dimensions of the modeled opening.
function mainDoorFrame(b: Builder, f: Facade, steel: Material) {
  const inner = doorHalfWidth - 0.127 / 2;
  const outer = doorHalfWidth + 0.13;
  const jambWidth = outer - inner;
  const soffit = floor + 2.31;
  const top = floor + 2.626;
  const lintelHeight = top - soffit;
  const depth = 0.2965;
  const face = streetDoor + 0.03025;
  const lintel = 0xd0d1cb;
  f("block", lintel, 0, soffit, face, 2 * inner, lintelHeight, depth, steel);
  for (const side of [-1, 1]) {
    const u = (side * (inner + outer)) / 2;
    f("block", metal, u, floor, face, jambWidth, soffit - floor, depth, steel);
    // Two complementary wedge ends join on the diagonal of each corner.
    const [x, z] = offset([ox, oz, middle], u, face);
    const yaw = middle + (side * pi) / 2;
    b.add("gableSlope", metal, x, soffit, z, depth, lintelHeight, jambWidth, yaw, steel);
    b.add("gableSlope", lintel, x, soffit, z, depth, lintelHeight, jambWidth, yaw, steel, pi);
    f("block", glazingTrim, side * doorHalfWidth, top, streetDoor, 0.127, ceiling - top, 0.176);
    f(
      "block",
      glazingTrim,
      (side * doorHalfWidth) / 3,
      top,
      streetDoor,
      0.095,
      ceiling - top,
      0.122,
    );
  }
}

// The returns beyond the open doors are dry interior finish. The
// exhibition arrangement is provisional. Do not cap the cross passages.
function fitOut(b: Builder) {
  const trim = 0xbdb29d,
    wall = 0x918a79,
    base = 0x645646;
  for (const west of [true, false]) {
    const frame = west ? facade(b, ox, oz, 0) : facade(b, ox, oz, -pi / 2);
    const center = west ? artDoors.west - ox : artDoors.east - oz;
    for (const sign of [-1, 1]) {
      const distance = center + sign * 1.71;
      const end = west ? (sign === 1 ? -0.043 : -r + 0.11) : sign === 1 ? r - 0.11 : 0.043;
      const w = Math.abs(end - distance),
        mid = (distance + end) / 2;
      const side = west ? 1 : -1;
      frame("block", wall, mid, floor, side * 0.057, w, ceiling - floor, 0.086);
      frame("block", base, mid, floor, side * 0.117, w, 0.209, 0.076);
      frame("block", trim, mid, ceiling - 0.175, side * 0.126, w, 0.124, 0.076);
      frame("block", trim, distance, floor, side * 0.084, 0.119, 2.62, 0.139);
      frame("block", base, mid, 2.465, side * 0.109, w, 0.028, 0.043);
    }
    frame(
      "block",
      wall,
      center,
      floor + 2.61,
      west ? 0.057 : -0.057,
      3.411,
      ceiling - floor - 2.61,
      0.086,
    );
  }
  for (const a of [-0.33, 0, 0.33]) {
    const span = facade(b, ox, oz, middle + a);
    for (const v of [4.37, 8.1, 11.77]) {
      span("column", dark, 0, ceiling - 0.087, v, 0.294, 0.091, 0.294);
      span("column", 0xf6e9cd, 0, ceiling - 0.108, v, 0.249, 0.029, 0.249, "lantern");
    }
  }
  // The roof bend is visible above both wings from the gate. The north
  // aerial view 263978c919b3 shows the roof through its brick frame.
  const { x, z, w, d, top } = rooftop;
  if (revisedGround) {
    const depth = 1.3;
    const post = 0.48;
    const cap = 0.36;
    for (const side of [-1, 1])
      b.box(
        0x963f35,
        x + (side * (w - post)) / 2,
        15.42,
        z,
        post,
        top - cap - 15.42,
        depth,
        0,
        "brick",
      );
    b.box(0xe4d9c8, x, top - cap, z, w, cap, depth, 0, "stone");
  } else {
    b.box(0x963f35, x, 15.42, z, w, top - 15.42, d, 0, "brick");
    b.box(0xe4d9c8, x, top - 0.19, z, w + 0.11, 0.19, d + 0.11, 0, "stone");
    b.box(0xf2e7d7, x, top - 1.49, z + d / 2 + 0.012, w - 0.61, 0.82, 0.044);
  }
}
function forecourt(b: Builder) {
  const base = squarePaving.top,
    edge = 12.18;
  const { x, width, start, end, rear } = slope;
  // Same elevation as the walk. Leave the southern approach and the
  // entrance to the athletics building open for route X05.
  const paving = squarePaving;
  b.box(0xdcd6c9, paving.x, 0.019, paving.z, paving.width, base - 0.019, paving.depth, 0, "paving");
  for (const [x, w] of [
    [-0.92, 0.23],
    [9.76, 0.143],
    [19.84, 0.143],
    [26.66, 0.23],
  ] as const)
    b.box(0xa49e93, x, base - 0.013, 64.46, w, 0.018, 23.21, 0, "stone");
  for (const { x, z } of squareTrees) {
    b.box(0xb8b2aa, x, base, z, rimWidth, topSoil - base - 0.018, rimDepth, 0, "stone");
    b.box(0x685441, x, topSoil - 0.029, z, rimWidth - 0.33, 0.029, rimDepth - 0.33, 0, "plain");
    for (const side of [-1, 1]) {
      b.box(
        0xded9ca,
        x,
        topSoil - 0.037,
        z + (side * (rimDepth - 0.184)) / 2,
        rimWidth,
        0.087,
        0.184,
        0,
        "stone",
      );
      b.box(
        0xded9ca,
        x + (side * (rimWidth - 0.184)) / 2,
        topSoil - 0.037,
        z,
        0.184,
        0.087,
        rimDepth - 0.368,
        0,
        "stone",
      );
    }
  }
  // Wheelchair slope runs along the left side of the steps, with a
  // transverse level landing at the top. All heights in metres.
  const left = x - width / 2;
  b.box(
    granite,
    (left + edge) / 2,
    0,
    (rear + end) / 2,
    edge - left,
    floor - 0.003,
    end - rear,
    0,
    "stone",
  );
  const pitch = Math.atan2(floor - base, start - end);
  const depth = 0.122;
  b.add(
    "block",
    granite,
    x,
    (floor + base) / 2 - depth / 2 - depth / (2 * Math.cos(pitch)),
    (start + end) / 2,
    width,
    depth,
    Math.hypot(floor - base, start - end),
    0,
    "stone",
    pitch,
  );
  for (const x of [left, rampEdge]) {
    for (const h of [0.548, 0.946])
      b.beam("column", metal, [x, floor + h, end], [x, base + h, start], 0.052);
    for (let i = 0; i <= 11; i++) {
      const t = i / 11;
      b.add(
        "column",
        metal,
        x,
        floor - (floor - base) * t - 0.02,
        end + (start - end) * t,
        0.052,
        0.987,
        0.052,
      );
    }
  }
  for (const h of [0.548, 0.946]) {
    b.box(metal, left, floor + h, (rear + end) / 2, 0.052, 0.052, end - rear);
    b.box(metal, (rampEdge + 11.85) / 2, floor + h, end, 11.85 - rampEdge, 0.052, 0.052);
  }
  for (const [u, v] of [
    [left, rear + 0.1],
    [11.85, end],
    [10.85, end],
  ] as const)
    b.add("column", metal, u, floor, v, 0.055, 0.968, 0.055);
}

// Two distinct returns in the architect's close-up and the third frame
// of 画廊. The window count beyond the photographed area is an estimate.
export function artReturn(b: Builder, west: boolean) {
  const f = west ? facade(b, 0, 52.85, 0) : facade(b, 28.85, 0, -pi / 2);
  const start = west ? 0.25 : 53.25;
  const end = west ? 29.75 : 75.95;
  const frame = 0xc2bbae;
  const trim = 0xddd7ca;
  f("block", 0xae5740, (start + end) / 2, ceiling, -0.155, end - start, 10.67, 0.38, "brick");
  f("block", frame, (start + end) / 2, 14.14, 0.01, end - start, 0.88, 0.48, "stone");
  f("block", trim, (start + end) / 2, 15.01, 0.014, end - start, 0.24, 0.61);
  f("block", frame, west ? start + 0.61 : end - 0.61, 0, -0.01, 1.19, 14.41, 0.61, "stone");
  if (west) {
    for (const u of [6.73, 13.71, 16.55, 19.4, 22.25, 25.1, 27.95]) {
      for (const i of [0, 1, 2]) {
        if (i === 0 && u > 13) continue;
        const y = 4.87 + i * 3.79,
          h = i === 2 ? 1.53 : 2.024;
        f("block", 0x775442, u, y - 0.082, 0.034, 1.87, h + 0.155, 0.155);
        f("block", 0x95a8ae, u, y, 0.124, 1.69, h, 0.081, "glass");
        f("block", 0x807e75, u, y, 0.168, 0.064, h, 0.061);
        f("block", 0x827c70, u, y + h * 0.775, 0.17, 1.72, 0.047, 0.058);
        if (u < 7 && i !== 2) {
          f("block", trim, u, y + h + 0.21, 0.273, 2.34, 0.177, 0.746);
          for (const sign of [-1, 1])
            f("block", frame, u + sign * 0.905, y + h + 0.084, 0.195, 0.119, 0.129, 0.515);
        }
      }
    }
    return;
  }
  f("block", 0x99948b, (start + end) / 2, 11.78, 0.102, end - start - 1.12, 0.67, 0.26, "stone");
  for (let i = 0; i < 11; i++) {
    const u = start + 0.94 + i * 1.97;
    f("block", 0x849aa3, u, 12.43, 0.054, 1.905, 1.63, 0.22, "glass");
    f("block", frame, u - 0.973, 12.37, 0.157, 0.107, 1.79, 0.15);
    f("block", dark, u, 12.43, 0.173, 0.056, 1.63, 0.056);
  }
  for (const u of [65.93, 69.16, 72.28]) {
    for (const y of [2.62, 6.43, 10.23]) {
      if ((u < 67 && y < 10) || (u < 71 && y > 10)) continue;
      f("block", 0x71463b, u, y - 0.073, 0.067, 1.41, 1.162, 0.153);
      f("block", 0x4a5861, u, y, 0.158, 1.266, 1.027, 0.072, "glass");
      f("block", dark, u, y, 0.204, 0.055, 1.027, 0.057);
    }
  }
  // 俯25 shows two blue rectangles on this wing. No inference about their use.
  for (const z of [60.3, 71.32]) b.box(0x7387a3, 36.94, 15.472, z, 10.62, 0.068, 6.29, 0, "roof");
}
