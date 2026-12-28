import { track, offset } from "./fixtures";
import { facade, type Builder, type Facade, type Material } from "./kit";
import { rostrum as r, landing, standSteps, deck } from "./hall-plan";
import { inscription } from "./materials";
import { revisedGround } from "./edition";
import { standSlab } from "./stand-shape";
import { standRearFrame } from "./stand-canopy";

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
  const recess = revisedGround ? 0.24 : 0;
  f(
    "block",
    rose,
    face - recess / 2,
    0,
    0,
    r.inner - r.rear - recess,
    deck - 0.18,
    r.edge * 2,
    "brick",
  );
  if (revisedGround) stageFace(f, rose, stone);
  f("block", stone, face, deck - 0.18, 0, r.inner - r.rear, 0.18, r.edge * 2, "stone");
  if (revisedGround) standRearFrame(f);
  else f("block", 0xebe2d6, r.rear + 0.2, deck, 0, 0.5, 6.99, r.edge * 2);
  f("block", 0xb97559, r.inner, deck, 0, 0.27, 0.88, 2 * landing, "brick");
  f("block", stone, r.inner, deck + 0.88, 0, 0.36, 0.11, 2 * landing + 0.19);
  f("block", 0xffffff, r.inner + 0.165, deck + 0.063, 0, 8.43, 0.795, 0.071, plaque, Math.PI / 2);
  for (const side of [-1, 1]) {
    if (!revisedGround) f("block", 0x8c6048, r.inner + 0.046, 0.15, side * 1.38, 0.134, 2.31, 1.78);
    f("block", 0x725e53, r.rear + 0.52, deck + 0.32, side * 7.62, 0.16, 2.97, 3.24);
    f("block", 0x907263, r.rear + 0.616, deck + 0.26, side * 7.62, 0.174, 3.18, 0.18);
    f("block", 0x977663, r.rear + 0.625, deck + 3.27, side * 7.62, 0.18, 0.16, 3.68);
    const depth = r.edge - landing;
    const soffit = revisedGround ? deck - 0.33 : 0;
    f("block", stone, mid, soffit, side * (landing + depth / 2), w, deck - soffit, depth, "stone");
    const railCenter = side * (landing + depth / 2);
    if (revisedGround) {
      for (const [height, thickness] of [
        [0.52, 0.046],
        [0.97, 0.075],
      ] as const)
        f(
          "block",
          rail,
          r.front,
          deck + height - thickness / 2,
          railCenter,
          0.06,
          thickness,
          depth,
        );
      const count = b.low ? 7 : 13;
      for (let i = 0; i < count; i++) {
        const v = landing + (depth * i) / (count - 1);
        f("block", rail, r.front, deck, side * v, 0.054, 0.96, 0.054);
      }
    } else {
      f("block", rose, r.front, deck, railCenter, 0.2, 0.83, depth, "brick");
      f("block", stone, r.front, deck + 0.83, railCenter, 0.28, 0.12, depth);
    }
    const first = standSteps[10]!;
    const middleA = r.foot + 10 * r.run;
    const middleZ = r.foot + 12 * r.run;
    const middleY = first.y - 0.16;
    const bottom = r.start + 0.018;
    const top = deck - 0.16;
    const slabHeight = (v: number) => {
      if (v < middleA) return bottom + ((middleY - bottom) * (v - r.foot)) / (middleA - r.foot);
      if (v < middleZ) return middleY;
      return middleY + ((top - middleY) * (v - middleZ)) / (landing - middleZ);
    };
    if (revisedGround) {
      const slabs = [
        [r.foot, middleA],
        [middleA, middleZ],
        [middleZ, landing],
      ] as const;
      for (const [from, to] of slabs) {
        const a = [side * from, slabHeight(from)] as const;
        const z = [side * to, slabHeight(to)] as const;
        const [start, end] = side > 0 ? [a, z] : [z, a];
        standSlab(b, mid, w - 0.04, start, end, stone);
      }
    }
    for (const s of standSteps) {
      const base = revisedGround ? slabHeight(s.v - r.run / 2) - 0.025 : 0;
      f("block", stone, mid, base, side * s.v, w, s.y - base, r.run, "stone");
      f("block", 0xab927b, mid, s.y - 0.049, side * (s.v - r.run / 2), w + 0.03, 0.034, 0.031);
    }
    const point = (u: number, h: number, v: number) => {
      const [x, z] = offset(track, u, v * side);
      return [x, h, z];
    };
    for (const u of [r.front, r.inner + 0.16]) {
      const first = r.start + r.rise / 2;
      const heights: [number, number][] = revisedGround
        ? [
            [r.foot, first],
            [middleA, middleY + 0.22],
            [middleZ, middleY + 0.22],
            [landing, deck],
          ]
        : [
            [r.foot, first],
            [landing, deck],
          ];
      for (let i = 1; i < heights.length; i++) {
        const [a, lo] = heights[i - 1]!;
        const [z, hi] = heights[i]!;
        b.beam("column", rail, point(u, lo + 0.97, a), point(u, hi + 0.97, z), 0.083);
        b.beam("column", rail, point(u, lo + 0.52, a), point(u, hi + 0.52, z), 0.051);
      }
      for (let k = 0; k < r.count; k += b.low ? 2 : 1) {
        const step = standSteps[k]!;
        f("column", rail, u, step.y, side * step.v, 0.054, 0.96, 0.054);
      }
    }
  }
}

// A 0.24 m recess replaces the two brown rectangles of the old stage front.
// The four dark vertical openings are visible in the field-centre photo.
function stageFace(f: Facade, brick: number, stone: number) {
  const face = r.inner - 0.12;
  const base = 0.65;
  const top = 2.61;
  const fields = [-5.66, -2.75, 2.75, 5.66];
  const width = 0.94;
  f("block", stone, face, 0, 0, 0.24, base, r.edge * 2, "stone");
  f("block", brick, face, top, 0, 0.24, deck - 0.18 - top, r.edge * 2, "brick");
  let from = -r.edge;
  for (const v of fields) {
    const to = v - width / 2;
    f("block", brick, face, base, (from + to) / 2, 0.24, top - base, to - from, "brick");
    f("block", 0x7a766e, r.inner - 0.175, base, v, 0.08, top - base, width);
    f(
      "block",
      0x62767b,
      r.inner - 0.128,
      base + 0.07,
      v,
      0.027,
      top - base - 0.14,
      width - 0.11,
      "glass",
    );
    from = v + width / 2;
  }
  f("block", brick, face, base, (from + r.edge) / 2, 0.24, top - base, r.edge - from, "brick");
}
