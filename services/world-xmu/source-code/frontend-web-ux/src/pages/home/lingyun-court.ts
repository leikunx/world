import { apronPoint, apronOutline, lingyunApron } from "./lingyun-apron";
import { canopy } from "./plants";
import { TorusGeometry } from "three";
import { post, ridge, type Campus } from "./campus";
import { branch, shadeTree } from "./postcard-garden";
import { clippedHedge } from "./wall-vines";
import { walks } from "./walk-surfaces";
import { residenceLines } from "./residence-lines";
import { GradedPaving } from "./graded-paving";
import { terrainHeight } from "./relief";
import { cycleCourt, cycleCourtOutline } from "./hillside-lots";

// Two wheels sit independently on the slope. The coloured side panel
// and seat obscure the battery. Keep the narrow tyre open at the centre.
const tyre = new TorusGeometry(0.223, 0.037, 5, 18);
const rubber = "#292b30";
const steel = "#aaa9a4";

function cycle(c: Campus, shade: string) {
  const wheelY = (u: number) => {
    const p = c.project(u, 0);
    return terrainHeight(p.x, p.z) + 0.29;
  };
  const rear = wheelY(-0.533),
    front = wheelY(0.533);
  const mid = (rear + front) / 2;
  c.base = mid;
  c.solid(0, 0, 1.61, 0.56, 1.17, true);
  for (const side of [-1, 1]) {
    const x = side * 0.533,
      y = (side > 0 ? front : rear) - mid;
    c.add(tyre, x, y, 0, 1, 1, 1, rubber);
    c.add(post, x, y, 0, 0.081, 0.113, 0.081, steel, 0, 0, Math.PI / 2);
    if (c.high)
      for (let i = 0; i < 5; i++) c.box(x, y, 0, 0.012, 0.436, 0.012, steel, 0, (i * Math.PI) / 5);
    branch(c, x, y, 0, -side * 0.16, 0.39 - y, 0, 0.038, shade);
  }
  c.box(0.01, 0.009, 0, 0.82, 0.11, 0.28, rubber);
  c.add(ridge, -0.342, 0.256, 0, 0.348, 0.204, 0.172, shade);
  c.add(ridge, -0.338, 0.461, 0, 0.357, 0.071, 0.162, rubber);
  c.box(-0.673, 0.326, 0, 0.069, 0.074, 0.178, "#ac4438");
  branch(c, 0.33, 0.03, 0, 0.081, 0.46, 0, 0.088, shade);
  branch(c, 0.41, 0.44, 0, -0.068, 0.343, 0, 0.036, steel);
  c.box(0.343, 0.77, 0, 0.038, 0.037, 0.61, rubber);
  c.add(ridge, 0.404, 0.736, 0, 0.109, 0.099, 0.138, shade);
  c.add(ridge, 0.485, 0.75, 0, 0.047, 0.069, 0.109, "#eee3c8");
  if (c.high) {
    for (const sign of [-1, 1]) {
      branch(c, 0.361, 0.77, sign * 0.19, 0.042, 0.175, sign * 0.092, 0.012, steel);
      c.add(ridge, 0.401, 0.962, sign * 0.278, 0.037, 0.046, 0.074, rubber);
    }
    if (shade === "#39414b" || shade === "#468989") {
      c.box(0.652, 0.48, 0, 0.286, 0.255, 0.364, rubber);
      c.box(0.652, 0.619, 0, 0.293, 0.043, 0.38, steel);
    }
  }
}

