import { TorusGeometry } from "three";
import { apartmentGate, apartmentHall, apartmentWings, westCourt } from "./east-plan";
import { type Campus, post, disk, roof } from "./campus";
import { GradedPaving } from "./graded-paving";
import { branch, hedge, palm, shadeTree } from "./postcard-garden";
import { crossesRoad } from "./paving";
import { terrainHeight } from "./relief";
import { canopy, flowers } from "./plants";

const metal = "#acb2b1",
  rim = "#cecabe";
const wheelLoop = new TorusGeometry(0.34, 0.022, 6, 14, Math.PI).rotateY(Math.PI / 2);

function lamp(c: Campus, x: number, z: number) {
  const q = c.project(x, z);
  if (c.game.solid(q.x, q.z, 0.4) || crossesRoad(q.x, q.z, -1, 0.36)) return;
  c.solid(x, z, 0.23, 0.23, 6.45);
  c.add(post, x, 3.22, z, 0.115, 6.52, 0.115, "#dadbd3");
  c.add(post, x, 0.48, z, 0.215, 1.04, 0.215, metal);
  c.box(x, 6.44, z, 0.12, 0.09, 2.95, metal);
  for (const s of [-1, 1]) {
    branch(c, x, 5.83, z, 0, 0.61, 0.89 * s, 0.067, metal);
    c.box(x, 6.48, z + 1.55 * s, 0.31, 0.15, 0.82, "#858b87");
    c.box(x, 6.39, z + 1.55 * s, 0.28, 0.053, 0.77, "#fff5d8");
  }
}

function forecourt(c: Campus, paving: GradedPaving) {
  const { x, z, yaw } = apartmentHall;
  c.place(x, z, yaw);
  // The west entrance faces diagonally into a tapering garden. Connect
  // its paving to the classroom forecourt rather than drawing a second
  // portal at the old entrance-model anchor.
  const start = c.project(0, 20);
  const dx = westCourt.x - start.x,
    dz = westCourt.z - start.z;
  c.place((westCourt.x + start.x) / 2, (westCourt.z + start.z) / 2, Math.atan2(dx, dz));
  paving.box(0, 0.022, 0, 6.12, 0.041, Math.hypot(dx, dz) + 3.22, "#c4beb2");
  c.place(x, z, yaw);
  paving.box(0, 0.043, 8.28, 43.15, 0.052, 24.06, "#c9c4b9");
  for (let i = -10; i <= 10; i++) paving.box(2 * i, 0.071, 8.3, 0.035, 0.012, 23.91, "#999891");
  for (let j = -1; j <= 9; j++) paving.box(0, 0.071, 2 * j, 43.1, 0.013, 0.035, "#999891");
  // 258: split hedge and palms flank the central aisle. The bike racks
  // are confined to the near left edge, not across the public path.
  for (const s of [-1, 1]) {
    palm(c, s * 6.64, 3.27, 5.41, false, 0.51);
    // Leave an accessible cross route and the historic directory arrival
    // on the west side. No planter collision at the walk start.
    hedge(c, s * 3.31, 7.86, s * 9.05, 0, 0.76);
    hedge(c, 12.19 * s, 7.65, 1.72 * s, -1.39, 0.71);
    paving.box(s * 8.18, 0.104, 7.58, 10.78, 0.218, 1.72, rim);
    paving.box(s * 8.18, 0.207, 7.58, 10.54, 0.049, 1.49, "#799346");
    for (let i = 0; i < 8; i++)
      c.add(canopy, s * (3.5 + 1.17 * i), 0.34, 7.18, 1.84, 0.94, 0.71, "#91aa46", 0.56 * i);
  }
  c.base = terrainHeight(c.project(-11.3, 12.78).x, c.project(-11.3, 12.78).z);
  for (let k = 0; k <= 13; k++) {
    const u = -15.36 + k * 0.575;
    c.add(wheelLoop, u, 0.43, 12.78, 1, 1, 1, metal);
    for (const s of [-1, 1]) c.add(post, u, 0.24, 12.78 + s * 0.34, 0.047, 0.43, 0.047, metal);
  }
  for (const s of [-1, 1]) c.box(-11.62, 0.111, 12.78 + s * 0.34, 7.79, 0.114, 0.061, "#858b8e");
  c.solid(-11.62, 12.78, 7.79, 0.76, 0.79);
  c.base = undefined;
  shadeTree(c, 16.17, 4.54, 1.51, 0.66);
  for (let i = 0; i < 14; i++)
    c.add(
      flowers,
      16.17 + 3.65 * Math.sin(i * 1.56),
      6.58 + Math.sin(i * 2.48),
      4.54 + 3.4 * Math.cos(i * 1.56),
      2.54,
      1.38,
      1.34,
      i % 3 ? "#ed612e" : "#dc421f",
      i * 2.45,
    );
}

