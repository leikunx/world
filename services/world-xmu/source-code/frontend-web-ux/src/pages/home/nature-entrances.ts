import { type Campus, post } from "./campus";
import { GradedPaving } from "./graded-paving";
import { canopy } from "./plants";
import { hedge, palm, shadeTree } from "./postcard-garden";

// The paired red stairs and paved forecourt appear in the same frame in
// 明培体育馆/03. Keep a continuous route between the stairs and the lawn.
export function mingpeiCourt(c: Campus) {
  const { base, lot } = c;
  const start = c.game.obstacles.length;
  c.lot = "";
  c.base = undefined;
  const paving = new GradedPaving(c);
  paving.box(0, 0.002, 24.55, 43.4, 0.054, 19.7, "#d3c7b0", true);
  // Drained edge at the grass. The two approaches stop before the drain.
  paving.box(0, 0.006, 34.51, 43.4, 0.056, 0.22, "#8d897b");
  paving.box(0, 0.018, 34.73, 43.4, 0.078, 0.22, "#e2d7bf");
  for (const sign of [-1, 1]) {
    const u = sign * 8.88;
    paving.box(u, 0.12, 21.84, 2.56, 0.37, 5.14, "#c2b9a4");
    paving.box(u, 0.3, 21.84, 2.24, 0.042, 4.84, "#604935");
    hedge(c, u, 19.95, 0, 3.84, 1.43, "#4f752f");
    hedge(c, sign * 8.04, 19.87, 0, 3.94, 0.92, "#86a43a");
    c.solid(u, 21.84, 2.56, 5.14, 1.4);
    hedge(c, sign * 19.62, 20.2, 0, 4.8, 1.04, "#5c833b");
    c.solid(sign * 19.62, 22.6, 1.14, 5.13, 1);
  }
  // The rear entrance faces the bend. Stop the paving before the verge
  // and leave a direct path between the planted strips to the glass doors.
  paving.box(0, 0.002, -20.24, 41.88, 0.054, 5.68, "#cabb9f", true);
  for (const s of [-1, 1]) {
    paving.box(s * 11.8, 0.12, -19.74, 12.2, 0.32, 1.76, "#ab9881");
    hedge(c, s * 6.3, -19.74, s * 11.0, 0, 0.93);
    c.solid(s * 11.8, -19.74, 12.2, 1.76, 1.04);
  }
  paving.finish();
  palm(c, -29.6, 37.05, 3.62, true);
  // The two canted end piers widen toward the grass below the slit
  // windows. Their feet are outside the clear rear approach (明培/02).
  c.base = base;
  for (const s of [-1, 1]) {
    c.box(s * 21.52, 5.02, -18.85, 1.04, 10.32, 1.26, "#ebe7da", 0, s * 0.166);
    c.solid(s * 22.25, -18.85, 1.24, 1.28, 5.2);
  }
  c.markMovedObstacles(start);
  c.lot = lot;
}

// The pots are free-standing and separated by short gaps. Inside the atrium
// the paving is level, while the outer row follows the street crossfall.
function pot(c: Campus, x: number, z: number, i: number, h: number) {
  c.add(post, x, 0.245, z, 0.31, 0.49, 0.31, "#817561");
  c.add(post, x, 0.474, z, 0.34, 0.084, 0.34, "#a99c80");
  c.add(post, x, 0.516, z, 0.3, 0.012, 0.3, "#493b2c");
  for (let j = 0; j < 3; j++) {
    c.add(
      canopy,
      x,
      0.47 + h * 0.42,
      z,
      1.65 * h,
      1.46 * h,
      1,
      j === 0 ? "#496530" : i % 3 ? "#6b913b" : "#82a147",
      i * 1.37 + j * 1.047,
      0,
      (j - 1) * 0.34,
    );
  }
  c.solid(x, z, 0.52, 0.52, 0.52 + h);
}

export function furongGarden(c: Campus, floor: number) {
  const { base } = c;
  const start = c.game.obstacles.length;
  // Along the brick relief wall, outside the through-walk and the stair.
  c.base = floor;
  for (let i = 0; i < 7; i++) pot(c, -9.47, 13.4 + i * 1.34, i, 1.1 + 0.16 * Math.cos(i * 2.2));
  c.base = undefined;
  for (let i = 0; i < 7; i++) pot(c, -15.82 + 1.06 * i, 32.44, i, 0.79 + 0.07 * Math.cos(i * 1.4));
  shadeTree(c, -19.11, 9.2, 1.84, 0.84);
  shadeTree(c, -17.92, 34.6, 1.48, 0.84);
  c.markMovedObstacles(start);
  c.base = base;
}
