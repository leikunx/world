import type { Campus } from "./campus";
import { GradedPaving } from "./graded-paving";
import { numberPorch } from "./porch-sign";
import { lingfengDoors } from "./lingfeng-front";

export function buildLingfengSigns(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const { ox, oz, axis, base, lot, finishKey, rooftop } = c;
  const paving = new GradedPaving(c);
  c.lot = c.finishKey = "";
  c.rooftop = false;
  for (const { front, base: doorBase, walkV } of lingfengDoors) {
    numberPorch(c, front, doorBase);

    // Trace the existing grade from the stair toe to the directory stop.
    // The short runs in the narrow courts leave the facing stairs clear.
    const lip = 2.62;
    const end = Math.max(lip + 0.6, walkV + 0.41);
    paving.box(0, 0.018, (lip + end) / 2, 2.6, 0, end - lip, "#a49a89");
  }
  paving.finish();
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
  c.finishKey = finishKey;
  c.rooftop = rooftop;
}
