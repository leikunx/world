import data from "../../../data/survey/gallery-links.json";
import type { Pieces } from "./kit";
import { Finish as F } from "./finish-kind";

// X1 connects the second floors. The pilotis and the artwork in the
// covered passage above them belong to two different walking levels.
export const galleryBase = data.deck;
export const galleryLevel = galleryBase + 0.036;
export const colonnades = data.links.map((q) => q.span as [number, number, number]);
export const archProfile = data.profile;
export function arcadeBays(left: number) {
  const { axes } = data.links.find((q) => q.span[0] === left)!;
  return axes.map((x, i) => {
    const pitch = (axes[i + 1] ?? x) - x;
    return { x, pitch, center: x + pitch / 2 };
  });
}

export function galleryAt(x: number, z: number) {
  if (z < -11 || z > 6 || x < -129 || x > 134) return;
  return colonnades.find(([a, end, t]) => x >= a && x <= end && Math.abs(z - t) < 1.7);
}
export function lowerLinks(b: Pieces) {
  b.frame();
  for (const [left, right, z] of colonnades) {
    const c = (left + right) / 2,
      w = right - left;
    b.box(c, 0.018, z, w, 0.036, 3.73, 0xa4998e, F.Stone);
    b.box(c, data.deck - 0.164, z, w, 0.328, 4.19, 0xddccb1, F.Paint);
    for (const { x, pitch, center } of arcadeBays(left)) {
      for (const side of [-1, 1]) {
        const t = z + side * 1.86;
        b.box(x, 0.186, t, data.stone, 0.372, 0.77, 0xa79a81, F.Stone);
        b.box(x, 1.664, t, 1.46, 2.8, 0.55, 0xc7beaa, F.Stone);
        b.box(x, 2.91, t, 0.95, 4.99, 0.624, 0xbe502d, F.Brick);
        if (pitch) {
          b.put(
            "spandrel",
            center,
            3.513,
            t,
            pitch - 0.92,
            0.986,
            0.519,
            0xc35333,
            F.Brick,
            0,
            0,
            Math.PI,
          );
          // Horizontal beam on the inner side of the vault.
          b.box(center, 3.702, t - side * 0.24, pitch, 0.119, 0.31, 0xdecbb2, F.Paint);
        }
        b.tier(1);
        b.box(x, 0.385, t, 1.53, 0.113, 0.82, 0xe3d0ab, F.Stone);
        b.box(x, 0.507, t, 1.016, 0.19, 0.683, 0xe6d1b8, F.Stone);
        b.box(x, 3.032, t, 1.53, 0.153, 0.6, 0xebdec4, F.Stone);
        b.box(x, 3.04, t + side * 0.355, 0.229, 0.093, 0.169, 0x5b5148, F.Steel);
        b.box(x, 3.026, t + side * 0.428, 0.188, 0.055, 0.069, 0xffebc6, F.Lamp);
        b.box(
          x,
          4.849,
          t + side * 0.327,
          0.174,
          0.174,
          0.054,
          0xded5c0,
          F.Stone,
          0,
          0,
          Math.PI / 4,
        );
        b.tier(0);
      }
      if (pitch) {
        b.box(x, 3.551, z, 0.529, 0.416, 3.617, 0xe3d7bd, F.Paint);
        b.tier(1);
        b.box(center, 3.711, z, 1.572, 0.085, 0.246, 0x534a44, F.Steel);
        b.box(center, 3.652, z, 1.412, 0.052, 0.19, 0xffebbe, F.Lamp);
        b.tier(0);
      }
    }
  }
}
export function gallerySolids(
  add: (x: number, z: number, w: number, d: number, high: number, low?: number) => void,
) {
  for (const [a, end, z] of colonnades) {
    const c = (a + end) * 0.5,
      w = end - a;
    add(c, z, w, 4.19, galleryLevel, 3.34);
    add(c, z, w, 5, data.deck + 5.19, data.deck + 2.55);
    for (const x of [a, end]) add(x, z, 0.526, 3.68, data.deck + 3.43);
    for (const side of [-1, 1]) {
      const edge = z + side * 1.86;
      add(c, edge, w, 0.53, data.deck + 3.3, 3.02);
      for (const { x } of arcadeBays(a)) add(x, edge, data.stone, 0.791, 3.08);
    }
  }
}
