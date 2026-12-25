// Section widths, camber and slopes read back from the 011 white study.
// Positive z points to the gate. These dimensions are estimates.
import type { AddSolid } from "./hills";
import layout from "../../../data/survey/library-approach.json";

export const { rows, lanes, segments } = layout;
export const planter = layout.pot as [number, number, number];
export type Section = (typeof rows)[number];
export const end = (p: Section) => p.z - p.bow;

// Match the straight chords, including the noses of the steps themselves.
// Using a parabola here would lift a player one tread too soon at each join.
function front(p: Section, x: number) {
  const f = (x * segments * 0.5) / p.x,
    i = Math.floor(f);
  return p.z - (4 * p.bow * (i * i + (2 * i + 1) * (f - i))) / (segments * segments);
}
export function plaza(x: number, z: number) {
  x = Math.abs(x);
  if (x > 39.38 || z > rows[0]!.z || z < -0.65) return 0;
  if (x > 21 && z <= end(rows[0]!)) {
    for (let i = 1; i < rows.length; i++) {
      const b = rows[i]!,
        back = end(b);
      if (z < back) continue;
      const a = rows[i - 1]!,
        f = (end(a) - z) / (end(a) - back);
      const d = x - a.x - (b.x - a.x) * f;
      if (d >= 0) return d <= lanes ? a.slope + f * (b.slope - a.slope) : 0;
      break;
    }
  }
  for (let i = 17; i >= 0; i--) {
    const p = rows[i]!;
    if (z <= p.z && x <= p.x && z <= front(p, x)) return p.level;
  }
  return 0;
}

export function approachSolids(add: AddSolid) {
  const [cx, cz, r] = planter;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 20; i++) {
      const theta = (i * Math.PI) / 10;
      add(
        cx * s + (r + 0.1) * 0.5 * Math.sin(theta),
        cz + (r + 0.1) * 0.5 * Math.cos(theta),
        0.75,
        r + 0.1,
        4.56,
        0,
        theta,
      );
    }
    for (let i = 0; i + 1 < rows.length; i++) {
      const a = rows[i]!,
        b = rows[i + 1]!;
      const m = (a.x + b.x) * 0.5,
        z = (end(a) + end(b)) * 0.5;
      const dx = s * (b.x - a.x),
        dz = end(b) - end(a);
      const length = Math.hypot(dx, dz);
      function wall(offset: number, width: number, h: number) {
        add(s * (m + offset), z, width, length + 0.025, h, 0, Math.atan2(dx, dz));
      }
      wall(lanes - 0.17, 0.438, b.slope + 0.92);
      if (i === rows.length - 2) continue;
      wall(0.132, 0.325, Math.max(a.level, b.slope) + 0.28);
      if (i < 18) {
        // Boxes partition each broad trapezoidal planter in the same
        // horizontal strips as the mesh. Allow no way through its end.
        add(
          s * (m - 2.148),
          z,
          4.34 + Math.abs(dx),
          -dz + 0.009,
          0.51 * (1 + Math.floor(i / 3)) + 0.946,
        );
      }
    }
  }
}
