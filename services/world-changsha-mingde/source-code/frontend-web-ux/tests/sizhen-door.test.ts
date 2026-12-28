import { expect, test } from "bun:test";
import { Box3, MeshPhongMaterial, Vector3 } from "three";
import type { Library } from "../src/kit";

import { revisedGround, edition } from "../src/edition";
import { Builder } from "../src/kit";
import { allowed, surface, initial, footstep } from "../src/navigation";
import { northLobby, hallLevel, hallX } from "../src/shuren-plan";
import { shurenCanopy } from "../src/shuren-shell";

const finishes = ["plain", "brick", "glass", "stone", "roof", "lantern"];
const materials = Object.fromEntries(finishes.map((name, i) => [name, { id: -1 - i, name }]));
const baseGlass = new MeshPhongMaterial({ name: "glass" });
materials.glass = baseGlass;
const library = { materials } as unknown as Library;
const cube = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
function blocks(b: InstanceType<typeof Builder>) {
  return [...b.items.values()].flatMap(({ shape, mat, matrices, colors }) =>
    shape === "block"
      ? matrices.map((matrix, i) => ({
          m: matrix.elements,
          bounds: cube.clone().applyMatrix4(matrix),
          glass: mat.name === "glass",
          material: mat,
          color: colors[i]!.getHex(),
        }))
      : [],
  );
}

for (const low of [true, false]) {
  test(`north entrance finish and open-leaf geometry (${low ? "mobile" : "desktop"})`, () => {
    const b = new Builder(library, low);
    shurenCanopy(b);
    const all = blocks(b);
    const { glazing, transom, sideLight, sideLightWidth, halfBay } = northLobby;
    const doorHalf = sideLight - sideLightWidth / 2;
    const outerJamb = sideLight + sideLightWidth / 2;
    const leaves = all.filter(({ glass, m }) => glass && m[14] === glazing + 0.58);
    if (edition) {
      expect(leaves).toHaveLength(0);
      expect(all.filter(({ m }) => m[5] === 0.676 && m[14]! < -1)).toHaveLength(4);
      return;
    }
    expect(leaves).toHaveLength(2);
    for (const [i, leaf] of leaves.entries()) {
      expect(leaf.m[12]).toBeCloseTo(hallX + (i === 0 ? -1 : 1) * doorHalf, 8);
      expect(leaf.bounds.min.y).toBeCloseTo(hallLevel);
      expect(leaf.bounds.max.y).toBeCloseTo(transom);
      expect(leaf.color).toBe(revisedGround ? 0x192223 : 0x354343);
      if (revisedGround) {
        expect(leaf.material).not.toBe(baseGlass);
        expect((leaf.material as MeshPhongMaterial).emissive).toBe(baseGlass.emissive);
      } else expect(leaf.material).toBe(baseGlass);
    }
    const grid = all.filter(({ m }) => m[14] === glazing - 0.061 && m[0] === 0.063);
    expect(grid).toHaveLength(11);
    if (revisedGround) {
      expect(grid.map(({ m }) => m[12])).toEqual(
        [
          -halfBay,
          -(outerJamb + halfBay) / 2,
          -outerJamb,
          -doorHalf,
          -doorHalf / 2,
          0,
          doorHalf / 2,
          doorHalf,
          outerJamb,
          (outerJamb + halfBay) / 2,
          halfBay,
        ].map((u) => hallX + u),
      );
    } else {
      for (const [i, { m }] of grid.entries())
        expect(m[12]).toBeCloseTo(hallX + halfBay * 2 * (i / 10 - 0.5), 8);
    }
    const pulls = all.filter(({ m }) => m[14] === glazing + 1.015 && m[5] === 0.68);
    expect(pulls).toHaveLength(revisedGround ? 4 : 2);
    expect(
      pulls.every(
        ({ material }) =>
          material.name === (revisedGround ? "north lobby polished metal" : "plain"),
      ),
    ).toBeTrue();
    for (const pathX of [hallX - 3.7, hallX, hallX + 3.7]) {
      const walk = new Box3(
        new Vector3(pathX - 0.23, hallLevel + 0.02, glazing - 0.12),
        new Vector3(pathX + 0.23, hallLevel + 1.79, glazing + 1.18),
      );
      expect(all.some(({ bounds }) => bounds.intersectsBox(walk))).toBeFalse();
      for (const reverse of [false, true]) {
        const points = [-1.2, 0.01, 0.62, 0.94, 1.46, 1.95, 2.5];
        if (reverse) points.reverse();
        const player = { ...initial(), x: pathX, z: points[0]! };
        for (const z of points) {
          expect(allowed(pathX, z)).toBeTrue();
          expect(footstep(player, pathX, z)).toBeTrue();
          expect(surface(pathX, z)).toBeLessThanOrEqual(hallLevel);
        }
      }
    }
  });
}
