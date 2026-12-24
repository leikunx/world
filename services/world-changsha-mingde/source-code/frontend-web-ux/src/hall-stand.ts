import { track, offset } from "./fixtures";
import { facade, type Builder, type Material } from "./kit";
import { rostrum as r, landing, standSteps, deck } from "./hall-plan";
import { inscription } from "./materials";

export function standDeck(
  b: Builder,
  plaque: Material = inscription("坚 苦 真 诚", "#923833", "#fff9de"),
) {
  const f = facade(b, ...track);
  const rose = 0xbd7e69,
    stone = 0xe1d4bd,
    rail = 0x63524d;
  const mid = (r.inner + r.front) / 2,
    w = r.front - r.inner;
  const face = (r.inner + r.rear) / 2;
  f("block", rose, face, 0, 0, r.inner - r.rear, deck - 0.18, r.edge * 2, "brick");
  f("block", stone, face, deck - 0.18, 0, r.inner - r.rear, 0.18, r.edge * 2, "stone");
  f("block", 0xebe2d6, r.rear + 0.2, deck, 0, 0.5, 6.99, r.edge * 2);
  f("block", 0xb97559, r.inner, deck, 0, 0.27, 0.88, 2 * landing, "brick");
  f("block", stone, r.inner, deck + 0.88, 0, 0.36, 0.11, 2 * landing + 0.19);
  f("block", 0xffffff, r.inner + 0.165, deck + 0.063, 0, 8.43, 0.795, 0.071, plaque, Math.PI / 2);
  for (const side of [-1, 1]) {
    f("block", 0x8c6048, r.inner + 0.046, 0.15, side * 1.38, 0.134, 2.31, 1.78);
    f("block", 0x725e53, r.rear + 0.52, deck + 0.32, side * 7.62, 0.16, 2.97, 3.24);
    f("block", 0x907263, r.rear + 0.616, deck + 0.26, side * 7.62, 0.174, 3.18, 0.18);
    f("block", 0x977663, r.rear + 0.625, deck + 3.27, side * 7.62, 0.18, 0.16, 3.68);
    const depth = r.edge - landing;
    f("block", stone, mid, 0, side * (landing + depth / 2), w, deck, depth, "stone");
    f("block", rose, r.front, deck, side * (landing + depth / 2), 0.2, 0.83, depth, "brick");
    f("block", stone, r.front, deck + 0.83, side * (landing + depth / 2), 0.28, 0.12, depth);
    for (const s of standSteps) {
      f("block", stone, mid, 0, side * s.v, w, s.y, r.run, "stone");
      f("block", 0xab927b, mid, s.y - 0.049, side * (s.v - r.run / 2), w + 0.03, 0.034, 0.031);
    }
    const point = (u: number, h: number, v: number) => {
      const [x, z] = offset(track, u, v * side);
      return [x, h, z];
    };
    for (const u of [r.front, r.inner + 0.16]) {
      const first = r.start + r.rise / 2;
      b.beam("column", rail, point(u, first + 0.97, r.foot), point(u, deck + 0.97, landing), 0.083);
      b.beam("column", rail, point(u, first + 0.52, r.foot), point(u, deck + 0.52, landing), 0.051);
      for (let k = 0; k < r.count; k += b.low ? 2 : 1) {
        const step = standSteps[k]!;
        f("column", rail, u, step.y, side * step.v, 0.054, 0.96, 0.054);
      }
    }
  }
}
