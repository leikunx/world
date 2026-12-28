import { expect, test } from "bun:test";
import { Box3, MeshBasicMaterial, Ray, Vector3 } from "three";
import { revisedGround } from "../src/edition";
import { libraryCrossing } from "../src/fixtures";
import { gardenIsland } from "../src/forecourt-garden";
import { bedWidth } from "../src/forecourt-plan";
import { Builder, type Library } from "../src/kit";
import { allowed } from "../src/navigation";
import { beds } from "../src/plantings";
import { hallLevel, hallX, northLanding, northLobby } from "../src/shuren-plan";

const materials = Object.fromEntries(
  ["grass", "leaves", "stone"].map((name) => [name, new MeshBasicMaterial({ name })]),
);
const library = { materials } as unknown as Library;
const block = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
const sprig = new Box3(new Vector3(-0.5, -0.5, 0), new Vector3(0.5, 0.5, 0.91));

for (const low of [true, false]) {
  test(`the hedge runs from the green island towards the left stair edge (${low ? "mobile" : "desktop"})`, () => {
    const { x, z, direction } = beds.find((bed) => bed.x > hallX && bed.direction > 0)!;
    const islandEdge = x - bedWidth / 2;
    const builder = new Builder(library, low);
    gardenIsland(builder, x, z, direction, () => 0.5);
    const parts = [...builder.items.values()];
    const extensions = parts
      .filter(({ shape }) => shape === "block")
      .flatMap(({ mat, matrices }) =>
        matrices.map((matrix) => ({
          finish: mat.name,
          bounds: block.clone().applyMatrix4(matrix),
        })),
      )
      .filter(({ bounds: { min, max } }) => min.x < islandEdge - 4 && max.x > islandEdge);
    if (!revisedGround) {
      expect(extensions).toHaveLength(0);
      return;
    }
    expect(extensions.map(({ finish }) => finish).sort()).toEqual(["grass", "stone"]);
    const leaves = parts
      .filter(({ shape }) => shape === "sprig")
      .flatMap(({ matrices }) => matrices.map((matrix) => sprig.clone().applyMatrix4(matrix)))
      .filter(({ min, max }) => min.x < islandEdge - 1 && max.z > -11.2);
    expect(Math.min(...leaves.map(({ min }) => min.x))).toBeLessThan(northLanding.east + 1.4);
    const top = Math.max(...leaves.map(({ max }) => max.y));
    expect(top).toBeGreaterThan(hallLevel + 0.15);
    expect(top).toBeLessThan(1.08);

    const crossingStart = libraryCrossing(1) - 3.08 - 6.15 / 2;
    const hedge = [...extensions.map(({ bounds }) => bounds), ...leaves];
    for (const { min, max } of hedge) {
      expect(min.x).toBeGreaterThan(northLanding.east + 0.3);
      expect(max.z).toBeLessThan(crossingStart - 0.8);
    }
    for (let z = -18; z <= northLobby.face; z += 0.16) expect(allowed(hallX, z)).toBeTrue();
    for (let x = 113; x <= 121; x += 0.16) expect(allowed(x, -6)).toBeTrue();

    for (const eye of [new Vector3(hallX, 1.65, -23), new Vector3(hallX + 10, 1.65, -17)]) {
      const target = new Vector3(hallX + northLobby.halfBay - 0.2, 1.55, northLobby.glazing);
      const direction = target.clone().sub(eye).normalize();
      const sight = new Ray(eye, direction);
      for (const bounds of hedge) expect(sight.intersectsBox(bounds)).toBeFalse();
    }
  });
}
