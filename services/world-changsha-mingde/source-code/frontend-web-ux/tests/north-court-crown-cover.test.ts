import { expect, test } from "bun:test";
import { Box3, MeshBasicMaterial, Vector3 } from "three";
import { revisedGround } from "../src/edition";
import { tree } from "../src/grove";
import { Builder, type Library } from "../src/kit";
import { inCourtBounds, northCourtPlanting } from "../src/north-court-plan";
import { northCourtTrees, trees, type Tree } from "../src/plantings";

const originalRadii = [
  [140001, 1.72],
  [140002, 1.3],
  [140011, 1.7],
  [140022, 1.6],
  [140023, 0.67],
] as const;
const materials = Object.fromEntries(
  ["plain", "leaves", "bark", "shadow"].map((name) => [name, new MeshBasicMaterial({ name })]),
);
const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));

function crownBounds(plant: Tree, low: boolean) {
  const builder = new Builder({ materials } as unknown as Library, low);
  tree(builder, plant);
  const crown = new Box3();
  for (const { mat, matrices } of builder.items.values()) {
    if (mat.name !== "leaves") continue;
    for (const matrix of matrices) crown.union(unit.clone().applyMatrix4(matrix));
  }
  return crown;
}

test("broader north-court crowns stay inside existing beds in both tiers", () => {
  for (const [seed, originalRadius] of originalRadii) {
    if (!revisedGround) {
      expect(trees.some((plant) => plant.seed === seed)).toBeFalse();
      continue;
    }
    const plant = northCourtTrees.find((tree) => tree.seed === seed)!;
    const bed = northCourtPlanting.find((plot) => inCourtBounds(plant.x, plant.z, plot))!;
    for (const low of [true, false]) {
      const before = crownBounds({ ...plant, r: originalRadius }, low).getSize(new Vector3());
      const after = crownBounds(plant, low);
      const span = after.getSize(new Vector3());
      expect(span.x * span.z, String(seed)).toBeGreaterThan(before.x * before.z * 1.08);
      expect(inCourtBounds(after.min.x, after.min.z, bed, 0.1)).toBeTrue();
      expect(inCourtBounds(after.max.x, after.max.z, bed, 0.1)).toBeTrue();
    }
  }
});
