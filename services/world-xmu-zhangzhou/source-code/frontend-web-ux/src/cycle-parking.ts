import { noise } from "./survey";
import { type Pieces, Finish as F } from "./kit";
import { bicycles } from "./site-plan";

// J03-19, Zhishan Square. A low-detail stationary assembly is shared by
// the racks. The actual rider's drivetrain and steering stay independent.
const colours = [0x185c50, 0x7b8791, 0x2e373c, 0x694148, 0xc9c1ac, 0x345f7a];
const rubber = 0x272625;
const rim = 0xc5c4bb;
export function bicycleParking(b: Pieces) {
  const random = noise(30019);
  for (const bicycle of bicycles) {
    const colour = colours[Math.floor(random() * colours.length)]!;
    const seat = 0.811 + random() * 0.179;
    b.frame(bicycle, 1);
    function pipe(z0: number, y0: number, z1: number, y1: number, c = colour, r = 0.043) {
      b.box(
        0,
        (y0 + y1) / 2,
        (z0 + z1) / 2,
        r,
        r,
        Math.hypot(z1 - z0, y1 - y0) + 0.008,
        c,
        F.Steel,
        0,
        -Math.atan2(y1 - y0, z1 - z0),
      );
    }
    for (const a of [-0.49, 0.49]) {
      b.put("tyre", 0, 0.329, a, 0.662, 0.662, 0.662, rubber, F.Steel);
      b.tier(2);
      b.put("tyre", 0, 0.329, a, 0.594, 0.594, 0.594, rim, F.Steel);
      b.box(0, 0.33, a, 0.16, 0.072, 0.072, 0x545958, F.Steel);
      for (let k = 0; k < 6; k++)
        b.box(0, 0.33, a, 0.012, 0.011, 0.57, 0x919795, F.Steel, 0, (k * Math.PI) / 6);
      b.tier(1);
    }
    pipe(-0.49, 0.33, -0.34, 1.079);
    pipe(-0.395, 0.762, 0.03, 0.302);
    pipe(0.03, 0.302, 0.184, seat, rim, 0.036);
    pipe(0.49, 0.33, 0.03, 0.302);
    pipe(0.49, 0.33, 0.155, 0.741, colour, 0.033);
    pipe(-0.39, 0.753, 0.105, random() < 0.53 ? 0.548 : 0.727, colour, 0.034);
    b.box(0, seat, 0.179, 0.181, 0.089, 0.277, rubber, F.Timber);
    b.box(0, 1.079, -0.34, 0.56, 0.042, 0.04, rim, F.Steel);
    for (const s of [-1, 1])
      b.box(s * 0.258, 1.08, -0.299, 0.142, 0.051, 0.052, rubber, F.Paint, -0.41 * s);
    b.tier(2);
    b.put("post", 0, 0.302, 0.03, 0.175, 0.098, 0.175, 0x5f6363, F.Steel, 0, 0, Math.PI / 2);
    b.box(0, 0.293, 0.271, 0.087, 0.083, 0.465, colour, F.Steel);
    b.box(0.14, 0.31, 0.17, 0.097, 0.036, 0.093, rubber, F.Steel);
    if (random() < 0.42) {
      b.box(0, 0.78, -0.607, 0.39, 0.043, 0.325, 0x44484c, F.Steel);
      for (const j of [-1, 1]) {
        b.box(j * 0.185, 0.862, -0.607, 0.022, 0.193, 0.32, 0x434849, F.Steel);
        b.box(0, 0.862, -0.607 + j * 0.147, 0.377, 0.193, 0.026, 0x555857, F.Steel);
      }
    }
  }
  b.frame();
}
