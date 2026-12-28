import { type Campus, post } from "./campus";
import type { GradedPaving } from "./graded-paving";
import { canopy } from "./plants";
import { terrainHeight } from "./relief";

// Photos 04 and 05 show the grey paving widening alongside the driveway.
// The left pocket is larger, with space to stop in front of the planted wall.
// The entire surface stays on the gate side of way 127162237 (v ≈ 9.81).
export function northGatePedestrianPaving(paving: GradedPaving) {
  for (const side of [-1, 1]) {
    const width = side < 0 ? 6.83 : 5.83;
    const edge = 7.12 + width;
    // Short overlaps tuck the wing beneath the main apron, avoiding a
    // coincident surface at the join. Both follow the same terrain triangles.
    paving.box(side * (7.12 + width / 2), 0.038, 6.53, width, 0.06, 5.96, "#bdb7b0", true);
    paving.box(side * (edge - 0.102), 0.041, 6.53, 0.16, 0.062, 5.64, "#a19b92");
    // The lighter pavement connects the forecourt to each wicket without
    // colouring the carriageway or cutting through the planted wall.
    paving.box(side * 5.06, 0.056, 4.48, 1.62, 0.058, 9.24, "#d7cdbd", true);
  }
}

const leftCrown = [
  [2.65, -0.56, 5.17, 4.68, 2.33, "#536e4a"],
  [4.45, -0.78, 5.91, 4.77, 2.97, "#687d55"],
  [5.3, -1.31, 6.72, 3.78, 2.56, "#77906c"],
  [0.98, 2.36, 5.74, 4.22, 2.53, "#668254"],
] as const;
const rightCrown = [
  [2.35, -0.3, 5.47, 4.38, 2.63, "#56754d"],
  [3.54, -1.53, 6.28, 4.06, 2.37, "#718a5b"],
  [4.12, -2.16, 6.67, 3.46, 2.57, "#77946c"],
  [1.06, 1.81, 5.78, 3.76, 2.45, "#688856"],
] as const;

// Extend the established crowns rather than moving mature trunks. The
// twig heights leave the gate heads and red entrance sign fully exposed.
export function extendNorthGateCrown(c: Campus, u: number, v: number) {
  const old = c.base;
  const { x, z } = c.project(u, v);
  c.base = terrainHeight(x, z);
  const side = Math.sign(u);
  const crown = side < 0 ? leftCrown : rightCrown;
  const fork = 3.76;
  for (const [i, [reach, dv, y, width, height, tint]] of crown.entries()) {
    const du = -side * reach;
    const axis = Math.atan2(du, dv);
    const rise = y - fork;
    c.add(
      post,
      u + du * 0.48,
      fork + rise * 0.47,
      v + dv * 0.48,
      i < 2 ? 0.09 : 0.063,
      Math.hypot(du, dv, rise) * 0.96,
      i < 2 ? 0.09 : 0.063,
      "#59483e",
      axis,
      0,
      Math.atan2(Math.hypot(du, dv), rise),
    );
    for (let j = 0; j < 3; j++) {
      c.add(
        canopy,
        u + du,
        y + j * 0.15,
        v + dv,
        width * (j === 2 ? 0.91 : 1),
        height,
        1,
        tint,
        i * 0.44 + (j * Math.PI) / 3,
        0.12 * Math.sin(i * 2.4 + j),
        (j - 1) * 0.6,
      );
    }
  }
  c.base = old;
}
