import { contactField, type Shade as FieldShade } from "@libraries/city-runtime/contact";
import { DataTexture, LinearFilter, RedFormat, Vector2 } from "three";
import { bridges, houses, tea, type Lot, type Pose } from "./geography";
import { approachTrees, trees, furniture, westWillow, planterPoints } from "./walking";

export interface Shade extends FieldShade<Lot> {}

function draw(p: Pose, shade: Shade) {
  const { spot, house } = shade;
  for (const h of houses) {
    if (Math.abs(h.z - p.z) > 69) continue;
    house(h, 0.93);
    for (const [x, z] of planterPoints(h)) spot(x, z, 0.713, 0.616);
  }
  for (const { x, z } of [...approachTrees, ...trees, westWillow]) {
    spot(x, z, 5.2, 0.38);
    spot(x, z, 1.17, 0.69);
  }
  for (const q of bridges) spot(q.x, q.z, q.length * 0.763, 0.77, q.width * 1.012, q.axis);
  house(tea, 0.57);
  for (const { x, z, radius } of furniture) {
    spot(x, z, radius * 1.944 + 0.42, 0.668);
  }
}

export function contact() {
  return contactField<Pose, Lot>(
    { DataTexture, LinearFilter, RedFormat, Vector2 },
    draw,
    (p) => p.x < -240,
  );
}
