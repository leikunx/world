import landing from "../../../data/survey/stage-landings.json";
import { blocks } from "./sport-model";
import { Pieces, Finish as F, white, stone, dark, trim } from "./kit";
import type { Wing } from "./survey";
import { archStations as stations, stageRail, audience, audienceFrame } from "./theatre";

// The proscenium faces uphill (local -Z). Each arch is a hollow Sculta
// cross-section, scaled to the station used in the canopy loft.
export function musicPlaza(b: Pieces, p: Wing) {
  const red = 0xaa3047,
    rail = 0x9dabb0,
    frame = 0x571e2c;
  b.frame(p);
  b.put("drum", 0, 0.736, 0, 31.86, 1.472, 23.4, 0x373b42, F.Stone);
  b.put("drum", 0, landing.deck - 0.07, 0, 32.24, 0.14, 23.68, 0x986652, F.Timber);
  b.put("vault", 0, p.h + p.rise / 2, 0, p.w, p.rise, p.d, red, F.Steel);
  for (const [v, s, h] of stations) {
    b.put(
      "rib",
      0,
      p.h - 0.23 + p.rise * h * 0.515,
      v * p.d,
      p.w * s + 0.42,
      p.rise * h * 1.03,
      0.32,
      frame,
      F.Steel,
    );
  }
  // Closed service volume and a recessed screen below the vault.
  b.box(0, 3.98, 3.65, 26.8, 4.88, 8.82, 0xd7d1bf);
  b.box(0, 6.13, 3.64, 26.91, 0.57, 8.92, trim);
  b.box(0, 6.2, -0.86, 11.34, 6.82, 1.49, stone);
  b.box(0, 6.2, -1.64, 10.58, 6.08, 0.12, 0x262127, F.Steel);
  for (const s of [-1, 1]) {
    b.box(7.55 * s, 2.99, -0.79, 2.36, 2.86, 0.18, dark);
    b.box(14.41 * s, 4.04, 1.22, 2.56, 4.86, 6.42, white);
    for (const [v, k] of stations) {
      const x = s * k * p.w * 0.5,
        z = p.d * v;
      b.box(x, 0.31, z, 0.86, 1.2, 0.86, trim, F.Stone);
      b.post(x, 1.54, z, 0.44, 2.01, frame);
      b.put("drum", x, 1.96, z, 0.76, 0.4, 0.76, 0x895e5e, F.Steel);
    }
  }
  b.tier(1);
  for (let j = 1; j < 16; j++) {
    const a = (j * Math.PI) / 16;
    for (let k = 1; k < stations.length; k++) {
      const [z0, w0, h0] = stations[k - 1]!,
        [z1, w1, h1] = stations[k]!;
      const dx = (w1 - w0) * p.w * 0.5 * Math.cos(a);
      const dz = (z1 - z0) * p.d;
      const dy = (h1 - h0) * p.rise * Math.sin(a);
      const length = Math.hypot(dx, dz, dy);
      b.box(
        (w0 + w1) * p.w * 0.25 * Math.cos(a),
        p.h + (h0 + h1) * p.rise * 0.5 * Math.sin(a),
        (z0 + z1) * 0.5 * p.d,
        0.116,
        0.128,
        length + 0.12,
        frame,
        F.Steel,
        Math.atan2(dx, dz),
        -Math.asin(dy / length),
      );
    }
  }
  for (let i = -4; i <= 4; i++) {
    b.box(i * 2.4, 6.47, -1, 0.42, 0.6, 0.55, 0x302b32, F.Steel);
    b.box(i * 2.4, 6.41, -1.29, 0.27, 0.26, 0.06, i % 2 ? 0xf59b72 : 0xc6ceff, F.Lamp);
  }
  // A balustrade wraps the elliptical stage lip, dipping down to the water.
  for (const q of stageRail()) {
    b.post(q.fromX, 1.257, q.fromZ, 0.081, 1.02, rail);
    for (const y of [1.604, 1.761])
      b.box(q.x, y, q.z, q.length, 0.057, 0.05, white, F.Steel, q.yaw);
  }
  blocks(b, p, landing.facade);
  // Kept outside the shell owner. The survey measures exterior walls
  // and the roof, never the open-air garden and its steps.
  const owner = b.owner;
  b.owner = 0;
  blocks(b, p, landing.parts);
  const { rows, half, start, pitch, count, rise, divisions, upper, continuation, nosing } =
    audience;
  b.frame(audienceFrame(p));
  for (let j = 0; j < count + continuation; j++) {
    const z = -(j < count ? start : upper - count * pitch) - (j + 0.5) * pitch,
      top = (j + 1) * rise,
      depth = Math.min(top, 0.54);
    b.tier(0);
    b.box(0, top - depth / 2, z, 2 * half, depth, pitch, 0x974e3d, F.Brick);
    b.tier(1);
    b.box(
      0,
      top + 0.004,
      z - (nosing + 0.004) * 0.5,
      2 * half,
      0.008,
      pitch - nosing - 0.004,
      j % 3 ? 0xd79565 : 0xd08b5b,
      F.Stone,
    );
    b.box(0, top + 0.004, z + (pitch - nosing) / 2, 2 * half, 0.008, nosing, 0x9d423f, F.Stone);
    b.tier(2);
    for (let i = 1; i < 18; i++)
      b.box(half * (i / 9 - 1), top + 0.009, z, 0.009, 0.002, pitch, 0x69443c, F.Stone);
    b.box(0, top + 0.009, z - (nosing + 0.004) * 0.5, 2 * half, 0.002, 0.01, 0x794538, F.Stone);
  }
  for (const row of rows) {
    const [r, begin, piece, w, cap] = row as [number, number, number, number, number];
    for (const s of [-1, 1])
      for (let k = 0; k < divisions; k++) {
        const t = s * (begin + (k + 0.5) * piece),
          x = r * Math.sin(t),
          z = -r * Math.cos(t);
        b.tier(1);
        b.box(x, cap - 0.273, z, w, 0.445, 0.45, 0x867e71, F.Stone, -t);
        b.box(x, cap - 0.03, z, w + 0.006, 0.06, 0.555, 0xd5cdbc, F.Stone, -t);
        b.tier(2);
        b.box(x, cap + 0.002, z, 0.027, 0.004, 0.556, 0x756e61, F.Stone, -t);
      }
  }
  b.owner = owner;
  b.frame();
}