function eastEntrance(c: Campus, p: GradedPaving) {
  const { x, z, yaw } = apartmentGate;
  c.place(x, z, yaw);
  // The 2021 sidewalk view shows two magenta service awnings against the
  // white guard room. Keep the central traffic lane and the fold clear.
  for (const side of [-1, 1]) {
    const u = side * 3.88,
      v = 1.45;
    c.add(post, u, 1.41, v, 0.082, 2.82, 0.082, "#646058");
    c.add(disk, u, 0.123, v, 0.36, 0.29, 0.36, "#807c78");
    c.add(roof, u, 3.03, v, 1.98, 0.56, 1.82, "#b62463", Math.PI / 4);
    c.box(u, 2.774, v, 2.74, 0.162, 2.49, "#d93c81");
    c.box(u, 2.736, v, 2.76, 0.046, 2.52, "#ffece6");
    c.solid(u, v, 0.28, 0.28, 2.81);
    // The yellow crosshatch is behind the gate. The two sets are on
    // the same sloping pavement. Markings have no collision surfaces.
    for (const sign of [-1, 1]) {
      c.place(x, z, yaw);
      const at = c.project(side * 1.87, -4.92);
      c.place(at.x, at.z, yaw + (sign * Math.PI) / 4);
      for (const offset of [-1.64, 0, 1.64]) {
        const len = offset === 0 ? 5.24 : 1.99;
        p.box(0, 0.071, offset, len, 0.008, 0.091, "#e3ac43");
      }
    }
    c.place(x, z, yaw);
  }
  for (const s of [-1, 1]) {
    p.box(s * 3.83, 0.067, -4.92, 0.078, 0.013, 3.92, "#e3ac43");
    p.box(0, 0.067, -4.92 + s * 1.93, 7.72, 0.013, 0.075, "#e3ac43");
  }
  // 041: slope behind the gate and street corner below the dormitory.
  // Leave both the round-turn and the crossing to the western path clear.
  c.place();
  for (const [x, z] of [
    [1176.46, -395.96],
    [1179.4, -404.71],
    [1162.1, -400.94],
    [1161.15, -374.78],
    [1161, -356.05],
  ] as const)
    lamp(c, x, z);
  hedge(c, 1178.88, -402.9, 2.45, -2.48, 1.21, "#47632e");
  hedge(c, 1182.4, -405.46, 6.25, 1.06, 0.89, "#526833");
  hedge(c, 1161.3, -382.1, -0.51, 5.7, 0.83);
  for (let i = 0; i < 4; i++) {
    const x = 1182.09 + i * 1.96;
    for (let j = 0; j < 4; j++)
      c.add(
        canopy,
        x,
        1.04 + j * 0.24,
        -405.14 + 0.32 * i,
        2.05,
        1.67,
        0.9,
        "#48683c",
        i * 0.71 + j * 1.1,
        0,
        j * 0.12,
      );
  }
  // 042: a narrow strip of red brick, with a pale curb along the grey
  // drive. Courses follow the height field; break at the gate and fork.
  c.place(1167.48, -367, -0.046);
  for (const [a, b, side] of [
    [-13.15, -4.9, 1],
    [5.98, 19.48, 1],
    [-13.31, 19.69, -1],
  ] as const) {
    const mid = (a + b) * 0.5;
    p.box(5.61 * side, 0.041, mid, 3.23, 0.083, b - a, "#a35544");
    p.box(3.97 * side, 0.047, mid, 0.224, 0.107, b - a, rim);
    for (let j = a + 0.2; j < b; j += 0.51)
      p.box(5.61 * side, 0.086, j, 3.04, 0.008, 0.019, "#d69a84");
  }
  p.box(0, 0.009, 2.23, 7.87, 0.066, 31.21, "#ada89b");
  for (const v of [-10, -5.25, 1.51, 8.36, 15.2]) {
    const u = -6.55;
    p.box(u, 0.081, v, 1.92, 0.121, 1.92, rim);
    p.box(u, 0.147, v, 1.62, 0.029, 1.62, "#57513c");
    shadeTree(c, u, v, 1.12 + 0.12 * Math.cos(v), 0.7);
  }
  c.place();
}

// Stake-supported saplings in 043. Preserve the wider bays under the
// present mature trees. Place the braces and trunks on one local datum.
function lawn(c: Campus, p: GradedPaving, index: number, side: number) {
  const [x, z, yaw, w, d] = apartmentWings[index]!;
  c.place(x, z, yaw);
  const v = (d / 2 + 2.52) * side;
  for (const s of [-1, 1]) {
    const at = w * s * 0.277;
    p.box(at, 0.068, v, w * 0.383, 0.127, 2.48, rim);
    p.box(at, 0.141, v, w * 0.383 - 0.13, 0.043, 2.26, "#709743");
    for (const frac of [-0.15, 0, 0.15]) {
      const u = at + frac * w;
      const q = c.project(u, v);
      if (c.game.solid(q.x, q.z, 0.94) || crossesRoad(q.x, q.z, -1, 1)) continue;
      c.base = terrainHeight(q.x, q.z) + 0.107;
      const h = 3.67 + 0.47 * Math.cos(u * 1.46);
      c.add(post, u, h / 2, v, 0.092, h, 0.092, "#605338");
      c.solid(u, v, 0.22, 0.22, h);
      c.add(post, u, 1.72, v, 0.195, 0.16, 0.195, "#292e27");
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        branch(c, u, 1.79, v, 0.85 * Math.sin(a), -1.78, 0.85 * Math.cos(a), 0.064, "#735335");
        branch(c, u, h - 0.92, v, 0.55 * Math.sin(a), 1.02, 0.55 * Math.cos(a), 0.048, "#54432e");
      }
      for (let i = 0; i < 6; i++) {
        const a = i * 2.4;
        c.add(
          canopy,
          u + 0.49 * Math.cos(a),
          h + 0.22 * Math.sin(a * 1.75),
          v + 0.49 * Math.sin(a),
          1.83,
          1.62,
          1,
          i % 2 ? "#80a247" : "#609138",
          a,
          0,
          0.15 * i,
        );
      }
      c.base = undefined;
    }
  }
}

export function apartmentWalk(c: Campus) {
  const { ox, oz, axis, base, lot } = c;
  c.lot = "";
  c.base = undefined;
  const paving = new GradedPaving(c);
  forecourt(c, paving);
  eastEntrance(c, paving);
  // 16 and 17 have a paved inner court. Their lawns belong outside.
  for (const i of [10, 11, 12, 13]) lawn(c, paving, i, -1);
  paving.finish();
  c.base = base;
  c.lot = lot;
  c.place(ox, oz, axis);
}
