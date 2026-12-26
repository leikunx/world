import type { Builder } from "./kit";
import { southGym as g, southTreads } from "./gym-south-plan";

const warm = 0xd7cfb8;
const silver = 0xc8c9c3;
const brick = 0x985643;
const x = g.x;
const lf = g.front;
const level = g.threshold;
const door = g.door;

// The silver edging, ribbon windows and red tiled portal all face the
// diagonal road. Both the placeholder and the close model keep the recess.
export function southShell(b: Builder) {
  const extent = lf - g.rear;
  const w = g.width / 2 - g.outer;
  const middle = lf - extent / 2;
  const h = g.height;
  b.box(0x344143, x, 0, (door + g.rear) / 2, 2 * g.clear, h, door - g.rear);
  b.box(0xd4563e, x, g.lintel, (lf + door) / 2, 2 * g.outer, h - g.lintel, lf - door);
  for (const s of [-1, 1]) {
    const u = x + s * (g.outer + w / 2);
    b.box(brick, u, 0, middle, w, h, extent, 0, "brick");
    b.box(
      0x773d32,
      x + (s * (g.clear + g.outer)) / 2,
      0,
      middle,
      g.outer - g.clear,
      g.lintel,
      extent,
    );
    b.box(
      warm,
      x + (s * (g.clear + g.half)) / 2,
      0,
      (lf + door) / 2,
      g.clear - g.half,
      level - 0.16,
      lf - door,
      0,
      "stone",
    );
    b.box(silver, x + s * (g.width / 2 - 0.5), 0, lf + 0.1, 1, h, 0.28);
    b.box(silver, u, h - 0.72, lf + 0.12, w, 0.72, 0.31);
    for (const y of [1.08, 5.24, 9.04]) {
      b.box(0x3b4f56, u, y, lf + 0.054, w - 2.93, 2.21, 0.13, 0, "glass");
      b.box(silver, u, y - 0.21, lf + 0.11, w - 2.47, 0.21, 0.26);
    }
    b.box(
      0xd3533a,
      x + (s * (g.clear + g.outer)) / 2,
      0,
      lf + 0.05,
      g.outer - g.clear,
      g.lintel,
      0.1,
    );
  }
  for (const t of southTreads) {
    const z = (t.low + t.high) / 2;
    b.box(warm, x, 0, z, 2 * g.half, t.top, t.high - t.low, 0, "stone");
    if (t.high <= g.landing || t.low >= g.bedFoot) continue;
    for (const s of [-1, 1]) {
      const u = x + s * g.planter;
      b.box(0xb8a98b, u, t.top, z, g.planterWidth, 0.44, t.high - t.low, 0, "stone");
      b.add("curl", 0x718b35, u, t.top + 0.27, z, g.planterWidth - 0.1, 0.57, 0.72);
    }
  }
  b.box(0x405055, x, level, door + 0.078, 2 * g.clear, g.lintel - level, 0.134, 0, "glass");
  const depth = g.canopy - door;
  b.box(0xb9ad96, x, g.shade, door + depth / 2, g.canopyWidth, g.fascia, depth);
}
