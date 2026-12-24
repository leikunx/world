import type { Campus } from "./campus";
import { type Member, drawShell, auditorium, studentCentre } from "./hall-shell";
import { walks } from "./walk-surfaces";

// Rotate a local rectangle about its own centre. Passing (x,z) to the
// rotated frame again would rotate the position as well as the wall.
export function assembleHall(
  c: Campus,
  plan: typeof auditorium | typeof studentCentre,
  datum: number,
) {
  const surface = walks(c);
  const obstacle = c.game.obstacles.length;
  function register({ mode, x, z, top, width, depth, height, angle, sides, pitch }: Member) {
    const { ox, oz, axis } = c;
    const centre = c.project(x, z);
    c.place(centre.x, centre.z, axis + angle);
    const y = datum + top;
    if (mode === "wall") {
      if (sides) {
        const outline = Array.from({ length: sides }, (_, i) => {
          const a = (i * 2 * Math.PI) / sides;
          const p = c.project(width * 0.5 * Math.cos(a), depth * 0.5 * Math.sin(a));
          return [p.x, p.z] as [number, number];
        });
        c.game.obstacles.push({
          ...centre,
          w: Math.max(width, depth),
          d: Math.max(width, depth),
          height: top + 2,
          outline,
          wallTop: y,
        });
      } else c.solid(0, 0, width, depth, top + 2, true, y);
    } else if (mode === "oval") {
      surface.oval(c, 0, 0, width / 2, depth / 2, y);
    } else if (mode === "floor0" || mode === "floor1" || mode === "floor2" || mode === "stair2") {
      surface.landing(c, 0, 0, width, depth, y, mode === "floor0" ? 0 : mode === "floor1" ? 1 : 2);
    } else if (mode === "rake") {
      const [front, rear, drop] = auditorium.rake as [number, number, number];
      c.place(ox, oz, axis);
      surface.slope(c, 0, -front, width, rear - front, datum, drop, 1);
    } else if (mode === "barrier" || mode === "lintel") {
      surface.wall(c, 0, 0, width, depth, y - height, y);
    } else if (mode === "rail") {
      // A single tall bounding box would close the aisle below the railing.
      const n = Math.ceil(depth / 0.28);
      const span = depth * Math.cos(pitch);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n - 0.5;
        const h = y + depth * Math.sin(pitch) * t;
        surface.wall(c, 0, -t * span, width, span / n, h - height, h + 0.06);
      }
    }
    c.place(ox, oz, axis);
  }
  drawShell(c, plan, datum, register);
  c.markMovedObstacles(obstacle);
}
