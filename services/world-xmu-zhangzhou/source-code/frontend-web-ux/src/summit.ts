import { Finish as F, type Pieces } from "./kit";
import { blocks } from "./sport-model";
import {
  stair,
  summitHeight,
  pavilion,
  pavilionBlocks,
  flights,
  trailLights,
  upperApron,
} from "./hills";

// 065 / 066, J07-01, 03, 04 and 08. There is a broad landing under
// the pergola with a short final flight. All treads share the same
// boundaries as the walking surface.
export function summitTrail(b: Pieces) {
  blocks(b, pavilion, pavilionBlocks, summitHeight);
  b.frame(pavilion);
  const granite = 0xb7b5ac,
    coping = 0x998e80,
    tile = 0xc78c6d;
  const half = stair.width / 2;
  b.box(0, summitHeight - 0.86, 0, 15.1, 1.72, 12, granite, F.Stone);
  b.box(0, upperApron - 0.57, 11.62, 15.1, 1.14, 5.76, granite, F.Stone);
  for (const side of [-1, 1]) {
    b.box(5.05 * side, summitHeight - 0.78, 7.37, 5, 1.32, 2.74, tile, F.Masonry);
    b.box(5.05 * side, summitHeight - 0.066, 7.37, 5.01, 0.132, 2.74, granite, F.Stone);
    b.box(side * 7.33, upperApron - 0.08, 11.62, 0.44, 1.21, 5.8, tile, F.Masonry);
    b.box(side * 7.33, upperApron + 0.54, 11.62, 0.49, 0.078, 5.82, coping, F.Stone);
  }
  b.tier(1);
  for (let i = -5; i <= 5; i++) {
    b.box(i * 1.26, summitHeight + 0.004, 0, 0.015, 0.008, 11.98, 0x8a8780, F.Stone);
    b.box(i * 1.26, upperApron + 0.004, 11.62, 0.015, 0.008, 5.74, 0x8a8780, F.Stone);
  }
  for (let i = -4; i <= 4; i++)
    b.box(0, summitHeight + 0.004, i * 1.26, 15.09, 0.008, 0.015, 0x8a8780, F.Stone);
  b.tier(0);
  const iron = 0x39352d;
  for (const { start, stop, bottom, top, steps } of flights) {
    const middle = (start + stop) * 0.5,
      length = start - stop;
    const slope = Math.atan2(top - bottom, length);
    const ramp = Math.hypot(length, top - bottom);
    for (let i = 0; i < steps; i++) {
      const z = start - (i + 0.5) * stair.tread,
        y = bottom + (i + 1) * stair.rise;
      b.box(0, y - 0.6, z, stair.width, 1.2, stair.tread + 0.001, granite, F.Stone);
      b.tier(1);
      b.box(0, y - 0.026, z + stair.tread / 2, stair.width, 0.052, 0.035, 0xdcd9d1, F.Stone);
      b.box(
        0,
        y - 0.108,
        z + stair.tread / 2 + 0.002,
        stair.width,
        0.051,
        0.014,
        0x8a827a,
        F.Stone,
      );
      if (i % 2 === 0) b.box(0, y + 0.003, z, 0.013, 0.006, stair.tread, 0x847d73, F.Stone);
      b.tier(0);
    }
    for (const side of [-1, 1]) {
      const x = side * (half + 0.195),
        y = (top + bottom) * 0.5;
      b.box(x, y - 0.31, middle, 0.394, 1.97, ramp + 0.03, tile, F.Masonry, 0, slope);
      b.box(x, y + 0.713, middle, 0.43, 0.099, ramp + 0.08, coping, F.Stone, 0, slope);
    }
    const gap = stair.flight - length;
    if (top < upperApron + 0.001) {
      b.box(0, top - 0.68, stop - gap / 2, stair.width, 1.36, gap, granite, F.Stone);
      for (const side of [-1, 1]) {
        b.box(
          side * (half + 0.195),
          top - 0.31,
          stop - gap / 2,
          0.394,
          2.064,
          gap + 0.12,
          tile,
          F.Masonry,
        );
        b.box(
          side * (half + 0.195),
          top + 0.713,
          stop - gap / 2,
          0.43,
          0.099,
          gap + 0.127,
          coping,
          F.Stone,
        );
      }
    }
  }
  for (const side of [-1, 1]) {
    for (const p of trailLights(side)) {
      b.frame(pavilion);
      const y = p.y,
        z = p.zLocal,
        x = side * p.lateral;
      b.post(x, y + 1.06, z, 0.113, 3.97, iron);
      b.post(x, y + 0.126, z, 0.26, 0.468, iron);
      b.post(x, y + 2.922, z, 0.218, 0.274, iron);
      b.put("cone", x, y + 3.137, z, 0.54, 0.252, 0.54, iron, F.Steel);
      b.put("drum", x, y + 3.411, z, 0.548, 0.463, 0.548, 0xffefcf, F.Lamp);
      b.post(x, y + 3.455, z, 0.58, 0.043, iron);
      b.put("cone", x, y + 3.732, z, 0.65, 0.199, 0.65, iron, F.Steel);
      for (const a of [-1, 1]) b.post(x + a * 0.269, y + 3.411, z, 0.041, 0.492, iron);
    }
  }
  b.frame();
}
