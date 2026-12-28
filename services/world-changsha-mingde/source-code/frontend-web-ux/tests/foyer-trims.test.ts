import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { revisedGround } from "../src/edition";
import { artCorner, chord } from "../src/arts-square-plan";
import { artSquare } from "../src/arts-square";
import { artCeiling, artFloor } from "../src/hall-plan";
import { Builder, type Library } from "../src/kit";

test("the pale foyer trims retain narrow profiles and the existing joint line at both detail levels", () => {
  const finishes = ["plain", "brick", "glass", "foyerPane", "paving", "stone", "lantern", "roof"];
  const materials = Object.fromEntries(finishes.map((name, id) => [name, { id, name }]));
  const horizontalSize = new Vector3(chord(artCorner.radius) + 0.015, 0.018, 0.054);
  const uprightSize = new Vector3(0.028, artCeiling - artFloor, 0.07);

  for (const low of [false, true]) {
    const builder = new Builder({ materials } as unknown as Library, low);
    artSquare(builder, () => "plain");
    const blocks = [...builder.items.values()].find(
      ({ shape, mat }) => shape === "block" && mat.name === "plain",
    )!;
    const trims = blocks.matrices.filter((_, i) => blocks.colors[i]!.getHex() === 0xc9d1cf);
    const horizontal = trims.filter(
      (matrix) => new Vector3().setFromMatrixScale(matrix).distanceTo(horizontalSize) < 1e-8,
    );
    const uprights = trims.filter(
      (matrix) => new Vector3().setFromMatrixScale(matrix).distanceTo(uprightSize) < 1e-8,
    );

    // The entrance has its own three-bay fanlight above the silver frame.
    // Its two jamb extensions and two mullions use the same pale finish.
    const fanlightHeight = artCeiling - artFloor - 2.626;
    for (const [width, depth] of [
      [0.127, 0.176],
      [0.095, 0.122],
    ] as const) {
      const profile = new Vector3(width, fanlightHeight, depth);
      const members = trims.filter(
        (matrix) => new Vector3().setFromMatrixScale(matrix).distanceTo(profile) < 1e-8,
      );
      expect(members).toHaveLength(revisedGround ? 2 : 0);
      for (const matrix of members)
        expect(new Vector3().setFromMatrixPosition(matrix).y).toBeCloseTo(
          artCeiling - fanlightHeight / 2,
          8,
        );
    }
    expect(trims).toHaveLength(revisedGround ? 45 : 41);
    expect(horizontal).toHaveLength(20);
    expect(uprights).toHaveLength(21);
    for (const matrix of horizontal) {
      expect(new Vector3().setFromMatrixPosition(matrix).y).toBeCloseTo(artFloor + 1.541, 8);
    }
  }
});
