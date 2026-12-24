import { BoxGeometry, CylinderGeometry, TorusGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { distantShapes } from "./detail-shapes";
import { eastAlley, terraceFlights } from "./residence-lines";
import type { Elevation, WallPen } from "./wall-geometry";

// On 06 and 07 the concrete panels stop short of one another. Keep the
// slots open all the way through the parapet, including in the orbit view.
const lintel = new CylinderGeometry(0.025, 0.025, 0.76, 8)
  .rotateZ(Math.PI / 2)
  .translate(0, 0.202, 0);
const returnRail = mergeGeometries([
  lintel,
  ...[-1, 1].flatMap((side) => [
    new CylinderGeometry(0.025, 0.025, 0.153, 8).translate(side * 0.411, 0.076, 0),
    new TorusGeometry(0.031, 0.0125, 6, 6, Math.PI / 2)
      .scale(1, 1.61, 2)
      .rotateY(side < 0 ? Math.PI : 0)
      .translate(side * 0.38, 0.152, 0),
  ]),
]);
distantShapes.set(returnRail, new BoxGeometry(0.83, 0.046, 0.05).translate(0, 0.2, 0));

export function terraceCoping(c: WallPen, x: number, width: number, y: number) {
  const stone = "#b4a997";
  const gap = Math.min(0.164, width * 0.12);
  const face = width - gap;
  c.box(x, y + 0.074, 0, width + 0.018, 0.15, 0.684, "#928875");
  c.box(x, y + 0.37, 0, face, 0.46, 0.399, "#9f9586");
  for (const side of [-1, 1]) {
    c.box(x + ((face - 0.079) / 2) * side, y + 0.367, 0, 0.08, 0.46, 0.46, stone);
  }
  c.box(x, y + 0.605, 0, face + 0.012, 0.084, 0.469, stone);
  c.add(returnRail, x, y + 0.644, 0, face, 1, 1, "#795c4c");
}

// The green mesh above 05 is distinct from the slotted concrete return
// across the junction. Reuse a single welded panel between posts.
const edges = [0.07, 1.035].map((y) => new BoxGeometry(1, 0.03, 0.036).translate(0, y, 0));
export const greenMesh = mergeGeometries([
  ...edges,
  ...Array.from({ length: 20 }, (_, i) =>
    new BoxGeometry(0.005, 1, 0.014).translate((i - 9.5) / 20, 0.55, 0),
  ),
  ...Array.from({ length: 7 }, (_, i) =>
    new BoxGeometry(1, 0.012, 0.014).translate(0, 0.187 + 0.121 * i, 0.009),
  ),
]);
distantShapes.set(greenMesh, mergeGeometries(edges));

// Register the same step schedule in the walk. The older orbit terrain
// has its own elevations. Start each flight at its local pavement.
export function terraceSteps(c: WallPen, ground: Elevation) {
  for (const flight of terraceFlights) {
    const { x, z, width, count, rise, run, landing } = flight;
    c.place(x, z, 0);
    const foot = ground(x, z + landing + count * run);
    c.base = foot;
    const top = count * rise;
    const stoneWidth = flight === eastAlley ? width + 0.3 : width;
    c.support(0, (top - 0.2) / 2, landing / 2, stoneWidth, top + 0.2, landing, "#ac9d85");
    for (let i = 0; i < count; i++) {
      const height = top - i * rise;
      const v = landing + (i + 0.5) * run;
      c.support(0, (height - 0.2) / 2, v, stoneWidth, height + 0.2, run + 0.002, "#a39684");
      c.box(0, height - 0.027, v + run / 2 - 0.045, stoneWidth, 0.056, 0.097, "#d8cfba");
    }
    if (flight === eastAlley) {
      // Narrow centre strip for wheels, with a grab rail on each stone cheek.
      const length = run * count,
        span = Math.hypot(length, top),
        pitch = Math.atan2(top, length);
      const mid = landing + length / 2;
      c.box(0, top / 2 + rise / 2 - 0.045, mid + run / 2, 0.31, 0.11, span, "#c2b59b", 0, 0, pitch);
      for (const side of [-1, 1]) {
        const u = side * (width / 2 - 0.13);
        c.box(u, top / 2 + 0.85, mid, 0.046, 0.048, span + 0.08, "#898985", 0, 0, pitch);
        // Turn down at the foot of each rail. The upper brackets enter
        // the masonry where the side walls turn up the flight.
        c.box(u, 0.48, landing + length - 0.035, 0.046, 0.763, 0.048, "#898985");
        for (const n of [0.35, 0.6, 0.88]) {
          c.box(
            u + side * 0.13,
            top * n + 0.84,
            landing + length * (1 - n),
            0.291,
            0.035,
            0.04,
            "#74716c",
          );
        }
      }
    }
  }
}
