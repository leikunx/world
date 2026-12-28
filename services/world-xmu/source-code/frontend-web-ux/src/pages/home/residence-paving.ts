import type { Campus } from "./campus";
import { addFurong13Paving } from "./furong-upper";
import type { Pair } from "./geography";
import { GradedPaving } from "./graded-paving";
import { residenceDoorPaths, residencePaths } from "./residence-paths";
import { mitres } from "./reservoir-paving";

export function addResidencePaving(c: Campus) {
  const paving = new GradedPaving(c);
  for (const { width, line } of [...residencePaths, ...residenceDoorPaths]) {
    const corners = mitres(line).map(([nx, nz], i): [Pair, Pair] => {
      const [x, z] = line[i]!;
      // Limit the projection on the outside of the tight hillside turns.
      const offset = width / 2 / Math.max(1, Math.hypot(nx, nz) / 1.42);
      return [
        [x - nx * offset, z - nz * offset],
        [x + nx * offset, z + nz * offset],
      ];
    });
    let offset = 0;
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1]!;
      const [u, v] = line[i]!;
      const [left, right] = corners[i - 1]!;
      const [nextLeft, nextRight] = corners[i]!;
      paving.strip(
        [left, right, nextRight, nextLeft],
        x,
        z,
        Math.atan2(z - v, u - x),
        width,
        offset,
        1,
      );
      offset += Math.hypot(u - x, v - z);
    }
  }
  addFurong13Paving(paving);
  paving.finish();
}
