import type * as T from "three";
import detail from "../../../data/survey/canteen-detail.json";
import { type Kit, Pieces, Finish as F } from "./kit";
import { wings } from "./survey";
import { blocks } from "./sport-model";

// P 29–31. EW12-02 does not show a trade name. A small shop-facing
// ground floor is an estimate at the location indicated by the symbol.
// Avoid a second detached supermarket or an invented store sign.
export function fronts(kit: Kit, material: T.Material) {
  const b = new Pieces();
  blocks(b, wings.find((p) => p.id === "central-dining-1")!, detail);
  const shop = wings.find((p) => p.id === "fengting-6")!;
  b.frame(shop);
  b.box(0, 1.48, 6.03, 15.42, 2.96, 1.21, 0xe3d9bf, F.Masonry);
  b.box(0, 1.42, 6.65, 14.72, 2.61, 0.09, 0x374447, F.Glazing);
  b.box(0, 2.92, 7.13, 15.9, 0.31, 2.36, 0xd4cdbf, F.Steel);
  b.box(0, 2.9, 8.26, 15.94, 0.376, 0.13, 0x3a614c, F.Paint);
  b.box(0, 0.022, 7.62, 16.27, 0.044, 2.24, 0xb3ab99, F.Stone);
  b.tier(1);
  for (let k = -6; k <= 6; k++) {
    b.box(k * 1.216, 1.39, 6.72, 0.102, 2.72, 0.121, 0x303434, F.Steel);
    if (Math.abs(k) <= 1) continue;
    b.box(k * 1.216 - Math.sign(k) * 0.608, 0.31, 6.728, 1.22, 0.62, 0.133, 0x667161, F.Steel);
  }
  b.box(0, 2.26, 6.73, 14.7, 0.085, 0.127, 0x3e4745, F.Steel);
  for (const s of [-1, 1]) b.box(s * 0.14, 1.08, 6.85, 0.04, 0.75, 0.087, 0xb9b9ae, F.Steel);
  return b.build(kit, material);
}
