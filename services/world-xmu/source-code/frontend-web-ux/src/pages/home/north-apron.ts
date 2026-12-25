import { Campus, disk, roof } from "./campus";
import { northGate } from "./east-plan";
import { gatePoint } from "./gates";
import { GradedPaving } from "./graded-paving";
import { canopy } from "./plants";
import { terrainHeight } from "./relief";

// North-gate-1…5. The large leaves stay where the walk already has
// clearance. Each smaller leaf hinges on the outside post, opening into
// the garden. The right-hand one is visible beside the lodge in photo 3.
export function northApron(c: Campus) {
  const { lot, ox, oz, axis, base, seed } = c;
  const start = c.game.obstacles.length;
  c.lot = "";
  const { x, z, yaw } = northGate;
  const floor = terrainHeight(x, z);
  c.base = floor;
  c.place(x, z, yaw);
  const paving = new GradedPaving(c);
  // The narrow strip beneath the lettering is a separate colour. The
  // small print on the strip is illegible in the photograph.
  c.box(6.178, 1.511, 0.341, 0.446, 0.108, 0.037, "#d5d66d");
  c.box(7.76, 3.033, 0.895, 3.39, 0.219, 0.054, "#b26038");
  // Follow the gentle fall from the pavement. The surveyed yellow mesh
  // remains above the stone, without extending into either traffic lane.
  paving.box(0, 0.012, 3.6, 14.06, 0.067, 8.12, "#c3bdb6", true);
  for (const s of [-1, 1]) {
    paving.box(5.055 * s, 0.031, -2.65, 1.72, 0.069, 10.12, "#bab5b0", true);
    // Return the raised footway to the drive beyond the open leaf.
    paving.box(3.89 * s, 0.019, -6.75, 0.616, 0.071, 1.84, "#bab5b0", true);
    paving.box(4.145 * s, 0.064, 1.96, 0.151, 0.135, 4.31, "#999894");
    const hinge = gatePoint(northGate, s * 5.84, -0.076);
    c.place(hinge.x, hinge.z, yaw - s * 1.39);
    const half = -s * 0.746;
    const iron = "#242724",
      gold = "#bc9547";
    for (let j = 0; j < 10; j++) {
      const u = (2 * half * j) / 9;
      c.box(u, 1.367, 0, j === 0 || j === 9 ? 0.078 : 0.042, 2.47, 0.062, iron);
      c.add(roof, u, 2.704, 0, 0.052, 0.198, 0.052, gold);
      c.box(u, j % 2 ? 1.39 : 1.32, 0, 0.092, 0.116, 0.092, gold, 0, Math.PI / 4);
    }
    for (const y of [0.17, 0.42, 2.3, 2.573])
      c.box(half, y, 0, 1.511, 0.068, 0.084, y === 0.42 || y === 2.3 ? gold : iron);
    c.solid(half, 0, 1.55, 0.12, 2.78, true);
    c.place(x, z, yaw);
    // Arc of low planting. Stone front and top coping share the same
    // quarter circle. Do not leave a phantom wall across the sidewalk.
    const steps = 7,
      radius = 2.38,
      sweep = Math.PI / 2 / steps;
    for (let j = 0; j < steps; j++) {
      const t = (j + 0.5) * sweep;
      const at = gatePoint(
        northGate,
        s * (9.38 - radius * Math.cos(t)),
        0.63 + radius * Math.sin(t),
      );
      c.place(at.x, at.z, yaw + s * (t - Math.PI / 2));
      c.base = terrainHeight(at.x, at.z);
      const w = 2 * radius * Math.tan(sweep / 2);
      c.box(0, 0.258, 0, w + 0.039, 0.52, 0.23, "#aa8777");
      c.box(0, 0.532, 0, w + 0.053, 0.076, 0.29, "#e3d5bf");
      c.solid(0, 0, w + 0.024, 0.24, 0.56, true);
      for (const a of [0.18, 1.68])
        c.add(canopy, 0, 0.767, -0.3, 1.28, 0.94, 1.0, j % 2 ? "#69843a" : "#5e792c", a);
    }
    c.place(x, z, yaw);
    c.base = undefined;
    const u = s * 10.44;
    for (const v of [1.13, 2.47]) c.tree(u, v, false, 1.29);
    c.base = floor;
    paving.box(s * 10.86, 0.258, 2.97, 3.05, 0.52, 0.235, "#aa8777");
    paving.box(s * 10.86, 0.532, 2.97, 3.05, 0.078, 0.292, "#e3d5bf");
    c.solid(s * 10.86, 2.97, 3.05, 0.24, 0.56, true);
    for (let i = 0; i <= 5; i++)
      for (const a of [0.13, 1.52])
        c.add(canopy, s * (9.52 + i * 0.51), 0.799, 2.69, 1.29, 0.96, 1, "#698738", a);
  }
  // A single round cover beyond the cross-hatching. The lateral offset
  // and diameter are estimates from the oblique entrance views.
  c.base = undefined;
  c.add(disk, -1.63, 0.059, 7.02, 0.467, 0.035, 0.467, "#cfad40");
  c.add(disk, -1.63, 0.081, 7.02, 0.412, 0.022, 0.412, "#494849");
  for (let j = -3; j <= 3; j++)
    c.box(
      -1.63 + j * 0.094,
      0.095,
      7.02,
      0.023,
      0.009,
      2 * Math.sqrt(0.37 ** 2 - (j * 0.094) ** 2),
      "#726f68",
    );
  paving.finish();
  c.markMovedObstacles(start);
  c.place(ox, oz, axis);
  c.base = base;
  c.seed = seed;
  c.lot = lot;
}
