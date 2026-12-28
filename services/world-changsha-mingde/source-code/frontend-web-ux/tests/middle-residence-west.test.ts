import { expect, test } from "bun:test";
import { Box3, MeshLambertMaterial, Vector3 } from "three";
import { classroom } from "../src/architecture";
import { residenceCeiling, residenceStorey } from "../src/dorm-plan";
import { laterBend, revisedGround } from "../src/edition";
import { Builder, type Library } from "../src/kit";
import { wings } from "../src/site";

const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
const materials = Object.fromEntries(
  ["plain", "brick", "stone", "glass", "gallery", "roof", "paving", "lantern"].map((name) => [
    name,
    new MeshLambertMaterial({ name }),
  ]),
);

test("the middle residence has the surveyed west gable in the current ground layout", () => {
  const index = wings.findIndex((wing) => wing[0] === "学生宿舍中楼");
  const wing = wings[index]!;
  const [, x, z, width, depth, floors] = wing;
  const eaves = floors * residenceStorey + 0.33;

  for (const low of [true, false]) {
    const b = new Builder({ materials } as unknown as Library, low);
    classroom(b, wing, index);
    const parts = [...b.items.values()].flatMap(({ shape, mat, colors, matrices }) =>
      matrices.map((matrix, i) => ({
        shape,
        finish: mat.name,
        tint: colors[i]!.getHex(),
        at: new Vector3().setFromMatrixPosition(matrix),
        bounds: unit.clone().applyMatrix4(matrix),
      })),
    );
    for (const side of [-1, 1]) {
      const end = x + (side * width) / 2;
      const stepped = side === -1 ? revisedGround : laterBend;
      const exterior = parts.filter(({ at }) => side * (at.x - end) > 0.07);
      const panes = exterior.filter(
        ({ finish, bounds }) =>
          finish === "glass" && bounds.min.y > residenceCeiling && bounds.max.y < eaves,
      );
      expect(panes).toHaveLength((stepped ? 1 : 3) * (floors - 1));
      const crown = exterior.filter(
        ({ shape, tint, bounds }) => shape === "block" && tint === 0xebe8e1 && bounds.min.y > eaves,
      );
      expect(crown).toHaveLength(stepped ? 3 : 0);
      const arches = exterior.filter(({ shape }) => shape === "archband");
      expect(arches).toHaveLength(stepped ? 1 : 0);
      const brickPediments = parts.filter(
        ({ shape, finish, at }) =>
          shape === "gable" && finish === "brick" && Math.abs(at.x - end) < 0.01,
      );
      expect(brickPediments).toHaveLength(stepped ? 0 : 1);

      const bands = exterior.filter(
        ({ shape, finish, bounds }) =>
          shape === "block" &&
          finish === "plain" &&
          bounds.min.y > residenceCeiling &&
          bounds.max.y < eaves &&
          bounds.max.y - bounds.min.y < 0.17 &&
          bounds.max.z - bounds.min.z > depth - 0.4,
      );
      expect(bands).toHaveLength(stepped ? floors - 1 : 0);
      for (const [i, band] of bands.entries()) {
        expect(band.bounds.min.y).toBeCloseTo((i + 1) * residenceStorey + 0.05);
        expect(band.bounds.min.z).toBeLessThan(z - depth * 0.48);
        expect(band.bounds.max.z).toBeGreaterThan(z + depth * 0.48);
        const front = side > 0 ? band.bounds.max.x : band.bounds.min.x;
        expect(side * (front - end)).toBeGreaterThan(0.065);
      }
      if (stepped) {
        const spans = crown.map(({ bounds }) => bounds.max.z - bounds.min.z);
        expect(spans[0]).toBeGreaterThan(spans[1]!);
        expect(spans[1]).toBeGreaterThan(spans[2]!);
        for (const part of [...crown, ...arches, ...panes]) expect(part.at.z).toBeCloseTo(z);
      }
    }
  }
});
