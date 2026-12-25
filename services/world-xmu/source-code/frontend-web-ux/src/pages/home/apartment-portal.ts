import { enamel, painted } from "./apartment-details";
import { CylinderGeometry, ExtrudeGeometry, Shape } from "three";
import { apartmentHall } from "./east-plan";
import type { Elevation, WallPen } from "./wall-geometry";

// The lintel is behind the arch. The two faces of the white surround
// share the same spring line as its uprights, leaving a real opening.
const molding = new Shape();
molding.absarc(0, 0, 4.31, 0, Math.PI, false);
molding.absarc(0, 0, 3.68, Math.PI, 0, true);
molding.closePath();
const arch = new ExtrudeGeometry(molding, {
  depth: 0.61,
  steps: 1,
  curveSegments: 24,
  bevelEnabled: false,
});
const drum = new CylinderGeometry(1, 1, 1, 40);
arch.userData.finish = drum.userData.finish = enamel;
const white = "#f6f6ef",
  frame = "#acbdb2",
  glass = "#28594d",
  clay = "#be6654";
const spring = 4.9;
export const apartmentLettering = { y: 21.68, z: 0.123, w: 11.86, h: 2.07 } as const;

// 039 resolves the narrow vertical windows and four top bays. The wider
// 258 shows the centre is hollow for three floors. The room depths, rear
// wall and absolute levels are estimates. The front skin ends at -3.13,
// just before the classroom colonnade. Upper slabs return over its roof.
// Do not extend ground-level supports into the cross passage.
export function twinPortal(c: WallPen, heightAt: Elevation) {
  const { x, z, yaw } = apartmentHall;
  c.place(x, z, yaw);
  c.base = heightAt(x, z);
  c.rooftop = false;
  function window(u: number, y: number, v: number, w: number, h: number, panes = 2) {
    painted(c, u, y, v, w, h, 0.105, glass);
    for (let i = 0; i <= panes; i++)
      painted(c, u + w * (i / panes - 0.5), y, v + 0.071, 0.052, h + 0.044, 0.068, frame);
    painted(c, u, y + h * 0.254, v + 0.079, w, 0.058, 0.063, frame);
    painted(c, u, y - h / 2, v + 0.062, w + 0.11, 0.088, 0.21, white);
  }
  // Top storey above the recess, not a row of windows on each floor.
  painted(c, 0, 18.36, -6.96, 12.66, 4.18, 14.02, white);
  for (const u of [-4.38, -1.46, 1.46, 4.38]) window(u, 18.38, 0.097, 1.46, 1.97);
  c.rooftop = true;
  painted(c, 0, 20.51, -6.96, 12.79, 0.19, 14.11, white);
  c.rooftop = false;
  // 4.8 m clear passage. Recessed glass at the far end of each landing.
  painted(c, 0, 9.98, -3.493, 4.8, 12.83, 0.874, "#d7d7cb");
  painted(c, 0, 3.96, -1.12, 7.6, 0.81, 3.96, white);
  c.add(arch, 0, spring, 0.53, 1, 1, 1, white);
  for (const side of [-1, 1]) {
    c.support(side * 4.36, 8.13, -2.025, 3.92, 16.28, 2.21, white);
    painted(c, side * 4.36, 12.42, -8.545, 3.92, 7.68, 10.83, white);
    c.solid(side * 4.36, -2.025, 3.92, 2.21, 20.6, true);
    c.support(side * 5.01, 8.16, -0.35, 2.63, 16.32, 1.26, white);
    c.solid(side * 5.01, -0.35, 2.63, 1.26, 16.32, true);
    c.support(side * 3.995, spring / 2, 0.835, 0.63, spring, 0.61, white);
    c.solid(side * 3.995, 0.835, 0.63, 0.61, spring, true);
    c.support(side * 3.05, 2.18, -0.11, 1.32, 4.36, 1.92, white);
    c.solid(side * 3.05, -0.11, 1.32, 1.92, 4.36, true);
    for (let i = 0; i < 3; i++)
      painted(c, side * 1.24, 3.518, -0.77 - i * 1.27, 0.35, 0.064, 0.89, "#fff4cf");
  }
  // The two towers extend above the roof; three short galleries return
  // from each wing behind them. Keep the red aprons below the railings.
  for (const y of [4.25, 8.26, 12.27]) {
    window(0, y + 1.93, -3.011, 4.3, 2.81, 6);
    painted(c, 0, y - 0.1, -2.07, 7.52, 0.27, 2.4, white);
    painted(c, 0, y + 0.12, -0.94, 7.51, 0.62, 0.19, y === 4.25 ? white : clay);
    for (const h of [0.57, 0.85, 1.16]) painted(c, 0, y + h, -0.95, 7.67, 0.054, 0.068, "#556361");
    for (let j = -5; j <= 5; j++) painted(c, j * 0.67, y + 0.81, -0.978, 0.044, 0.85, 0.071, frame);
  }
  for (const side of [-1, 1]) {
    c.support(side * 12.89, 8.1, -3.035, 13.14, 16.24, 0.19, "#e9e7dc");
    c.solid(side * 12.89, -3.035, 13.14, 0.19, 16.24, true);
    painted(c, side * 12.89, 12.42, -8.545, 13.14, 7.64, 10.83, "#e9e7dc");
    for (const v of [-6.15, -9.45, -12.75]) {
      painted(c, side * 19.49, 14.57, v, 0.12, 2.19, 2.28, glass);
      for (const dz of [-1.13, 0, 1.13])
        painted(c, side * 19.58, 14.57, v + dz, 0.09, 2.26, 0.063, frame);
      painted(c, side * 19.59, 15.19, v, 0.09, 0.06, 2.31, frame);
    }
    c.rooftop = true;
    painted(c, side * 12.89, 16.25, -8.49, 13.28, 0.25, 11.15, white);
    c.rooftop = false;
    painted(c, side * 7.38, 18.03, -2.07, 2.12, 3.97, 1.82, white);
    window(side * 7.39, 18.05, -1.123, 1.85, 3.54, 3);
    for (const y of [4.25, 8.26, 12.27, 16.28]) {
      c.rooftop = y === 16.28;
      // Split at the drum for two independently landable slabs.
      for (const u of [9.56, 16.18]) painted(c, side * u, y - 0.16, -1.89, 6.62, 0.31, 2.61, white);
      c.rooftop = false;
      for (const u of [7.42, 14.55, 17.61])
        window(side * u, y - 2, -2.892, u === 7.42 ? 1.92 : 2.29, 2.65, 3);
      painted(c, side * 12.86, y - 0.06, -0.58, 13.21, 0.65, 0.22, y === 16.28 ? white : clay);
      if (y === 16.28) continue;
      for (const h of [0.41, 0.67, 0.95])
        painted(c, side * 12.86, y + h, -0.55, 13.17, 0.061, 0.066, "#535e5f");
      for (let i = 0; i < 18; i++)
        painted(c, side * (6.57 + 0.744 * i), y + 0.59, -0.55, 0.054, 0.74, 0.06, frame);
    }
    for (const u of [13.08, 16.25, 19.34]) {
      c.support(side * u, 8.17, -0.549, 0.35, 16.4, 0.4, white);
      c.solid(side * u, -0.549, 0.35, 0.4, 16.4, true);
    }
    c.solid(side * 12.87, -1.89, 13.24, 2.61, 16.46, true);
    c.support(side * 12.87, 2.09, -1.8, 13.24, 4.15, 2.24, "#cecbbd");
    for (const u of [14.65, 17.75]) window(side * u, 2.2, -0.622, 2.58, 2.83, 4);
    // Open pergola visible on the right only. No evidence of a left twin.
    if (side > 0) {
      for (const v of [-2.55, -0.96]) {
        painted(c, 13.72, 19, v, 6.55, 0.43, 0.35, white);
        painted(c, 16.68, 17.59, v, 0.41, 2.63, 0.35, white);
      }
      painted(c, 16.68, 19, -1.76, 0.41, 0.43, 1.95, white);
      for (const h of [0.38, 0.63, 0.9])
        painted(c, 14.29, 16.56 + h, -0.79, 4.56, 0.048, 0.06, "#444e4f");
    }
    const centre = 10.7 * side;
    c.support(centre, 11.47, 0, 2.59, 23.34, 2.59, white, 0, drum);
    c.rooftop = true;
    c.add(drum, centre, 23.15, 0, 2.62, 0.144, 2.62, "#e3e1d9");
    c.rooftop = false;
    c.solid(centre, 0, 5.18, 5.18, 23.24, true);
    for (let j = 1; j <= 4; j++) c.add(drum, centre, 4.02 * j, 0, 2.605, 0.034, 2.605, "#aaa99e");
    painted(c, centre, 17.04, 2.565, 1.03, 4.57, 0.116, "#133931");
    for (let j = 0; j <= 5; j++)
      painted(c, centre, 14.78 + 0.902 * j, 2.628, 1.05, 0.054, 0.077, frame);
    painted(c, centre, 17.04, 2.629, 0.042, 4.57, 0.072, "#286352");
  }
  for (const u of [-5.31, -3.16, -1.22, 0.71, 2.69, 4.74, 5.82])
    painted(c, u, 21.54, -0.029, 0.042, 2.06, 0.052, "#565a5f");
  for (const y of [20.92, 21.39, 21.91, 22.29])
    painted(c, 0, y, 0.003, 11.64, 0.036, 0.05, "#626267");
}
