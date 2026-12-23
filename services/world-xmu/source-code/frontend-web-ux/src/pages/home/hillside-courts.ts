import type { Campus } from "./campus";
import { GradedPaving } from "./graded-paving";
import { terrainHeight } from "./relief";
import { uphillSteps } from "./housing-steps";
import { hillsideHomes } from "./hillside-homes";

// Three uphill doors facing narrow lanes. Clip the paving to the same
// triangles as the walk and stop at the ends of the façade.
export function hillsideCourts(c: Campus) {
  const { ox, oz, axis, finishKey } = c;
  const paving = new GradedPaving(c);
  c.finishKey = "";
  hillsideHomes(c, terrainHeight, (back, width) => {
    if (c.scene.userData.recordLot) return;
    uphillSteps(c, back, false);
    paving.box(0, 0.004, back - 2.06, width, 0.048, 4.14, "#c5b9a9");
    paving.box(0, 0.025, back - 4.04, width, 0.018, 0.17, "#e3d7c6");
    for (const sign of [-1, 1])
      paving.box(sign * 1.58, 0.025, back - 2.04, 0.12, 0.018, 4, "#988b78");
  });
  paving.finish();
  c.finishKey = finishKey;
  c.place(ox, oz, axis);
}
