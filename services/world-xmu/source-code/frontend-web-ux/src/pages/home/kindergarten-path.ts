import type { Campus } from "./campus";
import { GradedPaving } from "./graded-paving";
import { kindergartenPoint } from "./kindergarten-approach";

const connection = [
  [-1.24, 14.0],
  [-1.64, 21.42],
  [1.64, 21.67],
  [1.24, 14.0],
] as const;

export function kindergartenPath(c: Campus) {
  if (c.scene.userData.recordLot) return;
  // The strip joins the modeled blue forecourt and its existing red-post
  // opening to the nearby asphalt edge. Both corners follow road 425103818.
  const ring = connection.map(([across, front]): [number, number] => {
    const { x, z } = kindergartenPoint(across, front);
    return [x, z];
  });
  const paving = new GradedPaving(c);
  paving.quad(ring, 0.074, 0, "#cbbba2");
  paving.finish();
  (c.scene.userData.pavedAreas ??= []).push(ring);
}
