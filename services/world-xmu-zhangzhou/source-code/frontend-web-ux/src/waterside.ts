import { islet } from "./islet";
import { Finish as F, type Pieces } from "./kit";
import { blocks } from "./sport-model";
import { boulders, rings, stones, shelter, shelterBlocks, deckLevel } from "./cui";

export function waterside(b: Pieces) {
  blocks(b, islet, islet.parts);
  b.frame(islet);
  b.put("drum", 0, -0.245, 0, 2 * islet.rx, 0.493, 2 * islet.rz, 0x887965, F.Stone);
  b.tier(1);
  // The fine joints on the oval apron stop at the border of the
  // washed-stone path. Two runs of shallow courses face the shore.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 13; i++) {
      const x = side * (0.43 + i * 0.65);
      const limit = (islet.rz - 0.27) * Math.sqrt(1 - (x / (islet.rx - 0.32)) ** 2);
      const bottom = x < -0.64 && x > -2.08 ? -2.62 : -limit;
      b.box(x, 0.2207, (limit + bottom) / 2, 0.017, 0.0014, limit - bottom, 0xa4a297, F.Stone);
    }
  }
  for (const [i, v] of islet.walk.entries()) {
    const [x, z, w, d] = v as [number, number, number, number];
    const count = Math.round(Math.max(w, d) / 0.189);
    for (let j = 0; j < count; j++) {
      const t = (j + 0.5) / count - 0.5;
      const color = [0x9b7555, 0x9c7f64, 0xad8f6e, 0xa9886a][j % 4]!;
      b.box(
        i === 1 ? x + w * t : x,
        0.222,
        i === 1 ? z : z + d * t,
        i === 1 ? w / count - 0.012 : w,
        0.008,
        i === 1 ? d : d / count - 0.012,
        color,
        F.Timber,
      );
    }
  }
  for (const rail of islet.rails) {
    const [x, z, u, v] = rail as [number, number, number, number];
    const n = Math.ceil(Math.hypot(u - x, v - z) / 1.45);
    for (let i = 0; i < n * 6; i++) {
      const t = i / (n * 6),
        px = x + (u - x) * t,
        pz = z + (v - z) * t;
      if (i % 6) {
        b.tier(2);
        b.box(px, 0.772, pz, 0.044, 0.736, 0.044, 0x9c7c55, F.Timber);
      } else {
        b.tier(1);
        b.box(px, -0.201, pz, 0.159, 0.42, 0.159, 0x6b5143, F.Timber);
      }
    }
  }
  b.frame();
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