// Dated views of the fork show a recessed bay beside the pale number
// plate and narrow, planted verges. The survey foundation is exposed
// here by the change in grade. Follow each face of the actual footprint.
function lingyunFronts(c: Campus) {
  for (const [x, z, yaw, width, courses] of [
    [-330.6, -387.9, Math.atan2(-7.6, -1.8), 7.9, 2],
    [-343.7, -364.5, Math.atan2(-11.4, -2.4), 11.72, 3],
  ] as const) {
    c.place(x, z, yaw);
    c.base = terrainHeight(x, z);
    const n = Math.round(width / 2);
    for (let level = 0; level < courses; level++) {
      const y = 0.78 + level * 3.21;
      c.box(0, y, 0.25, width, 3.23, 0.092, "#e2e0d0");
      c.box(0, y - 0.73, 0.326, width, 0.086, 0.135, "#b1b1a1");
      c.box(0, y + 1.32, 0.326, width, 0.127, 0.135, "#f6f0da");
      for (let i = 0; i < n; i++) {
        const u = width * ((i + 0.5) / n - 0.5);
        if ((level === 0 && i !== 1) || (i > 1 && i !== n - 1)) continue;
        c.box(u, y + 0.29, 0.32, 1.21, 1.53, 0.07, "#a6a395");
        c.box(u, y + 0.29, 0.37, 1.076, 1.403, 0.051, "#405654");
        c.box(u, y + 0.55, 0.41, 1.13, 0.038, 0.033, "#d0d0c3");
        for (let j = -2; j <= 2; j++)
          c.box(u + j * 0.179, y + 0.29, 0.42, 0.027, 1.453, 0.025, "#c5c9bc");
      }
    }
  }
  c.place();
  for (const [x, z, size] of [
    [-351.29, -333.53, 1.2],
    [-347.86, -342.79, 1.08],
    [-337.82, -376.44, 1.39],
    [-334.94, -378.15, 1.07],
    [-331.07, -403.79, 1.37],
    [-330.18, -412.58, 1.54],
    [-327.17, -420.33, 1.35],
    [-324.89, -427.06, 1.47],
    [-347.83, -409.87, 1.38],
    [-345.61, -419.94, 1.41],
  ] as const) {
    c.base = terrainHeight(x, z);
    shadeTree(c, x, z, size, 0.97);
  }
  // Plant under the trees on the courtyard side of the fence. Ground
  // each short pair of fans separately so roots follow the gradient.
  for (const [x, z, dx, dz, n] of [
    [-355.82, -322.17, 4.31, -14.79, 10],
    [-351.12, -338.28, 2.85, -9.81, 7],
    [-341.82, -372.14, 1.72, -5.89, 4],
    [-333.27, -388.24, -1.01, -3.25, 2],
    [-334.26, -400.28, 3.22, -13.91, 9],
    [-330.61, -415.8, 2.62, -11.44, 8],
  ] as const) {
    const pitch = Math.hypot(dx, dz) / n;
    for (let j = 0; j < n; j++) {
      const u = x + (dx * (j + 0.5)) / n,
        v = z + (dz * (j + 0.5)) / n;
      c.place(u, v, Math.atan2(-dz, dx));
      c.base = terrainHeight(u, v);
      clippedHedge(c, -pitch / 2, pitch, -0.086);
    }
  }
}

