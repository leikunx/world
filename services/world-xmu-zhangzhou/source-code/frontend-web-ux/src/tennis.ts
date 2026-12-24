import { blocks } from "./sport-model";
import { Finish as F, type Pieces } from "./kit";
import { local, type Wing } from "./survey";
import shell from "../../../data/survey/tennis-hall.json";

// J21-18/19. Five full-height glazed bays with light piers, two entrance
// canopies and repeating openwork grilles at the eaves. The unseen return
// face is a design estimate. The exterior doors remain shut.
export function tennisHall(b: Pieces, p: Wing) {
  blocks(b, p, shell);
  const dark = 0x303c47;
  for (let f = 0; f < 4; f++) {
    const yaw = p.yaw + (f * Math.PI) / 2;
    const pitch = ((f % 2 ? p.d : p.w) - 3) / 5;
    const edge = (f % 2 ? p.w : p.d) / 2;
    const pose = { x: p.x, z: p.z, yaw };
    for (let i = -2; i <= 2; i++) {
      const place = local(pose, pitch * i, edge);
      b.frame({ ...place, yaw }, 1);
      const w = pitch - 0.8;
      const door = f === 0 && Math.abs(i) === 1;
      for (let j = -2; j <= 2; j++) {
        b.box((w * j) / 5, 8.77, -0.08, 0.078, 8.97, 0.12, dark, F.Steel);
        if (!door) b.box((w * j) / 5, 2.17, -0.08, 0.083, 3.39, 0.13, dark, F.Steel);
      }
      for (let j = 1; j <= 5; j++) b.box(0, 4.34 + 1.48 * j, -0.075, w, 0.076, 0.13, dark, F.Steel);
      if (!door) b.box(0, 2.73, -0.075, w, 0.08, 0.134, dark, F.Steel);
      b.tier(2);
      for (let k = -9; k <= 9; k++)
        b.box((k * w) / 20, 14.95, -0.038, 0.12, 2.2, 0.26, 0xded9c8, F.Paint);
      if (door) {
        for (const s of [-1, 1]) {
          b.box(2.38 * s, 5.01, 1.39, 0.064, 0.61, 1.98, 0x585d61, F.Steel, 0, -0.07);
          b.box(0, 1.46 + s * 0.22, -0.17, 3.61, 0.073, 0.13, dark, F.Steel);
        }
      }
    }
  }
  b.frame();
}
