import { Campus, disk, roof } from "./campus";
import { northGate } from "./east-plan";
import { gatePoint } from "./gates";
import type { Pair } from "./geography";
import { GradedPaving } from "./graded-paving";
import { extendNorthGateCrown, northGatePedestrianPaving } from "./north-gate-forecourt";
import { canopy } from "./plants";
import { terrainHeight } from "./relief";

const apronTop = 0.075;
const yellow = "#d7ad46";

function forecourt(paving: GradedPaving) {
  function line(a: Pair, b: Pair, width: number, top: number, color: string, height = 0) {
    const du = b[0] - a[0],
      dv = b[1] - a[1];
    const scale = width / (2 * Math.hypot(du, dv));
    const point = ([u, v]: Pair, s: number): Pair => {
      const p = gatePoint(northGate, u - s * dv * scale, v + s * du * scale);
      return [p.x, p.z];
    };
    paving.quad([point(a, -1), point(a, 1), point(b, 1), point(b, -1)], top, height, color);
  }

  // Photos 1, 2 and 5 show a framed band of crossed cells around an
  // inset rectangle. The lettering within it is too worn to transcribe.
  const columns = [-3.37, -2.16, -0.72, 0.72, 2.16, 3.37];
  const rows = [0.44, 1.65, 2.91, 4.17, 5.38];
  const paint = (a: Pair, b: Pair) => line(a, b, 0.105, apronTop + 0.006, yellow);
  for (let row = 0; row < rows.length - 1; row++) {
    for (let column = 0; column < columns.length - 1; column++) {
      if (row > 0 && row < rows.length - 2 && column > 0 && column < columns.length - 2) continue;
      const left = columns[column]!,
        right = columns[column + 1]!;
      const back = rows[row]!,
        front = rows[row + 1]!;
      paint([left, back], [right, front]);
      paint([left, front], [right, back]);
    }
  }
  for (const [u, v, endU, endV] of [
    [-3.37, 0.44, 3.37, 5.38],
    [-2.16, 1.65, 2.16, 4.17],
  ]) {
    paint([u!, v!], [endU!, v!]);
    paint([u!, endV!], [endU!, endV!]);
    paint([u!, v!], [u!, endV!]);
    paint([endU!, v!], [endU!, endV!]);
  }

  // The low kerbs turn back towards the planting beds and frame the drive.
  // Place the drainage grille beside the right kerb, clear of the wicket.
  for (const s of [-1, 1]) {
    const edge: Pair[] = [
      [s * 4.145, 0.18],
      [s * 4.145, 3.3],
      [s * 4.53, 4.27],
      [s * 5.53, 5.1],
      [s * 7.12, 5.56],
    ];
    for (let i = 1; i < edge.length; i++) {
      const a = edge[i - 1]!,
        b = edge[i]!;
      line(a, b, 0.175, 0.153, "#8b8e8c", 0.085);
      line(
        [a[0] - s * 0.09, a[1] + 0.06],
        [b[0] - s * 0.09, b[1] + 0.06],
        0.07,
        apronTop + 0.011,
        yellow,
      );
    }
  }
  const grate: Pair = [6.1, 5.45];
  line(grate, [7.24, 5.78], 0.3, apronTop + 0.008, "#383b39");
  for (let i = 1; i <= 9; i++) {
    const u = grate[0] + i * 0.114,
      v = grate[1] + i * 0.033;
    line([u + 0.036, v - 0.126], [u - 0.036, v + 0.126], 0.022, apronTop + 0.012, "#646462");
  }
}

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
  c.box(6.178, 1.511, 0.351, 0.446, 0.108, 0.037, "#d7d16b");
  c.box(7.76, 3.033, 0.895, 3.39, 0.219, 0.054, "#ac4934");
  // Carry the large rectangular stone landing to the public pavement.
  paving.box(0, apronTop - 0.03, 4.6, 14.58, 0.06, 10.12, "#c3bdb6", true);
  northGatePedestrianPaving(paving);
  forecourt(paving);
  for (const s of [-1, 1]) {
    paving.box(5.055 * s, 0.031, -2.65, 1.72, 0.069, 10.12, "#bab5b0", true);
    // Return the raised footway to the drive beyond the open leaf.
    paving.box(3.89 * s, 0.019, -6.75, 0.616, 0.071, 1.84, "#bab5b0", true);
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
    extendNorthGateCrown(c, u, 2.47);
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
  c.add(disk, -1.63, apronTop, 7.02, 0.467, 0.035, 0.467, "#cfad40");
  c.add(disk, -1.63, apronTop + 0.019, 7.02, 0.412, 0.022, 0.412, "#494849");
  for (let j = -3; j <= 3; j++)
    c.box(
      -1.63 + j * 0.094,
      apronTop + 0.033,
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