// The lower gate faces the staircase between the first two blocks.
// Keep the steps and the uphill apron behind the gate. Their axes use
// the same piers as the street wall, so neither extends into the lane.
function lingyunEntries(c: Campus, paving: GradedPaving) {
  for (const [name, kind, points] of residenceLines) {
    if (kind !== "gate" || (name !== "凌云北路东院" && name !== "凌云六舍西门")) continue;
    const [x, z] = points[0]!,
      [x2, z2] = points[1]!;
    c.place((x + x2) / 2, (z + z2) / 2, Math.atan2(z2 - z, x - x2));
    if (name === "凌云六舍西门") {
      paving.box(0.19, 0.028, -1.59, 4.77, 0.044, 3.24, "#ac9d88");
      paving.box(1.82, 0.025, -9.75, 2.62, 0.045, 13.17, "#b1a08b");
      continue;
    }
    const at = (u: number, v: number) => {
      const p = c.project(u, v);
      return terrainHeight(p.x, p.z);
    };
    // Pattern of a two-bay notice board. No names or notices.
    c.base = at(-3.84, -1.66);
    c.box(-3.84, 1.12, -1.66, 1.93, 2.45, 0.2, "#494e49");
    c.box(-3.84, 2.36, -1.66, 2.14, 0.116, 0.67, "#6c7168");
    for (const x of [-4.286, -3.394]) c.box(x, 1.26, -1.542, 0.842, 1.5, 0.046, "#dad9c8");
    c.solid(-3.84, -1.66, 1.93, 0.26, 2.42);

    paving.box(0, 0.027, -4.21, 5.54, 0.058, 8.5, "#af9f88");
    paving.box(0, 0.026, 1.8, 6.32, 0.049, 3.57, "#a79d8e");
    // Turn toward the fall line at the upper edge of the forecourt.
    // A straight continuation of the gate axis buries one edge and
    // leaves the opposite corner too high to step onto.
    const toe = c.project(0, -8.25);
    c.place(toe.x, toe.z, c.axis + 0.18);
    const width = 2.14,
      count = 28,
      run = 0.35;
    const top = at(0, -run * count) + 0.08;
    const foot = at(0, 0) + 0.061;
    const rise = (top - foot) / count;
    c.base = foot;
    walks(c).flight(c, 0, 0, width, run, count, top, rise);
    for (let j = 0; j < count; j++) {
      const v = -run * (j + 0.5),
        y = (j + 1) * rise;
      c.box(0, y - 0.32, v, width, 0.64, run + 0.001, "#aa957a");
      c.box(0, y - 0.018, v + 0.15, width, 0.039, 0.064, "#e1d1b7");
      for (const side of [-1, 1])
        c.box(side * 1.17, y - 0.29, v, 0.207, 0.96, run + 0.002, "#d0cabc");
    }
  }
}

// The two historic views of the west gable show a pale wall, a dark
// number plate, and a paved apron curving back to the second gate.
// Keep these shallow finishes on the existing wall and out of the roof map.
function lingyunSix(c: Campus, paving: GradedPaving) {
  const split = Math.atan2(-6.4, -1.5);
  c.place(-332.05, -395.7, split);
  c.base = terrainHeight(-332.05, -395.7);
  c.box(0, 1.97, 0.235, 6.66, 6.19, 0.088, "#e9e6d9");
  for (const height of [1.24, 1.69]) c.box(0, height, 0.287, 6.63, 0.029, 0.02, "#b8b2a4");
  c.box(2.58, 2.15, 0.307, 0.92, 0.389, 0.041, "#e4e1da");
  c.sign("凌云6", 2.58, 2.15, 0.332, 0.862, 0.346, "#33476b", "#fffdeb");
  c.box(2.11, 0.45, 0.302, 1.21, 1.31, 0.037, "#94a19e");
  for (let j = -4; j <= 4; j++) c.box(2.11 + j * 0.13, 0.45, 0.331, 0.022, 1.31, 0.022, "#566965");

  paving.polygon(
    [
      [-345.57, -382.04],
      [-340.77, -381.11],
      [-335.67, -381.43],
      [-334.62, -386.9],
      [-335.72, -390.17],
      [-335.31, -396.45],
      [-336.78, -399.37],
      [-341.39, -401.02],
    ],
    0.032,
    "#b7b0a1",
  );
  // The upper branch has a red and ochre paved shoulder on the
  // downhill side. Align the gutter separately to the stone wall.
  c.place(-342.96, -416.43, Math.atan2(23.79, 5.64));
  paving.box(0, 0.027, 1.59, 24.36, 0.058, 2.86, "#ae8870");
  for (let n = 0; n < 24; n++) {
    const u = n * 1.01 - 11.62;
    for (let row = 0; row < 3; row++)
      if ((n + row) % 2 === 0)
        paving.box(u, 0.058, 0.65 + row * 0.95, 0.984, 0.009, 0.923, "#c5a26f");
  }
  paving.box(0, 0.086, 3.03, 24.39, 0.083, 0.173, "#b2a897");
  paving.box(0, 0.004, 9.36, 24.1, 0.048, 0.67, "#8d8b7e");
  for (const u of [-8.09, 6.31]) {
    const p = c.project(u, 2.58);
    c.base = terrainHeight(p.x, p.z);
    c.support(u, 2.18, 2.58, 0.089, 4.38, 0.089, "#393e38", 0, post);
    branch(c, u, 4.22, 2.58, 0, 0.14, -0.63, 0.058, "#444844");
    c.add(ridge, u, 4.25, 1.92, 0.21, 0.123, 0.21, "#4b534e");
    c.add(ridge, u, 4.16, 1.92, 0.175, 0.079, 0.175, "#ede2c1");
  }
}

