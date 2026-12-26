import { disk } from "../campus";
import { ivory, level, trim, type Site } from "./frame";
import { hallVent, hallOval } from "./terrace-plan";

// The two projections on the performance wing are distinct from A's white
// tower. Their footprints and cladding come from the west aerial at 10.4 s.
export function hallDrums(s: Site) {
  const { x, z, r, top } = hallVent;
  const bottom = level(3) - 0.05;
  s.column(x, z, r, bottom, top - 0.06, "#a45946", false);
  // The inset grille and narrow parapet refer to a stair/service enclosure.
  // Only the solid lid carries the player's weight when coming down by cloud.
  s.c.rooftop = true;
  s.c.add(disk, x, top - 0.029, z, r, 0.058, r, "#575858");
  const o = hallOval;
  s.c.add(disk, o.x, o.top - 0.037, o.z, o.rx, 0.074, o.rz, "#96948b", o.angle);
  s.c.rooftop = false;
  const ribs = 36;
  for (let i = 0; i < ribs; i++) {
    const a = (i * Math.PI * 2) / ribs;
    s.box(
      x + (r - 0.05) * Math.sin(a),
      z + (r - 0.05) * Math.cos(a),
      r * 0.176,
      0.129,
      top - 0.087,
      top + 0.27,
      "#924432",
      a,
    );
  }
  for (let j = 0; j <= 12; j++) {
    const u = (j - 6) * 0.484;
    s.box(x + u, z, 0.044, 2 * Math.sqrt((r - 0.17) ** 2 - u * u), top + 0.003, top + 0.051, trim);
  }
  s.c.add(disk, o.x, (o.top + bottom) / 2, o.z, o.rx, o.top - bottom, o.rz, ivory, o.angle);
  for (const v of [-0.44, 0.44]) {
    const x0 = o.x - Math.cos(o.angle) * (o.rx - 0.02) + Math.sin(o.angle) * v;
    const z0 = o.z + Math.sin(o.angle) * (o.rx - 0.02) + Math.cos(o.angle) * v;
    s.box(x0, z0, 0.128, 0.47, o.top - 1.92, o.top - 0.88, "#314453", o.angle);
    s.box(x0 - 0.043, z0, 0.162, 0.51, o.top - 1.98, o.top - 1.92, trim, o.angle);
  }
}
