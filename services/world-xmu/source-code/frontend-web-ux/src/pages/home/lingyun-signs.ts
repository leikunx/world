import type { Campus } from "./campus";
import { lingyunDoorways, lingyunFascia } from "./lingyun-front";
import { numberPorch, porchPlate } from "./porch-sign";

export function buildLingyunSigns(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const { ox, oz, axis, base, lot, finishKey, rooftop } = c;
  c.lot = c.finishKey = "";
  c.rooftop = false;
  const offset = lingyunFascia.depth - porchPlate.depth;
  for (const { front, s, c: cos, base } of lingyunDoorways)
    numberPorch(
      c,
      { ...front, x: front.x + s * offset, z: front.z + cos * offset },
      base + lingyunFascia.height - porchPlate.height,
    );
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
  c.finishKey = finishKey;
  c.rooftop = rooftop;
}