// June 2025. The paving turns just before the rising section of
// masonry. Keep benches in front of the wire and bamboo behind it.
function lingyunOne(c: Campus, paving: GradedPaving) {
  const { x, z, yaw } = lingyunApron;
  c.place(x, z, yaw);
  paving.polygon(apronOutline, 0.035, "#a59d8d");
  if (c.high) (c.scene.userData.pavedAreas ??= []).push(apronOutline);
  paving.box(40.88, 0.04, 2.52, 19.2, 0.025, 4.86, "#b97d72");
  paving.box(41.45, 0.051, 4.76, 17.84, 0.012, 0.077, "#e1d9c6");
  for (let i = 0; i <= 8; i++) {
    const u = 32.53 + i * 2.23;
    paving.box(u, 0.051, 3.04, 0.066, 0.012, 3.42, "#e6d5be");
    if (i % 2 === 1) {
      // Stainless drying frames on the red strip, short of the lane.
      c.base = terrainHeight(...apronPoint(u, 2.94));
      for (const side of [-1, 1]) {
        c.add(post, u, 0.94, 2.94 + side * 1.39, 0.026, 1.875, 0.026, "#9b9c97");
        c.box(u, 0.102, 2.94 + side * 1.39, 0.52, 0.051, 0.071, "#828b8e");
      }
      c.box(u, 1.865, 2.94, 0.049, 0.05, 2.84, "#cdd2cf");
      c.solid(u, 2.94, 0.236, 2.87, 1.91);
    }
  }
  for (let i = 0; i < 7; i++) {
    const u = 23.48 + 2.45 * i;
    c.base = terrainHeight(...apronPoint(u, 10.79));
    c.box(u, 0.437, 10.79, 2.33, 0.118, 0.462, i % 3 ? "#aaa68d" : "#a39e86");
    for (const side of [-1, 1])
      c.support(u + side * 0.86, 0.187, 10.79, 0.158, 0.42, 0.389, "#908c73");
    c.solid(u, 10.79, 2.35, 0.457, 0.5);
  }
  // Vary the inclination within each clump without consuming the
  // random stream used by the rest of the landscape.
  for (let i = 0; i < 13; i++) {
    const u = i < 9 ? 27 + 3.46 * i : 55.96 + 0.54 * Math.sin(i * 3.5),
      v = i < 9 ? 13.3 + 1.12 * Math.sin(i * 1.7) : 10.74 - (i - 9) * 2.86;
    c.base = terrainHeight(...apronPoint(u, v));
    const shade = i % 3 === 0 ? "#5e8043" : "#50713d";
    const height = 5.6 + 1.47 * Math.sin(i * 2.73);
    for (let j = -2; j <= 2; j++) {
      const lean = j * 0.582,
        length = height - 0.55 * Math.cos(i + j);
      branch(
        c,
        u + j * 0.154,
        -0.31,
        v + 0.18 * Math.sin(j),
        lean,
        length,
        0.092 * j,
        0.042,
        j % 2 ? "#87935b" : "#6b814b",
      );
      if (c.high || j % 2 === 0)
        c.add(canopy, u + lean, length - 0.51, v, 3.98, 4.47, 1, shade, 1.26 * j + i);
    }
    for (let j = 0; j < 3; j++)
      c.add(canopy, u, 0.94, v - 0.18, 4.38, 2.47, 1, "#5e7742", i + 1.12 * j);
  }
}

