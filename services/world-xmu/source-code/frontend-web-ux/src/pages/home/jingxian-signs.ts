import type { Campus } from "./campus";
import { jingxianDoorways } from "./jingxian-front";
import { numberPorch, porchPlate } from "./porch-sign";

export function buildJingxianSigns(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const { ox, oz, axis, base, lot, finishKey, rooftop } = c;
  c.lot = c.finishKey = "";
  c.rooftop = false;
  for (const { front, s, c: cos, base, depth, height } of jingxianDoorways) {
    const offset = depth - porchPlate.depth;
    numberPorch(
      c,
      { ...front, x: front.x + s * offset, z: front.z + cos * offset },
      base + height - porchPlate.height,
    );
  }
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
  c.finishKey = finishKey;
  c.rooftop = rooftop;
}
