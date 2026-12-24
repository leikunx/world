import { Layout, quarterTurn as Q, halfTurn as H, range } from "./layout";
import { chair, lounge } from "./furniture";
import { bands } from "./elements";
import { opening, well } from "./lightwell";
const radius = 5.793;

// Align the deck cutout and balustrade. The floor extends around all four
// approaches. No plate, even an invisible one, crosses the aperture.
export function court(r: Layout, upper: boolean) {
  const w = r.width,
    d = r.depth,
    h = r.height;
  const n = 136,
    step = w / n;
  range(n, step, (x) => {
    const gap = Math.sqrt(Math.max(0, (radius - 0.17) ** 2 - x * x));
    const length = d / 2 - gap;
    for (const sign of [-1, 1])
      r.floor(upper ? "honeyOak" : "parquet", x, sign * (gap + length / 2), step + 0.0001, length);
  });
  r.barrier(0, 0, radius * 2, radius * 2, 0, true, 1.174);
  bands(r, "chalk", 0, 0.359, 0, radius - 0.069, 0.19, 1.563, 0, H * 2, 108);
  bands(r, "putty", 0, 1.146, 0, radius - 0.068, 0.218, 0.064, 0, H * 2, 108);
  bands(r, "atrium", 0, -1.635, 0, radius - 0.086, 0.192, 2.703, 0, H * 2, 96);
  r.round("lagoon", 0, -2.959, 0, 2 * radius, 0.041);
  opening(r, radius + 0.521, w, d, h, !upper);
  well(r, radius + 0.53, h, h + (upper ? 3.044 : 4.416));
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      r.round("chalk", s * 6.732, h / 2, t * 6.402, 0.911, h + 0.08, 0, -s * 0.146);
      r.round("base", s * 6.479, 0.046, t * 6.402, 1.018, 0.092);
      for (let i = 0; i < 4; i++)
        r.barrier(
          s * (6.502 + 0.071 * i),
          t * 6.402,
          1.064,
          1.064,
          0,
          true,
          (i + 1) * 0.508,
          i * 0.508,
        );
    }
  if (upper) {
    range(18, 1.864, (x) => {
      const edge = Math.sqrt(Math.max(0, 6.334 ** 2 - x * x));
      const len = (d / 2 - edge - 0.25) / 4;
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++)
          r.box("lamp", x, h - 0.027, s * (edge + len * (i + 0.5)), 0.058, 0.034, len * 0.841);
    });
    bands(r, "ivory", 0, h - 0.22, 0, radius + 0.904, 0.644, 0.246, 0, 2 * H, 96);
  } else {
    for (const s of [-1, 1])
      for (const u of [-0.328, 0.328]) {
        const x = u,
          z = s * 6.099;
        r.box("navy", x, h + 1.025, z, 0.376, 0.926, 0.018);
        range(7, 0.088, (v) =>
          r.box("brick", x, h + 0.877 + v, z - s * 0.015, 0.376, 0.043, 0.018),
        );
        r.box("navy", x - 0.087, h + 1.316, z - s * 0.035, 0.203, 0.296, 0.023);
      }
  }
}

export function readingRing(r: Layout, upper: boolean) {
  for (const s of [-1, 1]) {
    // Curved reading surface and rows facing the void.
    const yaw = upper && s < 0 ? H : Q * s;
    const amax = upper ? 0.751 : 1.018;
    r.at(0, 0, yaw, () => {
      bands(
        r,
        upper ? "birch" : "ivory",
        0,
        0.762,
        0,
        radius + 0.326,
        0.679,
        0.074,
        -amax,
        amax,
        35,
      );
      range(upper ? 10 : 13, upper ? 0.149 : 0.158, (a, i) => {
        r.at(0, 0, a, () => {
          r.barrier(0, 6.093, 1.077, 0.7, 0, false, 0.802);
          if (i % 2 === 0) r.box("putty", 0, 0.372, 6.126, 0.059, 0.731, 0.514);
          r.box("silver", 0, 0.803, 5.969, 0.218, 0.013, 0.069);
          if (upper && i % 3 === 1) {
            r.round("chrome", 0, 1.032, 5.968, 0.031, 0.463);
            r.round("warm", 0, 1.257, 5.968, 0.302, 0.243);
          }
          chair(r, 0, 6.911, 0, upper ? "graphite" : "ivory", upper ? "chrome" : "silver", upper);
        });
      });
    });
    if (upper) {
      r.at(0, 0, s > 0 ? 0 : -Q, () =>
        range(5, 0.249, (a) => r.at(0, 0, a, () => lounge(r, 0, 6.149, 1.491, "denim"))),
      );
    }
  }
}
