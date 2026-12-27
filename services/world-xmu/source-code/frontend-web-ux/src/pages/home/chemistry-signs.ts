import type { Campus } from "./campus";
import { chemistryFronts } from "./chemistry-fronts";
import { porchPlate } from "./porch-sign";

// Mount the game guide on the existing lintel under the canopy.
const face = porchPlate.depth;
const height = 2.91;
const green = "#35453d";
const paper = "#e7e5d7";

export function chemistrySigns(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const { ox, oz, axis, base, lot } = c;
  c.lot = "";
  for (const front of chemistryFronts) {
    if (front.key !== "b382394") continue;
    c.place(front.x, front.z, front.yaw);
    c.base = front.base;
    c.box(0, height, face - 0.018, 2.64, 0.296, 0.032, "#525d53");
    c.sign("游戏导览", -0.855, height, face, 0.82, 0.252, paper, green, 0, `${front.key}-guide`);
    c.sign(front.name, 0.45, height, face, 1.7, 0.252, green, paper, 0, `${front.key}-guide-name`);
  }
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
}
