import type { Campus } from "./campus";
import { terrainHeight } from "./relief";

// Graded stone boxes in the Siming model for OSM 156412908. The measured
// horizontal bounds are shared by both tiers. The porch stair schedule
// provides floor support separately in the gap between the planters.
export const chemistryMasonry = [
  {
    x: -1061.675,
    z: -356.55,
    yaw: 1.146732,
    width: 22.602,
    depth: 1.68,
    height: 1.295,
    top: 8.1435,
    color: "#998c7e",
  },
  {
    x: -1084.818,
    z: -354.399,
    yaw: -0.451841,
    width: 3.44,
    depth: 0.954,
    height: 0.974,
    top: 8.423,
    color: "#897b6b",
  },
  {
    x: -1097.475,
    z: -360.542,
    yaw: -0.451841,
    width: 3.44,
    depth: 0.954,
    height: 0.974,
    top: 8.423,
    color: "#897b6b",
  },
] as const;

export function addChemistryPlinth(c: Campus) {
  for (const { x, z, yaw, width, depth, height, top, color } of chemistryMasonry) {
    c.place(x, z, yaw);
    const ground = terrainHeight(x, z);
    c.solid(0, 0, width, depth, top - ground, true, top);
    Object.assign(c.game.obstacles.at(-1)!, { wall: true, retainingWall: true });
    // The saved-position opening area needs the same visible edge before
    // the graded model arrives. The district takes its boxes from the GLB.
    if (c.scene.userData.localSurvey)
      c.box(0, top - height / 2 - (c.base ?? ground), 0, width, height, depth, color);
  }
  c.place();
}
