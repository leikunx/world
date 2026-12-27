import type { Campus } from "./campus";
import { laneDoorways } from "./lane-front";
import { numberPorch } from "./porch-sign";

export function buildLaneSigns(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const { ox, oz, axis, base, lot, finishKey, rooftop } = c;
  c.lot = c.finishKey = "";
  c.rooftop = false;
  for (const { front, base } of laneDoorways) numberPorch(c, front, base);
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
  c.finishKey = finishKey;
  c.rooftop = rooftop;
}
