import { expect, test } from "bun:test";
import { Box3, MeshBasicMaterial, Vector3 } from "three";
import { quadrangle } from "../src/courts";
import {
  landscapeRevision,
  northCourtRevision,
  poetryWallRevision,
  previousGround,
  revisedGround,
} from "../src/edition";
import { Builder, type Library } from "../src/kit";
import {
  inCourtBounds,
  northCourtBeds,
  northCourtSoil,
  northCourtZ,
} from "../src/north-court-plan";
import { yards } from "../src/plantings";

const red = [0x793b41, 0x703239];
const green = [0x829a3e, 0x748d36];
const materials = Object.fromEntries(
  ["plain", "stone", "grass", "leaves", "paving", "lantern"].map((name) => [
    name,
    new MeshBasicMaterial({ name }),
  ]),
);
const card = new Box3(new Vector3(-0.5, -0.5, 0), new Vector3(0.5, 0.5, 0.91));

function ringSprigs(z: number, low: boolean) {
  const builder = new Builder({ materials } as unknown as Library, low);
  quadrangle(builder, z);
  return [...builder.items.values()]
    .filter(({ shape, mat }) => shape === "sprig" && mat.name === "leaves")
    .flatMap(({ colors, matrices }) =>
      matrices.map((matrix, i) => ({ matrix, color: colors[i]!.getHex() })),
    )
    .filter(({ color }) => red.includes(color) || green.includes(color));
}

test("central shrubs are drawn only on the revised north courtyard", () => {
  for (const low of [true, false]) {
    for (const z of yards) {
      expect(ringSprigs(z, low).length > 0).toBe(revisedGround && z === northCourtZ);
    }
  }
  if (previousGround) expect(landscapeRevision).toBe(8);
  expect(northCourtRevision).toBe(9);
  if (revisedGround) expect(landscapeRevision).toBe(poetryWallRevision);
});

if (revisedGround) {
  test("the low red lobes and green surround stay inside the central bed", () => {
    const central = northCourtBeds[1]!;
    for (const low of [true, false]) {
      const sprigs = ringSprigs(northCourtZ, low);
      const redCenters: Vector3[] = [];
      const bounds = new Box3();
      for (const { matrix, color } of sprigs) {
        bounds.union(card.clone().applyMatrix4(matrix));
        if (red.includes(color)) redCenters.push(new Vector3().setFromMatrixPosition(matrix));
      }
      expect(new Set(sprigs.map(({ color }) => color))).toEqual(new Set([...red, ...green]));
      expect(inCourtBounds(bounds.min.x, bounds.min.z, central, 1.2)).toBeTrue();
      expect(inCourtBounds(bounds.max.x, bounds.max.z, central, 1.2)).toBeTrue();
      expect(bounds.max.y - northCourtSoil).toBeLessThan(0.8);
      const hasRedNear = (x: number, z: number) =>
        redCenters.some((center) => Math.hypot(center.x - x, center.z - z) < 0.52);
      expect(hasRedNear(37.05, -55.85)).toBeTrue();
      expect(hasRedNear(36.55, -57.15)).toBeTrue();
      expect(hasRedNear(36.55, -54.25)).toBeTrue();
      expect(hasRedNear(43.65, -55.85)).toBeTrue();
      expect(hasRedNear(35.9, -55.85)).toBeFalse();
      expect(hasRedNear(39.5, -56)).toBeFalse();
    }
  });
}
