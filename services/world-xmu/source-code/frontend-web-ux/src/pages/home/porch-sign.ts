import type { Campus } from "./campus";
import type { ResidenceFront } from "./residence-front";

// The graded GLB lintel spans y=2.745–3.075 and ends at z=0.6585.
// Set the panel slightly low on that lintel to clear a portrait HUD.
export const porchPlate = { depth: 0.687, height: 2.885 };

export function numberPorch(c: Campus, front: ResidenceFront, base: number) {
  c.place(front.x, front.z, front.yaw);
  c.base = base;
  const { depth, height } = porchPlate;
  c.box(0, height, depth - 0.016, 1.67, 0.274, 0.028, "#9e8463");
  c.sign(
    front.name.replace(/(\d+)$/, " $1"),
    0,
    height,
    depth,
    1.59,
    0.248,
    "#443429",
    "#fff2d1",
    0,
    front.name + " · 门牌",
  );
}
