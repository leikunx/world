import { expect, test } from "bun:test";
import { Box3, MeshLambertMaterial, Vector3 } from "three";
import { classroom } from "../src/architecture";
import { residenceCeiling, residenceStorey } from "../src/dorm-plan";
import { revisedGround } from "../src/edition";
import { facadePlan } from "../src/gallery-plan";
import { Builder, type Library } from "../src/kit";
import { wings } from "../src/site";

const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
const materials = Object.fromEntries(
  ["plain", "brick", "stone", "glass", "clear", "gallery", "roof", "paving", "lantern"].map(
    (name) => [name, new MeshLambertMaterial({ name })],
  ),
);

test("the photographed residence ends put the stepped crown and windows on the surveyed sides", () => {
  for (const [name, side] of [
    ["学生宿舍北楼", -1],
    ["学生宿舍中楼", 1],
    ["学生宿舍南楼", 1],
  ] as const) {
    const index = wings.findIndex((wing) => wing[0] === name);
    const wing = wings[index]!;
    const [, x, z, width, depth, floors] = wing;
    const end = x + (side * width) / 2;
    const eaves = floors * residenceStorey + 0.33;
    for (const low of [true, false]) {
      const b = new Builder({ materials } as unknown as Library, low);
      classroom(b, wing, index);
      const parts = [...b.items.values()].flatMap(({ shape, mat, colors, matrices }) =>
        matrices.map((matrix, i) => ({
          shape,
          finish: mat.name,
          color: colors[i]!.getHex(),
          at: new Vector3().setFromMatrixPosition(matrix),
          bounds: unit.clone().applyMatrix4(matrix),
        })),
      );
      const exterior = parts.filter(({ at }) => side * (at.x - end) > 0.1);
      const crown = exterior.filter(
        (part) => part.shape === "block" && part.color === 0xebe8e1 && part.bounds.min.y > eaves,
      );
      expect(crown).toHaveLength(3);
      const spans = crown.map(({ bounds }) => bounds.max.z - bounds.min.z);
      expect(spans[0]).toBeGreaterThan(depth);
      expect(spans[1]).toBeLessThan(spans[0]!);
      expect(spans[2]).toBeLessThan(spans[1]!);
      for (let i = 0; i < crown.length; i++) {
        const current = crown[i]!;
        expect(current.at.z).toBeCloseTo(z);
        if (i) expect(current.bounds.min.y).toBeCloseTo(crown[i - 1]!.bounds.max.y);
      }
      const arches = exterior.filter(({ shape }) => shape === "archband");
      expect(arches).toHaveLength(1);
      expect(arches[0]!.at.z).toBeCloseTo(z);
      const windows = exterior.filter(
        ({ finish, bounds }) => finish === "glass" && bounds.min.y > residenceCeiling,
      );
      expect(windows).toHaveLength(floors - 1);
      for (const pane of windows) {
        expect(pane.at.z).toBeCloseTo(z);
        expect(pane.bounds.max.y - pane.bounds.min.y).toBeGreaterThan(
          pane.bounds.max.z - pane.bounds.min.z,
        );
        expect(pane.bounds.max.y).toBeLessThan(arches[0]!.bounds.min.y);
      }
      for (const { bounds } of [...crown, ...arches]) {
        expect(bounds.max.y).toBeLessThan(facadePlan(wing).top);
        expect(side * ((side > 0 ? bounds.max.x : bounds.min.x) - end)).toBeLessThan(0.7);
      }
      const brickGables = parts.filter(
        ({ shape, finish }) => shape === "gable" && finish === "brick",
      );
      if (name === "学生宿舍中楼" && revisedGround) {
        expect(brickGables).toHaveLength(0);
      } else {
        expect(brickGables).toHaveLength(1);
        expect(brickGables[0]!.at.x).toBeCloseTo(x - (side * width) / 2);
      }
    }
  }
});
