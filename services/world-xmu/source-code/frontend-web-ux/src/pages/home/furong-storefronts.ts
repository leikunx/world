import type { Campus } from "./campus";
import { furongStorefronts } from "./furong-storefront-plan";
import { GradedPaving } from "./graded-paving";
import { terrainHeight } from "./relief";

const brick = "#b57560";
const stone = "#d2c8b7";
const jamb = "#444b48";

// A shallow layer in front of the baked storefront wall. Keep collision
// on the front plane so walking ends at the glass on both sides of the turn.
function frontWall(c: Campus, left: number, right: number, color = brick) {
  const x = (left + right) / 2;
  const width = right - left;
  c.box(x, 1.69, -0.085, width, 4.12, 0.15, color);
  c.box(x, 0.1, -0.012, width, 0.19, 0.125, stone);
  c.solid(x, -0.065, width, 0.19, 3.74, true, c.base! + 3.75);
}

function glazedBay(c: Campus, x: number, width: number, door: boolean, tint: string) {
  c.box(x, 1.58, 0, width, 2.92, 0.085, jamb);
  const span = width / 3;
  for (const side of [-1, 0, 1]) {
    c.box(x + side * span, 1.66, 0.05, span - 0.058, 2.69, 0.035, tint);
    if (door && side !== 0) c.box(x + side * 0.16, 1.16, 0.093, 0.045, 0.41, 0.071, "#b6b2a4");
  }
  if (door) c.box(x, 1.6, 0.084, 0.078, 2.78, 0.049, jamb);
  c.box(x, 2.74, 0.076, width, 0.067, 0.065, jamb);
}

function canopy(c: Campus, x: number, width: number, depth: number, cloth: string, hem: string) {
  const slope = 0.16;
  const y = 3.46;
  c.box(x, y - (depth * slope) / 2, depth / 2, width, 0.095, depth, cloth, 0, 0, slope);
  c.box(x, y - depth * slope - 0.085, depth, width, 0.19, 0.065, hem);
  for (const side of [-1, 1]) {
    const edge = x + side * (width / 2 - 0.09);
    c.box(edge, y - 0.145, depth * 0.43, 0.055, 0.043, depth * 0.86, jamb, 0, 0, -0.14);
  }
}

function telecom(c: Campus) {
  frontWall(c, -7.63, 8.05);
  glazedBay(c, 0, 4.05, true, "#364f58");
  glazedBay(c, -4.65, 3.22, false, "#45616a");
  glazedBay(c, 4.66, 3.41, false, "#405862");
  for (const [x, tint] of [
    [-3.0, "#5b9c89"],
    [3.0, "#317c9b"],
    [7.04, "#338497"],
  ] as const) {
    c.box(x, 1.77, 0.054, 0.78, 1.52, 0.07, tint);
    for (const y of [1.34, 1.68, 2.03]) c.box(x, y, 0.095, 0.6, 0.19, 0.013, "#e9eee4");
  }
  c.box(0.21, 3.76, -0.014, 15.68, 0.71, 0.16, "#e2e7e5");
  c.sign("中国电信", 0, 3.78, 0.081, 6.28, 0.57, "transparent", "#1a5084", 0, "p391212-fascia");
  canopy(c, 0, 7.62, 1.18, "#125287", "#22689e");
}

function tea(c: Campus) {
  frontWall(c, -5.3, 6.28, "#ae6d5a");
  glazedBay(c, 0, 2.83, true, "#403d37");
  glazedBay(c, -3.35, 2.73, false, "#53534a");
  glazedBay(c, 3.65, 3.82, false, "#53534a");
  c.box(0.49, 3.75, -0.014, 11.58, 0.72, 0.16, "#8f3930");
  c.box(0.49, 3.43, 0.08, 11.58, 0.063, 0.071, "#c46641");
  c.sign("茶饮店", 0, 3.77, 0.081, 6.38, 0.56, "transparent", "#ffe3ac", 0, "place-405-fascia");
  canopy(c, 0.46, 11.45, 1.66, "#cf7941", "#edaa68");
}

export function furongStorefrontExterior(c: Campus) {
  const { ox, oz, axis, base } = c;
  const [blue, orange] = furongStorefronts;
  c.place(...blue.look, blue.yaw);
  c.base = terrainHeight(...blue.look);
  telecom(c);
  c.place(...orange.look, orange.yaw);
  c.base = terrainHeight(...orange.look);
  tea(c);

  // Seats follow the paving grade beside the windows, leaving the door
  // approach and the continuous route around the outside corner open.
  c.base = undefined;
  for (const x of [-3.51, 3.61]) {
    c.box(x, 0.48, 0.8, 2.52, 0.08, 0.49, "#afa18e");
    for (const side of [-1, 1]) c.box(x + side * 0.99, 0.24, 0.8, 0.18, 0.48, 0.44, "#726e65");
    c.solid(x, 0.8, 2.52, 0.49, 0.53, true);
  }
  c.place(ox, oz, axis);
  c.base = base;
  const paving = new GradedPaving(c);
  paving.box(22.4, 0.038, 32.44, 4.34, 0.042, 18.12, "#a8a494", true);
  paving.box(24.51, 0.057, 32.44, 0.105, 0.015, 18.12, "#c7baa5");
  paving.finish();
}
