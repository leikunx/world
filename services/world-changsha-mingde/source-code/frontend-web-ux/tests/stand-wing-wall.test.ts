import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { revisedGround } from "../src/edition";
import { drop, rostrum } from "../src/field-plan";
import { offset, track } from "../src/fixtures";
import { Builder, facade, type Library } from "../src/kit";
import { northWingEnd } from "../src/stand-shape";
import { standWingWall } from "../src/sports";

test("019 track-facing windows keep the red-brown infill between pale dividers in both detail tiers", () => {
  const materials = Object.fromEntries(
    ["plain", "brick", "stone", "glass"].map((name, id) => [name, { name, id }]),
  );
  for (const low of [true, false]) {
    for (const side of [-1, 1]) {
      const b = new Builder({ materials } as unknown as Library, low);
      const north = revisedGround && side < 0;
      const length = (north ? northWingEnd : 75.5) - rostrum.edge;
      const bay = length / 10;
      const window = north ? bay - 1.29 : 4.72;
      b.atLevel(-drop, (builder) => standWingWall(facade(builder, ...track), side, length, window));
      const volumes = new Map(
        [...b.items.values()].map(({ mat, matrices }) => [
          mat.name,
          matrices.map((matrix) => matrix.clone().invert()),
        ]),
      );
      const point = new Vector3();
      const contains = (finish: string, u: number, y: number, v: number) => {
        const [x, z] = offset(track, u, v);
        return (
          volumes.get(finish)?.some((inverse) => {
            point.set(x, y - drop, z).applyMatrix4(inverse);
            return Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) < 0.5;
          }) ?? false
        );
      };
      for (let i = 0; i < 10; i++) {
        const row = side * (rostrum.edge + bay * (i + 0.5));
        const separator = row + (side * bay) / 2;
        expect(contains("glass", -46.89, 1.3, row)).toBeTrue();
        expect(contains("brick", -46.93, 1.3, row)).toBeFalse();
        expect(contains("brick", -46.93, 1.3, row + window / 2 + 0.12)).toBe(revisedGround);
        expect(contains("brick", -46.93, 2.5, row)).toBe(revisedGround);
        expect(contains("brick", -46.93, 2.5, separator)).toBeFalse();
        expect(contains("stone", -46.96, 2.5, separator - side * 0.05)).toBeTrue();
        expect(contains("stone", -46.93, 0.32, row)).toBeTrue();
        expect(contains("stone", -46.93, 2.74, row)).toBeTrue();
        expect(contains("brick", -46.9, 2.5, row)).toBeFalse();
      }
    }
  }
});
