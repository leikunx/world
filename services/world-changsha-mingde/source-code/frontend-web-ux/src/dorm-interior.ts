import type { Builder } from "./kit";
import { facade, pi } from "./kit";
import { gallery as g } from "./gallery-plan";
import { residenceCeiling as ceiling, type Residence } from "./dorm-plan";

const timber = 0x9a684f;
const trim = 0x665850;
export function dormInterior(b: Builder, h: Residence) {
  const y = g.floor;
  const center = (h.left + h.right) / 2;
  for (const wall of h.walls) {
    const { x, z, w, d, face } = wall;
    if (!face) continue;
    const f = facade(b, x, z + (face * d) / 2, face === 1 ? 0 : pi);
    f("block", 0xf5ecdc, 0, y, 0.032, w, ceiling - y, 0.084);
    f("block", 0xc1d3c6, 0, y, 0.077, w, 1.08, 0.025);
    f("block", 0x907f6d, 0, y + 1.06, 0.096, w, 0.054, 0.035);
    f("block", trim, 0, y, 0.107, w, 0.14, 0.055);
    // Closed, unnumbered doors convey scale. No room interiors or
    // identifiers are modelled in the residential blocks.
    const count = Math.max(1, Math.floor(w / h.pitch));
    for (let i = 0; i < count; i++) {
      const u = ((i + 0.5 - count / 2) * w) / count;
      f("block", trim, u, y, 0.125, 1.17, 2.42, 0.122);
      f("block", timber, u, y + 0.048, 0.194, 1.018, 2.01, 0.057);
      f("block", 0x788c90, u, y + 2.14, 0.192, 1.01, 0.216, 0.048, "glass");
      f("block", 0xe5ce9c, u + 0.374, y + 0.92, 0.241, 0.19, 0.061, 0.078);
      if (!b.low) {
        f("block", 0x845d4b, u, y + 0.15, 0.222, 0.85, 0.13, 0.019);
        f("block", 0x795343, u, y + 1.13, 0.227, 0.39, 0.756, 0.026);
        f("block", 0x9aaca8, u, y + 1.178, 0.243, 0.316, 0.66, 0.014, "glass");
      }
    }
  }
  for (const side of [-1, 1]) {
    const z = h.axis + side * (h.half - 0.36);
    b.box(0xae6951, center, y + 0.001, z, h.width - 0.92, 0.003, 0.106);
    b.box(0x808575, center, y + 0.001, z - side * 0.093, h.width - 0.92, 0.003, 0.046);
  }
  for (let i = 0; i < h.bays; i++) {
    const u = h.left + (i + 0.5) * h.pitch;
    if (i % 2 === 0) {
      b.box(0x7b7e78, u, ceiling - 0.052, h.axis, 1.03, 0.083, 0.27);
      b.box(0xfff0c8, u, ceiling - 0.082, h.axis, 0.95, 0.036, 0.198, 0, "lantern");
    }
    if (i === h.entryBay) continue;
    if (!b.low) b.box(0xb4ad9e, u, ceiling - 0.141, h.axis, 0.24, 0.16, h.half * 2);
  }
}
