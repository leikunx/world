import { expect, test } from "bun:test";
import { Box3, Vector3 } from "three";
import { edition, previousGround } from "../src/edition";
import { Builder, type Library } from "../src/kit";
import { surface } from "../src/navigation";
import {
  hallLevel,
  hallX,
  halfLanding,
  northFace,
  northLobby,
  northStairs,
} from "../src/shuren-plan";
import { shurenCanopy, shurenDeck } from "../src/shuren-shell";

const finishes = ["plain", "brick", "glass", "stone", "roof"];
const materials = Object.fromEntries(finishes.map((name, i) => [name, { id: -1 - i, name }]));
const library = { materials } as unknown as Library;
const block = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));

function blocks(b: Builder) {
  return [...b.items.values()].flatMap(({ shape, mat, matrices, colors }) =>
    shape === "block"
      ? matrices.map((matrix, i) => ({
          bounds: block.clone().applyMatrix4(matrix),
          tint: colors[i]!,
          finish: mat.name,
        }))
      : [],
  );
}

if (!edition) {
  if (previousGround)
    test("the pale north treads meet the eight existing walking heights", () => {
      const b = new Builder(library, false);
      shurenDeck(b);
      const treads = blocks(b)
        .filter(
          ({ bounds, finish }) =>
            finish === "stone" &&
            Math.abs(bounds.min.x - (hallX - halfLanding)) < 1e-6 &&
            Math.abs(bounds.max.x - (hallX + halfLanding)) < 1e-6 &&
            bounds.min.z >= northStairs[0]!.edge - 1e-6 &&
            bounds.max.z <= northFace + 1e-6,
        )
        .sort((a, b) => a.bounds.min.z - b.bounds.min.z);

      expect(treads).toHaveLength(8);
      for (const [i, { bounds, tint }] of treads.entries()) {
        const { edge, top } = northStairs[i]!;
        expect(bounds.min.z).toBeCloseTo(edge, 8);
        expect(bounds.max.z).toBeCloseTo(northStairs[i + 1]?.edge ?? northFace, 8);
        expect(bounds.max.y).toBeCloseTo(top, 8);
        expect(surface(hallX, (bounds.min.z + bounds.max.z) / 2)).toBeCloseTo(top, 8);
        expect(tint.g).toBeGreaterThan(0.4);
        expect(Math.max(tint.r, tint.g, tint.b) - Math.min(tint.r, tint.g, tint.b)).toBeLessThan(
          0.08,
        );
      }
    });

  for (const low of [true, false]) {
    test(`the north glass grid frames clear walking lanes (${low ? "mobile" : "desktop"})`, () => {
      const b = new Builder(library, low);
      shurenCanopy(b);
      const front = blocks(b);
      const { glazing, halfBay, sideLight, transom } = northLobby;
      const panes = front.filter(
        ({ bounds, finish }) =>
          finish === "glass" &&
          bounds.min.y >= transom - 1e-6 &&
          Math.abs(bounds.min.x - (hallX - halfBay)) < 1e-6 &&
          Math.abs(bounds.max.x - (hallX + halfBay)) < 1e-6,
      );
      expect(panes).toHaveLength(2);
      expect(panes[0]!.tint.g).toBeGreaterThan(panes[1]!.tint.g);

      for (const side of [-1, 1]) {
        const divider = new Vector3(hallX + side * sideLight, hallLevel + 0.44, glazing - 0.064);
        expect(
          front.some(({ bounds, finish }) => finish === "plain" && bounds.containsPoint(divider)),
        ).toBeTrue();
      }
      for (const x of [hallX - 3.7, hallX, hallX + 3.7]) {
        const lane = new Box3(
          new Vector3(x - 0.23, hallLevel + 0.02, glazing - 0.12),
          new Vector3(x + 0.23, hallLevel + 1.79, glazing + 1.18),
        );
        expect(front.some(({ bounds }) => bounds.intersectsBox(lane))).toBeFalse();
      }
    });
  }
}
