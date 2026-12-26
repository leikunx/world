import { earthApronFill, pitchY } from "./field-plan";
import { beams, frameLegs, hardCourt, shafts, stepRise, treads, upperYard } from "./apron";
import { laterBend } from "./edition";
import { rubberTop } from "./exercise-plan";
import type { Builder } from "./kit";
import type { Point } from "./site";

export const apronProfiles = {
  apronFill: earthApronFill,
  hardCourt,
  upperYard,
  stepLip: treads[0]!,
  stepDeck: treads[1]!,
};
export type Profile = keyof typeof apronProfiles;
const extent = (ring: Point[]) => {
  const xs = ring.map((p) => p[0]),
    zs = ring.map((p) => p[1]);
  const x = Math.min(...xs),
    z = Math.min(...zs),
    w = Math.max(...xs) - x,
    d = Math.max(...zs) - z;
  return [x + w / 2, z + d / 2, w, d] as const;
};
// Restore the measured footprint after the loader normalizes each kit solid.
function profile(b: Builder, key: Profile, color: number, top: number, h: number) {
  const [x, z, w, d] = extent(apronProfiles[key]);
  b.add(
    key,
    color,
    x,
    top - h,
    z,
    w,
    h,
    d,
    0,
    key === "upperYard" || key === "hardCourt" ? "paving" : "path",
  );
}

export function apron(b: Builder) {
  if (!laterBend) {
    profile(b, "apronFill", 0x9eb371, 0, 3);
    return;
  }
  profile(b, "upperYard", 0xe0ddd0, 0.058, 0.055);
  profile(b, "hardCourt", 0xc7c5bb, pitchY + 0.012, 0.032);
  for (const [i, key] of (["stepLip", "stepDeck"] as const).entries()) {
    const top = pitchY + (i + 1) * stepRise;
    profile(b, key, 0x295645, top - 0.04, 0.126);
    profile(b, key, i ? 0x879c89 : 0x477966, top, 0.04);
  }
  let i = 0;
  for (const [x, z, h] of [...shafts, ...frameLegs]) {
    if (i < shafts.length && i % 3 !== 1)
      b.add(
        "column",
        0xa25b4d,
        x + 0.07,
        rubberTop + 0.001,
        z - 0.016,
        0.69,
        0.003,
        0.48,
        0,
        "path",
      );
    b.add("column", 0x59645c, x, rubberTop + 0.003, z, 0.27, 0.026, 0.27);
    b.add("column", 0x59645c, x, rubberTop + 0.025, z, 0.151, 0.134, 0.151);
    b.add("column", 0x34413e, x, rubberTop + 0.139, z, 0.108, h - 0.139, 0.108);
    b.add("column", 0x59645c, x, rubberTop + h - 0.017, z, 0.119, 0.029, 0.119);
    if (!b.low)
      for (const k of [-1, 1])
        b.add("column", 0xadb0a1, x + k * 0.103, rubberTop + 0.029, z, 0.021, 0.018, 0.021);
    i++;
  }
  for (const [x, z, a, c, h] of beams)
    b.beam("block", 0xd7d4ae, [x, rubberTop + h, z], [a, rubberTop + h, c], 0.093, 0.1);
}
