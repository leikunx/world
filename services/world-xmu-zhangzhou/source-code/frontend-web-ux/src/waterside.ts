import { Finish as F, type Pieces } from "./kit";
import { blocks } from "./sport-model";
import { boulders, rings, stones, shelter, shelterBlocks, deckLevel } from "./cui";

export function waterside(b: Pieces) {
  blocks(b, shelter, shelterBlocks, deckLevel - 0.38);
  b.frame(shelter);
  for (let j = 0; j < 25; j++) {
    b.box(0, deckLevel - 0.08, 3.7 + (j + 0.5) * 0.388, 1.58, 0.16, 0.379, 0xe0c590, F.Timber);
  }
  for (const side of [-1, 1]) {
    b.box(0.535 * side, deckLevel - 0.231, 8.55, 0.16, 0.17, 9.69, 0x77553d, F.Timber);
    for (let i = 0; i < 4; i++)
      b.post(side * 0.535, -0.345, 4.31 + i * 2.92, 0.195, 0.655, 0x594434, F.Timber);
  }
  b.frame();
  for (const { x, z, r, h } of rings) {
    b.put("drum", x, -0.233, z, 2 * r, 0.612, 2 * r, 0xd7cfba, F.Stone);
    b.put("drum", x, 0.081, z, 1.36 * r, 0.026, 1.36 * r, 0x687865, F.Stone);
    b.put("drum", x, h / 2, z, r * 0.805, h, r * 0.805, 0x425953, F.Stone);
    b.put("drum", x, h + 0.025, z, r * 0.866, 0.064, r * 0.866, 0xd4d2c8, F.Stone);
    b.put("drum", x, h + 0.062, z, r * 0.8, 0.019, r * 0.8, 0x525952, F.Stone);
  }
  for (const [x, z, w, d] of stones) {
    b.put("rock", x, -0.163, z, w, 0.371, d, 0x898b80, F.Stone, x - z);
    b.put("post", x, 0.021, z, w * 0.91, 0.069, d * 0.88, 0xb7ad97, F.Stone, x - z);
  }
  for (const [x, z, w, h, d, c, yaw] of boulders)
    b.put("rock", x, h * 0.38, z, w, h, d, c, F.Stone, yaw);
}
