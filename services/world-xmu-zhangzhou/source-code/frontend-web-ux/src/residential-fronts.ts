import { Pieces, Finish as F, white, stone, glass } from "./kit";
import { blocks } from "./sport-model";
import { halls, truss } from "./residential-sites";
import { local, type Wing } from "./survey";

export function hallFront(b: Pieces, wing: Wing) {
  const hall = halls.find((h) => h.wing === wing);
  if (!hall) return;
  blocks(b, hall, hall.parts);
  // The painted approach starts below the stair and extends to the
  // inner walk. It does not cover the inside of the steps.
  b.frame(hall);
  const length = hall.end - hall.d;
  b.box(
    0,
    0.013,
    hall.d + length / 2,
    Math.min(7.6, hall.w - 0.5),
    0.026,
    length,
    0xc5beb2,
    F.Stone,
  );
  b.frame();
}

export function towerCrown(b: Pieces, p: Wing) {
  blocks(b, p, truss, p.h);
  // J23-01 and J23-32: two sets of three round heads in each half of the
  // long elevation. Dark openings and raised surrounds sit behind the eaves.
  for (const side of [-1, 1]) {
    const edge = local(p, 0, side * (p.d / 2 + 0.395));
    b.frame({ ...edge, yaw: p.yaw + (side < 0 ? Math.PI : 0) });
    b.box(0, p.h - 1.485, 0, p.w, 2.98, 0.365, 0xe3dcd0);
    const step = p.w / 13;
    for (const bank of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        const x = bank * (j + 0.69 + (j >= 3 ? 0.24 : 0)) * step;
        const span = step * 0.726,
          y = p.h - 1.344;
        b.box(x, y - 0.464, 0.207, span, 0.998, 0.166, glass, F.Glazing);
        b.put("drum", x, y, 0.205, span, 0.171, span, glass, F.Glazing, 0, Math.PI / 2);
        b.box(x, y - 1.025, 0.244, span + 0.126, 0.141, 0.213, stone, F.Stone);
        b.box(x, y - 1.26, 0.236, span, 0.115, 0.153, 0x9a5040);
        b.tier(1);
        for (const s of [-1, 1])
          b.box(x + (s * span) / 2, y - 0.501, 0.325, 0.111, 1.044, 0.175, white);
        for (let i = 0; i < 7; i++) {
          const a = ((i + 0.5) * Math.PI) / 7;
          b.box(
            x + (Math.cos(a) * span) / 2,
            y + (Math.sin(a) * span) / 2,
            0.325,
            span * 0.237,
            0.114,
            0.169,
            white,
            F.Masonry,
            0,
            0,
            a + Math.PI / 2,
          );
        }
        b.tier(0);
      }
    }
  }
  b.frame(p);
}
