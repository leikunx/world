import { TorusGeometry } from "three";
import { post, ridge, type Campus } from "./campus";
import { branch } from "./postcard-garden";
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

// The 2021 university photo shows painted bays and a tree row along
// the building. These small clusters leave the centre and porches clear.
export function lingyunCourt(c: Campus) {
  const { ox, oz, axis, lot, base, rooftop, finishKey } = c;
  c.lot = "";
  c.rooftop = false;
  c.finishKey = "";
  c.place(cycleCourt.x, cycleCourt.z, cycleCourt.yaw);
  c.game.areas.push({
    name: "凌云十号停车场",
    en: "Lingyun 10 Cycle Park",
    outline: cycleCourtOutline,
    color: "#bdae91",
  });
  const paving = new GradedPaving(c);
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
