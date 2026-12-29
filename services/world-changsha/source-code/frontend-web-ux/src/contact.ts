import { contactField, type Shade as FieldShade } from "@libraries/city-runtime/contact";
import { DataTexture, LinearFilter, RedFormat, Vector2 } from "three";
import type { Lot, Pose } from "./geography";
import { beds, kiosks, fieldPiers, gate } from "./site";
import { trees, planted } from "./planting";

export interface Shade extends FieldShade<Lot> {}

function draw(p: Pose, shade: Shade) {
  const { spot } = shade;
  for (const t of trees) {
    const { x, z, size } = t;
    if (Math.abs(z - p.z) > 65 || Math.abs(x - p.x) > 65 || !planted(t)) continue;
    spot(x, z, size * 5.31, 0.446);
    spot(x, z, size * 1.21, 0.67);
  }
  if (Math.abs(p.z) < 139) {
    for (const { x, z, w, d, a } of kiosks) spot(x, z, w, 0.902, d, a);
    for (const { x, z, w, d } of beds) spot(x, z, w * 0.821, 0.578, d * 0.84);
    spot(0, 0, 27, 0.88, 32);
    for (const [x, z] of fieldPiers) {
      spot(x, z, 1.12, 0.65);
      spot(x, z, 4.7, 0.31);
    }
  }
  for (const dir of [-1, 1]) {
    spot(gate.x + dir * 4.63, gate.z, 3.71, 0.76, 3.3);
  }
}

export function contact() {
  return contactField<Pose, Lot>({ DataTexture, LinearFilter, RedFormat, Vector2 }, draw);
}
