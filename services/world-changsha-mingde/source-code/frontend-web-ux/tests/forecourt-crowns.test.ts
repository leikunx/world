import { expect, test } from "bun:test";
import { Box3, MeshBasicMaterial, Vector3 } from "three";
import { revisedGround } from "../src/edition";
import { libraryBeds } from "../src/fixtures";
import { tree } from "../src/grove";
import { Builder, type Library } from "../src/kit";
import { allowed } from "../src/navigation";
import { trees } from "../src/plantings";

const materials = Object.fromEntries(
  ["plain", "leaves", "bark"].map((name) => [name, new MeshBasicMaterial({ name })]),
);
const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));

const clipped = trees.filter((plant) => plant.clipped);

test("the clipped crowns match existing forecourt stems and both plantings by the arch", () => {
  expect(clipped).toHaveLength(revisedGround ? 16 : 0);
  if (!revisedGround) return;
  for (const side of [-1, 1]) {
    for (const { x, z } of libraryBeds(side)) {
      expect(clipped.some((plant) => plant.x === x && plant.z === z)).toBeTrue();
      expect(allowed(x, z)).toBeFalse();
      expect(allowed(x, z, 2)).toBeFalse();
      expect(allowed(x, z, 5)).toBeTrue();
    }
    expect(allowed(87, -34 + side * 3)).toBeTrue();
  }
});

test("both detail tiers keep the clipped canopy compact and raised above its trunk", () => {
  for (const plant of clipped) {
    function cardsAt(low: boolean) {
      const builder = new Builder({ materials } as unknown as Library, low);
      tree(builder, plant);
      const trunk = [...builder.items.values()].find(({ mat }) => mat.name === "bark")!;
      const cards = [...builder.items.values()].find(({ mat }) => mat.name === "leaves")!.matrices;
      const core = [...builder.items.values()].find(({ shape }) => shape === "bead")!.matrices;
      expect(trunk.matrices).toHaveLength(1);
      expect(core).toHaveLength(1);
      const stem = unit.clone().applyMatrix4(trunk.matrices[0]!);
      const crown = unit.clone().applyMatrix4(core[0]!);
      for (const card of cards) crown.union(unit.clone().applyMatrix4(card));
      const span = crown.getSize(new Vector3());
      expect(span.x / span.z).toBeWithin(0.85, 1.17);
      expect(span.y / span.x).toBeWithin(0.62, 1.17);
      expect(crown.min.y - stem.min.y).toBeGreaterThan(0.75);
      expect(crown.min.y).toBeLessThan(stem.max.y);
      expect(crown.max.y).toBeWithin(plant.y + plant.h - 0.12, plant.y + plant.h + 0.34);
      return cards;
    }
    const low = cardsAt(true),
      full = cardsAt(false);
    expect(low.length).toBeLessThan(full.length);
    expect(low.every((card) => full.some((other) => card.equals(other)))).toBeTrue();
  }
});
