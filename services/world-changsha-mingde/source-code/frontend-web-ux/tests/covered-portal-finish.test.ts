import { expect, test } from "bun:test";
import { MeshBasicMaterial } from "three";
import { walks } from "../src/covered-plan";
import { coveredWalk } from "../src/covered-walk";
import { Builder, type Library } from "../src/kit";
import { wallPortal } from "../src/wall-plan";

const materials = Object.fromEntries(
  ["plain", "flagstone", "path", "brick", "stone", "shadow", "lantern", "roof"].map((name) => [
    name,
    new MeshBasicMaterial({ name }),
  ]),
);

test.each([true, false])(
  "the current north crossing shows the observed east finishes (low=%s)",
  (low) => {
    const builder = new Builder({ materials } as unknown as Library, low);
    coveredWalk(builder);
    const parts = [...builder.items.values()]
      .filter(({ shape, mat }) => shape === "block" && mat.name === "plain")
      .flatMap(({ matrices, colors }) =>
        matrices.map(({ elements }, i) => ({ elements, tint: colors[i]!.getHex() })),
      );

    const { x, half } = walks[0];
    const { north, south, width, beamTop } = wallPortal;
    const plaques = parts.filter(({ tint }) => tint === 0x996b44);
    expect(plaques).toHaveLength(2);
    for (const [z, ratio] of [
      [north, 0.41],
      [south, 0.48],
    ] as const) {
      const plaque = plaques.find(({ elements }) => elements[14] === z)!.elements;
      expect(plaque[10] / width).toBeCloseTo(ratio, 8);
      expect(plaque[12] - plaque[0] / 2).toBeCloseTo(x + half + width / 2, 2);
      const strokes = parts.filter(
        ({ tint, elements }) =>
          (tint === 0x1f8765 || tint === 0x449c79) && Math.abs(elements[14] - z) < width / 2,
      );
      expect(strokes).toHaveLength(48);
      for (const { elements } of strokes)
        expect(Math.abs(elements[14] - z) + elements[10] / 2).toBeLessThan(plaque[10] / 2);
    }

    const rails = parts.filter(({ tint }) => tint === 0x4d5551).map(({ elements }) => elements);
    expect(rails).toHaveLength(8);
    const bar = rails.find((part) => part[10] > 1)!;
    const bottom = (part: typeof bar) => part[13] - part[5] / 2;
    expect(bar[14]).toBeCloseTo((north + south) / 2, 8);
    expect(bar[10]).toBeGreaterThan(south - north);
    for (const part of rails) {
      expect(part[12]).toBeCloseTo(x + 2.49, 8);
      if (part === bar) continue;
      expect(bottom(part)).toBeCloseTo(beamTop, 8);
      expect(bottom(part) + part[5]).toBeCloseTo(bottom(bar), 8);
      expect(Math.abs(part[14] - bar[14]) + part[10] / 2).toBeLessThan(bar[10] / 2);
    }
  },
);
