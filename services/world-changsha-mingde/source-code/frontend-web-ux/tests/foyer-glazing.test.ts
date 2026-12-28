import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { artCorner, bayAngle, chord, frontPosts } from "../src/arts-square-plan";
import { artSquare } from "../src/arts-square";
import { artCeiling, artFloor } from "../src/hall-plan";
import { Builder, type Library } from "../src/kit";

test("foyer glass keeps its openings and adds fittings at the three door-side joints", () => {
  const finishes = ["plain", "brick", "glass", "foyerPane", "paving", "stone", "lantern", "roof"];
  const materials = Object.fromEntries(finishes.map((name, id) => [name, { id, name }]));
  const height = artCeiling - artFloor;
  const jointHeight = artFloor + 1.541;
  const { x, z, radius } = artCorner;
  for (const low of [false, true]) {
    const builder = new Builder({ materials } as unknown as Library, low);
    artSquare(builder, () => "plain");
    const parts = [...builder.items.values()].flatMap((set) =>
      set.matrices.map((matrix) => ({
        shape: set.shape,
        finish: set.mat.name,
        position: new Vector3().setFromMatrixPosition(matrix),
        dimensions: new Vector3().setFromMatrixScale(matrix),
      })),
    );
    const pieces = (shape: string, width: number, height: number, depth: number) =>
      parts.filter(
        (part) =>
          part.shape === shape &&
          part.dimensions.distanceTo(new Vector3(width, height, depth)) < 1e-8,
      );
    expect(parts.filter((part) => part.finish === "foyerPane")).toHaveLength(23);
    const horizontal = pieces("block", chord(radius) + 0.015, 0.018, 0.054);
    expect(horizontal).toHaveLength(20);
    for (const { position } of horizontal) expect(position.y).toBeCloseTo(jointHeight, 8);
    expect(pieces("block", 0.028, height, 0.07)).toHaveLength(21);

    const fixings = pieces("block", 0.038, 0.034, 0.025);
    expect(fixings).toHaveLength(12);
    for (const seam of [15, 16, 17]) {
      const angle = seam * bayAngle - Math.PI / 2;
      const nearby = fixings.filter(({ position }) => {
        const bearing = Math.atan2(position.x - x, position.z - z);
        return Math.abs(bearing - angle) < 0.004;
      });
      expect(nearby).toHaveLength(4);
      for (const { position } of nearby) {
        expect(Math.hypot(position.x - x, position.z - z)).toBeCloseTo(radius + 0.032, 3);
        expect(Math.abs(position.y - jointHeight)).toBeCloseTo(0.032, 8);
      }
    }

    const sleeves = pieces("column", 0.495, 0.36, 0.495);
    expect(sleeves).toHaveLength(2);
    for (const [x, z] of frontPosts) {
      expect(
        sleeves.some(
          ({ position }) => position.distanceTo(new Vector3(x, artFloor + 0.18, z)) < 1e-8,
        ),
      ).toBeTrue();
    }
  }
});
