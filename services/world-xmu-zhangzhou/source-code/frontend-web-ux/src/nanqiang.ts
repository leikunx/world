import { Finish as F, type Pieces } from "./kit";
import { blocks } from "./sport-model";
import { court, entrance, entranceBlocks } from "./north-quarter";

export function nanqiang(b: Pieces) {
  blocks(b, entrance, entranceBlocks);
  // M has a series of dark inlays in the square. P adds two smaller
  // centres along its eastern edge. Align the outer seats to the arc.
  b.frame({ ...court, yaw: 0 });
  for (const r of [6.3, 9.5, 12.76, 16.98, 21.38, 26.74, 32.8]) {
    b.put("inlay", 0, 0.026, 0, 2 * r, 0.02, 1.79 * r, 0x676359, F.Stone);
  }
  for (const [x, z, r] of [
    [-9.8, -18, 3.75],
    [12.5, 12.9, 4.89],
  ] as const) {
    b.put("drum", x, 0.012, z, r * 2.08, 0.042, r * 2.08, 0xcabca6, F.Stone);
    for (const d of [1, 0.76, 0.44])
      b.put("inlay", x, 0.045, z, 2 * r * d, 0.013, 2 * r * d, 0x696157, F.Stone);
    b.put("drum", x, 0.044, z, 1.26, 0.019, 1.26, 0x967054, F.Stone);
  }
  b.tier(1);
  // Shallow radial paving joints around the small, circular nodes.
  for (let i = 0; i < 13; i++) {
    const a = (i * Math.PI) / 6.5;
    b.box(
      12.5 + Math.cos(a) * 3.54,
      0.041,
      12.9 - Math.sin(a) * 3.54,
      2.34,
      0.013,
      0.056,
      0x8d7c65,
      F.Stone,
      a,
    );
  }
  b.frame();
}