// The 2021 university photo shows painted bays and a tree row along
// the building. These small clusters leave the centre and porches clear.
export function lingyunCourt(c: Campus) {
  const { ox, oz, axis, lot, base, rooftop, finishKey } = c;
  c.lot = "";
  c.rooftop = false;
  c.finishKey = "";
  const paving = new GradedPaving(c);
  const first = c.game.obstacles.length;
  lingyunFronts(c);
  lingyunEntries(c, paving);
  lingyunSix(c, paving);
  lingyunOne(c, paving);
  c.markMovedObstacles(first);
  c.place(cycleCourt.x, cycleCourt.z, cycleCourt.yaw);
  c.game.areas.push({
    name: "凌云十号停车场",
    en: "Lingyun 10 Cycle Park",
    outline: cycleCourtOutline,
    color: "#bdae91",
  });
  paving.box(0, 0.006, 0, cycleCourt.width, 0.052, cycleCourt.depth, "#b0a48e");
  for (const side of [-1, 1]) {
    paving.box(0, 0.046, side * 5.16, 38, 0.014, 0.086, "#f1eedf");
    for (let j = 0; j <= 10; j++)
      paving.box((j - 5) * 3.79, 0.046, side * 6.73, 0.084, 0.014, 3.04, "#f1eedf");
  }
  // The pedestrian and cycle strips run between the dark fence and
  // the climbing road. Their widths and the two returns are estimates.
  paving.box(21.6, 0.006, 0, 3, 0.052, 17.72, "#b0a48e");
  paving.box(24.02, 0.006, -0.08, 1.84, 0.052, 17.88, "#c2a489");
  paving.box(26.08, 0.006, -0.08, 2.28, 0.052, 17.88, "#8a948d");
  paving.box(24.94, 0.044, -0.08, 0.094, 0.036, 17.88, "#ded7c8");
  for (let i = 0; i < 11; i++)
    paving.box(24.02, 0.041, i * 1.6 - 8.08, 1.73, 0.012, 0.049, "#9a826c");
  paving.finish();
  for (const u of [-14.8, -8.2, -1.5, 4.2, 16.4]) {
    const z = -9.93,
      p = c.project(u, z);
    const size = 1.21 + 0.11 * Math.sin(u);
    c.base = terrainHeight(p.x, p.z);
    c.solid(u, z, 0.34, 0.34, 4.3, true);
    c.support(u, 2, z, 0.136, 4.14, 0.136, "#5f5041", 0, post);
    c.crown(u, z, size, 4.12);
  }
  const colours = ["#468989", "#a64e47", "#39414b", "#ded6c5", "#626873"];
  for (const [x, side, count] of [
    [-17.9, 1, 7],
    [-16.2, -1, 4],
    [-7.1, -1, 5],
    [-4.8, 1, 6],
    [2.65, -1, 3],
    [12.5, 1, 6],
  ] as const) {
    for (let j = 0; j < count; j++) {
      c.place(cycleCourt.x, cycleCourt.z, cycleCourt.yaw);
      const u = x + j * 0.992;
      const p = c.project(u, side * (6.87 + Math.cos(u * 3.1) * 0.24));
      c.place(p.x, p.z, cycleCourt.yaw + (side * Math.PI) / 2 + 0.16 * Math.sin(u * 3.27));
      cycle(c, colours[(Math.floor(u + 20) + j) % colours.length]!);
    }
  }
  c.place(ox, oz, axis);
  c.lot = lot;
  c.base = base;
  c.rooftop = rooftop;
  c.finishKey = finishKey;
}
