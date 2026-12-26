import { expect, test } from "bun:test";
import { MeshBasicMaterial, Vector3 } from "three";
import { laterBend } from "../src/edition";
import { avenue, grounds } from "../src/grounds";
import { Builder, type Library } from "../src/kit";
import { trees } from "../src/plantings";
import { line, pathWidth } from "../src/site";

const materials = Object.fromEntries(
  ["grass", "plain", "asphalt", "path", "plaza", "paving", "shadow"].map((name) => [
    name,
    new MeshBasicMaterial({ name }),
  ]),
);
const library = { materials } as unknown as Library;

function footprint(builder: Builder, name: string) {
  const inverse = [...builder.items.values()]
    .filter(({ mat }) => mat.name === name)
    .flatMap(({ matrices }) => matrices.map((matrix) => matrix.clone().invert()));
  const point = new Vector3();
  return (x: number, z: number) =>
    inverse.some((matrix) => {
      point.set(x, 0, z).applyMatrix4(matrix);
      return Math.abs(point.x) <= 0.5 && Math.abs(point.z) <= 0.5;
    });
}

test("the dormitory verge is exposed with or without the temporary street", () => {
  for (const low of [true, false]) {
    const campus = new Builder(library, low);
    const temporaryStreet = new Builder(library, low);
    grounds(campus);
    avenue(temporaryStreet);
    const sidewalk = footprint(temporaryStreet, "path");
    for (const z of [-62, 0, 42, 80]) expect(sidewalk(162, z)).toBeTrue();
    if (!laterBend) {
      expect(sidewalk(162, 60)).toBeTrue();
      continue;
    }

    const lawn = footprint(campus, "grass");
    const road = footprint(campus, "asphalt");
    const temporaryRoad = footprint(temporaryStreet, "asphalt");
    const affected = trees.filter(
      (tree) => tree.campusRow === "residence" && tree.x > 158.3 && tree.x < 165.7,
    );
    expect(affected).toHaveLength(4);
    for (const { x, z, h } of affected) {
      const margin = h * 0.045;
      for (const dx of [-margin, 0, margin])
        for (const dz of [-margin, 0, margin]) {
          expect(lawn(x + dx, z + dz)).toBeTrue();
          expect(road(x + dx, z + dz)).toBeFalse();
          expect(sidewalk(x + dx, z + dz)).toBeFalse();
          expect(temporaryRoad(x + dx, z + dz)).toBeFalse();
        }
    }

    const branch = line(470178201);
    for (const [i, [x, z]] of branch.slice(1).entries()) {
      const [ax, az] = branch[i]!;
      for (let sample = 0; sample <= 1; sample += 0.125) {
        const u = ax + (x - ax) * sample;
        const v = az + (z - az) * sample;
        expect(road(u, v)).toBeTrue();
        expect(sidewalk(u, v)).toBeFalse();
      }
    }
  }
});

test("the surveyed dormitory parking spur has visible asphalt in the current edition", () => {
  const [start, end] = line(470178202);
  const [x, z] = start!;
  const dx = end![0] - x;
  const dz = end![1] - z;
  const length = Math.hypot(dx, dz);
  const halfWidth = pathWidth("service") / 2;
  for (const low of [true, false]) {
    const campus = new Builder(library, low);
    const temporaryStreet = new Builder(library, low);
    grounds(campus);
    avenue(temporaryStreet);
    const road = footprint(campus, "asphalt");
    const path = footprint(campus, "path");
    const sidewalk = footprint(temporaryStreet, "path");

    for (const t of [0.375, 0.4375, 0.49, 0.625, 0.75, 0.875]) {
      for (const offset of [-halfWidth + 0.02, 0, halfWidth - 0.02]) {
        const u = x + dx * t + (dz / length) * offset;
        const v = z + dz * t - (dx / length) * offset;
        expect(path(u, v)).toBe(!laterBend);
        if (laterBend) {
          expect(road(u, v)).toBeTrue();
          expect(sidewalk(u, v)).toBeFalse();
        }
      }
    }
    const outside = halfWidth + 0.05;
    const outsideX = x + dx * 0.75 - (dz / length) * outside;
    const outsideZ = z + dz * 0.75 + (dx / length) * outside;
    expect(road(outsideX, outsideZ)).toBeFalse();
  }
});
