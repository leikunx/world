import { edition } from "./edition";
import { artDoors } from "./arts-square-plan";
import { facade, pi, type Builder } from "./kit";
import { artFloor as y, artCeiling as ceiling, artExhibits, artWest, artEast } from "./hall-plan";

const cream = 0xe6daca,
  dark = 0x5f493c;
export function exhibit(b: Builder, west: boolean) {
  const { x, z, w, d } = west ? artWest : artEast;
  const f = facade(b, x, z, west ? 0 : pi / 2);
  const length = west ? w : d;
  for (const side of [-1, 1]) {
    const v = side * ((west ? d : w) / 2 - 0.433);
    // Continue both the wall lining and the skirting on either side of
    // the public doors. Keep individual picture rails outside their jambs.
    const gap =
      !edition && side === (west ? 1 : -1)
        ? west
          ? artDoors.west - x
          : z - artDoors.east
        : undefined;
    const span = length / 2 - 0.32;
    const runs =
      gap === undefined
        ? [[-span, span] as const]
        : [[-span, gap - 1.65] as const, [gap + 1.65, span] as const];
    for (const [l, r] of runs) {
      f("block", cream, (l + r) / 2, y, v, r - l, ceiling - y, 0.172);
      f("block", dark, (l + r) / 2, y, v - side * 0.087, r - l, 0.161, 0.132);
    }
    for (let i = -2; i <= 2; i++) {
      const u = i * length * 0.183;
      if (gap !== undefined && Math.abs(u - gap) < 2.95) continue;
      f("block", dark, u, y + 0.69, v - side * 0.116, 2.53, 1.75, 0.128);
      f("block", 0xf2e6cd, u, y + 0.76, v - side * 0.202, 2.38, 1.61, 0.061);
      f("block", 0x8da7aa, u, y + 0.85, v - side * 0.249, 2.17, 1.42, 0.042);
      if (!b.low)
        for (let j = -2; j <= 2; j++)
          f(
            "block",
            [0x6c8582, 0xb0a28b, 0x8c7e72][Math.abs(j + i) % 3]!,
            u + 0.38 * j,
            y + 0.87,
            v - side * 0.279,
            0.39,
            0.48 + 0.21 * Math.cos(i + j),
            0.029,
          );
    }
  }
  for (const obj of artExhibits(west)) {
    const e = facade(b, obj.x, obj.z, west ? 0 : pi / 2);
    e("block", 0x886854, 0, y, 0, 4.38, 0.26, 0.79);
    e("block", cream, 0, y + 0.26, 0, 4.16, 1.92, 0.32);
    e("block", dark, 0, y + 2.18, 0, 4.36, 0.09, 0.46);
    for (const side of [-1, 1]) {
      e("block", 0x7c9598, 0, y + 0.73, side * 0.188, 3.5, 1.12, 0.07);
      for (let k = -2; k <= 2; k++) {
        e("block", 0x964835, k * 0.49, y + 0.76, side * 0.253, 0.41, k === 0 ? 0.91 : 0.52, 0.081);
        e("block", cream, k * 0.49, y + 1.23, side * 0.294, 0.47, 0.07, 0.098);
      }
    }
  }
  for (let i = -2; i <= 2; i++) {
    const u = i * length * 0.18;
    f("block", 0x615b55, u, ceiling - 0.09, 0, 0.09, 0.107, 13.44);
    for (const v of [-5.7, -2.9, 2.9, 5.7]) {
      f("column", dark, u, ceiling - 0.29, v, 0.22, 0.2, 0.22);
      f("column", 0xffebbd, u, ceiling - 0.31, v, 0.19, 0.025, 0.19, "lantern");
    }
  }
}
