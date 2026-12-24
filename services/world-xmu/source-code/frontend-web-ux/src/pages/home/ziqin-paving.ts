import { type Campus, post, disk } from "./campus";
import { canopy } from "./plants";
import { GradedPaving } from "./graded-paving";
import { studentCentre } from "./hall-shell";

// The grey paving ends at the two roads, not at the entrance stairs.
// Photograph 085 shows a line of slim, whitewashed trees and circular
// courses in the square. The spacings below are visual estimates.
export function studentForecourt(c: Campus) {
  const { ox, oz, axis, base, rooftop } = c;
  const [x, z, heading] = studentCentre.frame as [number, number, number, number];
  c.place(x, z, heading);
  c.base = undefined;
  c.rooftop = false;
  const stone = new GradedPaving(c);
  const point = (u: number, v: number): [number, number] => {
    const p = c.project(u, v);
    return [p.x, p.z];
  };
  stone.box(-1.96, 0.014, 18.55, 47.35, 0.038, 14.21, "#bdb3a6", true);
  stone.box(21.67, 0.017, 5.26, 4.39, 0.036, 36.48, "#bfb8a9", true);
  stone.box(10.62, 0.015, 7.13, 18.4, 0.037, 9.18, "#b9b1a5", true);
  for (const v of [16.45, 19.37, 25.54]) stone.box(-2, 0.035, v, 47.25, 0.011, 0.16, "#897e72");
  for (const u of [-20.51, -10.61, -0.71, 9.19]) {
    for (const radius of [0.42, 1.44, 3.01, 3.19]) {
      const at = (n: number, r: number) =>
        point(u + Math.sin((n * Math.PI) / 20) * r, 22.49 + Math.cos((n * Math.PI) / 20) * r);
      for (let i = 0; i < 40; i++)
        stone.quad(
          [at(i, radius), at(i, radius + 0.08), at(i + 1, radius + 0.08), at(i + 1, radius)],
          0.046,
          0,
          "#736d65",
        );
    }
  }
  stone.finish();
  const start = c.game.obstacles.length;
  for (const [i, u] of [-23.89, -18.67, -13.81, -10.46, -5.82, -1.55, 3.79].entries()) {
    const v = 18.27 + 0.64 * Math.sin(i * 4.7);
    const p = c.project(u, v);
    if (c.game.solid(p.x, p.z, 0.52)) continue;
    const height = 14.94 + Math.sin(i * 2.29) * 2.08;
    c.add(disk, u, 0.043, v, 0.695, 0.038, 0.695, "#7b6d56");
    c.add(disk, u, 0.069, v, 0.605, 0.031, 0.605, "#544635");
    c.add(post, u, height * 0.5, v, 0.199, height, 0.199, "#92867a");
    c.add(post, u, 0.694, v, 0.213, 1.31, 0.213, "#efebe1");
    c.solid(u, v, 0.39, 0.39, height);
    // Tall, open branches like those crossing the roof edge in 085. The
    // dense rounded crowns of the avenue would join up into a single hedge.
    for (let j = 0; j < 7; j++) {
      const az = 2.4 * j + 1.86 * i;
      const len = 1.05 + 0.83 * Math.sin(i + j * 4.1);
      const dx = len * Math.sin(az),
        dz = len * Math.cos(az);
      const root = height * (0.58 + j * 0.064);
      const rise = 3.06 + 0.8 * Math.cos(az * 2);
      c.add(
        post,
        u + dx / 2,
        root + rise / 2,
        v + dz / 2,
        0.064,
        Math.hypot(len, rise),
        0.064,
        "#8d7d6e",
        az,
        0,
        Math.atan2(len, rise),
      );
      const tint = ["#9ba283", "#a3b290", "#82936d", "#71916d"][j % 4]!;
      for (const face of [-1, 0, 1]) {
        c.add(
          canopy,
          u + dx,
          root + rise + face * 0.16,
          v + dz,
          2.21 + 0.39 * Math.sin(az + face),
          2.11 + 0.67 * Math.cos(az),
          1,
          tint,
          az + face * 1.05,
          0.42 * face,
          0.66 * Math.sin(az * 4),
        );
      }
    }
  }
  c.markMovedObstacles(start);
  c.base = base;
  c.rooftop = rooftop;
  c.place(ox, oz, axis);
}
