import type { Campus } from "./campus";
import { chemistryAnnexBuilding } from "./chemistry-annex";
import { buildChemistryHall } from "./chemistry-hall";
import { chemistryLink } from "./chemistry-link";
import { chemistryPalmFrond } from "./chemistry-palm";
import { hallFrame, hallStairs } from "./chemistry-plan";
import { chemistryStairs } from "./chemistry-stairs";
import { GradedPaving } from "./graded-paving";
import { buildLot } from "./mapped-lots";
import { hedge, palm } from "./postcard-garden";
import { walks } from "./walk-surfaces";

// The old combined outline swallowed the garden and the east-facing steps.
// Retain its southwestern frontage as a separate, unnamed building.
export function chemistrySite(c: Campus) {
  buildLot(c, () => {
    chemistryAnnexBuilding(c);
    const begin = c.game.obstacles.length;
    c.place(hallFrame.x, hallFrame.z, hallFrame.yaw);
    c.base = 0;
    buildChemistryHall(c, hallFrame);
    chemistryStairs(c, hallStairs);
    chemistryLink(c);
    // Keep a walker on the lawn from entering the stonework below the deck.
    const { landingFront, landingWidth, top } = hallStairs;
    walks(c).wall(c, 0, landingFront / 2, landingWidth, landingFront, 0, top - 0.23);

    c.base = undefined;
    const paving = new GradedPaving(c);
    const fronds =
      c.scene.userData.localSurvey || c.scene.userData.recordLot ? undefined : chemistryPalmFrond();
    paving.box(0, 0.006, 13.8, 13.8, 0.035, 6.27, "#b1a799", true);
    for (const side of [-1, 1]) {
      paving.box(side * 6.93, 0.008, 13.8, 0.16, 0.042, 6.25, "#8e8271");
      paving.box(side * 3.73, 0.006, 6.86, 1.14, 0.033, 7.87, "#aa9e8d");
      palm(c, side * 5.15, 5.73, side === 1 ? 6.36 : 6.82, false, 0.65, fronds);
      palm(c, side * 6.7, 8.99, side === 1 ? 4.64 : 4.3, false, 0.65, fronds);
      palm(c, side * 9.14, 5.45, side === 1 ? 5.24 : 5.92, false, 0.65, fronds);
      hedge(c, side * 4.73, 9.25, side * 4.2, 0.7, 0.76);
      hedge(c, side * 5.08, 4.2, side * 4.75, 0.15, 0.9);
    }
    // A route under the link reaches the green court between the two long wings.
    paving.box(24, 0.003, -9, 3.25, 0.032, 25.2, "#a79c88", true);
    paving.box(18.68, 0.003, -21.4, 13.84, 0.03, 2.6, "#ac9f8c");
    paving.finish();
    c.markMovedObstacles(begin);
  });
}
