import type { Campus } from "./campus";
import { dananFrame, gateHedges, hedge } from "./danan-planting";
import { canopy, flowers } from "./plants";

export function seat(c: Campus, x: number, z: number, r: number) {
  for (const side of [-1, 1]) {
    const a = x + side * 0.85 * Math.cos(r),
      b = z - side * 0.85 * Math.sin(r);
    c.box(a, 0.22, b, 0.081, 0.44, 0.57, "#333b3e", r);
    c.box(a + 0.21 * Math.sin(r), 0.58, b + 0.21 * Math.cos(r), 0.07, 0.68, 0.075, "#393e3f", r);
  }
  for (let i = -2; i < 3; i++) {
    c.box(
      x + 0.096 * i * Math.sin(r),
      0.46,
      z + 0.096 * i * Math.cos(r),
      2.13,
      0.07,
      0.082,
      "#945635",
      r,
    );
    if (i >= 0)
      c.box(
        x + 0.22 * Math.sin(r),
        0.64 + i * 0.12,
        z + 0.22 * Math.cos(r),
        2.13,
        0.11,
        0.053,
        "#884c2e",
        r,
      );
  }
}
export function border(c: Campus, x: number, z: number, n: number, a: number) {
  for (let i = 0; i < n; i++) {
    const u = x + i * hedge.step * Math.cos(a),
      v = z - i * hedge.step * Math.sin(a);
    for (let j = 0; j < 2; j++)
      c.add(
        canopy,
        u,
        hedge.y,
        v,
        hedge.width,
        hedge.height,
        1,
        i % 4 ? "#6a813d" : "#8a9a4f",
        a + j * 1.53,
        hedge.roll,
        hedge.tilt,
      );
    if (i % 6 === 1) c.add(flowers, u, 0.83, v, 1.33, 0.73, 1, "#e88c9d", a);
  }
}
export function gateGardens(c: Campus) {
  c.place(...dananFrame);
  for (const s of [-1, 1]) {
    for (const [x, z, n, yaw] of gateHedges(s)) border(c, x, z, n, yaw);
    for (const z of [-9, -33, 16.8]) {
      c.lamp(s * 6, z, -s);
      const x = s * 7.81;
      seat(c, x, z - 2, Math.PI * 0.5);
      // The rotated boards run along the gate's local Z axis. Cover the
      // projecting feet and recover saves made inside the old open space.
      const width = 0.57,
        length = 2.13;
      c.solid(x, z - 2, width, length, 0.935, true);
      c.game.obstacles.at(-1)!.vehicleBox = {
        dx: Math.sin(c.axis),
        dz: Math.cos(c.axis),
        half: length / 2,
        width: width / 2,
      };
    }
    c.box(s * 5.29, 0.067, 16.7, 0.17, 0.157, 13.9, "#c3b7a9");
    for (let j = 0; j < 14; j++) {
      const x = s * (5.57 + j * 0.4);
      c.box(x, 0.036, 14.25, 0.392, 0.092, 10.56, j % 4 ? "#b2a79b" : "#aba099");
    }
  }
  c.place();
}
