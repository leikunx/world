import {
  links,
  linkPiers,
  walks,
  walkPost,
  linkLevel,
  residencePaths,
  westOpening,
} from "./covered-plan";
import type { Builder } from "./kit";

const ivory = 0xf7eedc,
  brick = 0xc46846;

// A thin metal bezel sits flush with the plaster. Only the diffuser lights
// up at dusk. Both parts reuse existing Sculta instances and materials.
function downlight(b: Builder, x: number, y: number, z: number) {
  b.add("column", 0x867664, x, y - 0.024, z, 0.347, 0.026, 0.347);
  b.add("column", 0xffedd0, x, y - 0.027, z, 0.267, 0.012, 0.267, 0, "lantern");
}
function pier(b: Builder, x: number, z: number, top: number) {
  b.box(brick, x, 0, z, 0.52, top, 0.52, 0, "brick");
  b.box(0x998c77, x, 0, z, 0.64, 0.225, 0.64, 0, "stone");
  if (!b.low) b.box(0xc9b399, x, 0.223, z, 0.59, 0.042, 0.59);
  b.box(ivory, x, top - 0.38, z, 0.61, 0.27, 0.61);
  b.add("panel", 0xffffff, x, 0.132, z, 1.57, 0.003, 1.57, 0, "shadow");
}

export function coveredWalk(b: Builder) {
  for (const { x, z, half, step, bays } of walks) {
    for (let i = 0; i <= bays; i++) {
      for (const sign of [-1, 1]) {
        if (walkPost(step > 0, sign, i)) pier(b, x + sign * half, z + i * step, 4.12);
      }
      b.box(0xf4dcb9, x, 3.72, z + i * step, 4.37, 0.36, 0.52);
      if (i < bays) downlight(b, x, 3.97, z + (i + 0.5) * step);
    }
    const length = Math.abs(step) * bays,
      middle = z + (step * bays) / 2;
    b.box(0xffe4ba, x, 3.97, middle, 4.75, 0.36, length + 0.85);
    b.add("gable", 0x666565, x, 4.32, middle, length + 1.23, 0.93, 5.27, Math.PI * 0.5, "roof");
    b.box(0xc5b8a4, x, -0.02, middle, 4.17, 0.15, length + 1, 0, "flagstone");
  }
  if (westOpening) {
    // Keep the girder and its bearing plates within the existing overhead
    // collision volume (3.69 m and up). Floor and benches use the same plan.
    const { x, z, span, sill } = westOpening;
    b.box(0xe1d3be, x, 3.7, z, 0.42, 0.61, span);
    b.box(ivory, x, 3.692, z, 0.54, 0.074, span + 0.01);
    b.box(0xc2ad95, x - 0.514, 3.928, z, 0.11, 0.161, span + 0.53);
    for (const side of [-1, 1])
      b.box(ivory, x, 3.699, z + side * (span / 2 - 0.21), 0.64, 0.18, 0.98);
    b.box(
      0xc5b8a4,
      sill.x,
      0.012,
      sill.z,
      sill.width,
      sill.height - 0.012,
      sill.length,
      0,
      "flagstone",
    );
  }
  for (const path of residencePaths)
    b.box(
      0xc5b8a4,
      path.x,
      -0.02,
      path.z,
      path.width,
      linkLevel + 0.02,
      path.depth,
      0,
      "flagstone",
    );
  for (const [left, right, north, south] of links) {
    const x = (left + right) / 2,
      z = (north + south) / 2,
      w = right - left,
      d = south - north;
    const cross = w > d;
    // Flat connecting roofs tuck under the pitched runs and the first
    // storey window sills. Overlapping eaves use different finish levels.
    b.box(0x665c53, x, 3.78, z, w, 0.155, d, 0, "roof");
    b.box(ivory, x, 3.53, z, w, 0.25, d);
    b.box(0xc5b8a4, x, -0.02, z, w, linkLevel + 0.02, d, 0, "flagstone");
    const span = Math.max(w, d),
      bays = Math.ceil(span / 5.9);
    for (let i = 0; i < bays; i++) {
      const mid = span * ((i + 0.5) / bays - 0.5);
      if (Math.min(w, d) > 2.3) downlight(b, x + (cross ? mid : 0), 3.53, z + (cross ? 0 : mid));
      if (i === 0) continue;
      const u = span * (i / bays - 0.5);
      b.box(
        ivory,
        x + (cross ? u : 0),
        3.32,
        z + (cross ? 0 : u),
        cross ? 0.36 : w,
        0.23,
        cross ? d : 0.36,
      );
    }
  }
  for (const [x, z] of linkPiers) pier(b, x, z, 3.56);
}
