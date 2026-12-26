import { bedFrame, bedWidth, bedDepth, bedInset } from "./forecourt-plan";
import { shrub } from "./grove";
import type { Builder } from "./kit";

// 002. A dark band curls around the large clipped tree crowns. Leave
// the exposed arc flush with the adjoining paving, including at low LOD.
export function gardenIsland(b: Builder, x: number, z: number, direction: number, r: () => number) {
  const { east, swap, yaw } = bedFrame(x, direction);
  function slab(
    color: number,
    bottom: number,
    height: number,
    trim: number,
    finish: "grass" | "stone",
  ) {
    const w = bedWidth - trim,
      d = bedDepth - trim;
    b.add("forecourtBed", color, x, bottom, z, swap ? d : w, height, swap ? w : d, yaw, finish);
  }
  slab(0xc7bbaa, 0.107, 0.177, 0, "stone");
  slab(0x8eaa47, 0.279, 0.065, 0.37, "grass");
  function plant(
    u: number,
    v: number,
    radius: number,
    height: number,
    color: number,
    heading?: number,
  ) {
    const a = x + east * (u - 0.5) * bedWidth,
      c = z - direction * (v - 0.5) * bedDepth;
    // Low red bedding remains clear of the inscription at the library.
    const low = a > 135.38 && c > -51.9 && c < -45;
    // Thin leaf cards leave holes in the clipped hedge from high flight.
    // The low planted core follows the tangent without covering the curb.
    if (heading !== undefined)
      b.add(
        "bead",
        low ? 0x723828 : color,
        a,
        0.295,
        c,
        2.13,
        low ? 0.163 : 0.33,
        1.11,
        heading,
        "grass",
      );
    shrub(b, a, 0.34, c, radius, low ? 0.21 : height, low ? 0x893f37 : color);
  }
  // Retain 33 pairs of samples per island so that other plaza flowers
  // still receive the same sequence as in earlier versions.
  for (let i = 0; i < 33; i++) {
    const radius = 0.644 + r() * 0.194,
      height = 0.424 + r() * 0.176;
    if (i < 10) {
      const a = 0.148 + (i * 1.262) / 9,
        rad = bedInset + 0.084;
      plant(1 - rad * Math.cos(a), 1 - rad * Math.sin(a), radius * 0.86, height * 0.67, 0x769932);
    } else if (i < 23) {
      const t = (i - 10) / 12;
      plant(
        0.068 + 0.838 * t,
        0.706 - 0.424 * t + 0.099 * Math.sin(2 * Math.PI * t),
        radius * 1.16,
        height,
        t < 0.45 ? 0x65362e : 0x703637,
        Math.atan2(
          direction * bedDepth * (-0.424 + 0.198 * Math.PI * Math.cos(2 * Math.PI * t)),
          east * bedWidth * 0.838,
        ),
      );
    } else {
      const t = (i - 23) / 9;
      plant(0.12 + 0.73 * t, 0.152 + 0.05 * Math.cos(5 * t), radius, height * 0.82, 0x67882e);
    }
  }
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI * 2) / 9;
    plant(
      0.337 + 0.21 * Math.sin(a),
      0.46 + 0.203 * Math.cos(a),
      1.21,
      0.76,
      i % 3 ? 0x466522 : 0x56732b,
    );
  }
}
