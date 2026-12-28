import { expect, test } from "bun:test";
import { Box3, MeshBasicMaterial, Vector3 } from "three";
import { walks } from "../src/covered-plan";
import { coveredWalk } from "../src/covered-walk";
import { Builder, type Library } from "../src/kit";
import { wallPortal } from "../src/wall-plan";

const materials = Object.fromEntries(
  ["plain", "flagstone", "path", "brick", "stone", "shadow", "lantern", "roof"].map((name) => [
    name,
    new MeshBasicMaterial({ name }),
  ]),
);

test("the current north crossing coping projects symmetrically beyond both wing roofs", () => {
  const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
  const { x } = walks[0];
  const { north, south, beamBottom, beamTop } = wallPortal;
  for (const low of [true, false]) {
    const builder = new Builder({ materials } as unknown as Library, low);
    coveredWalk(builder);
    const parts = [...builder.items.values()].flatMap(({ shape, matrices, colors }) =>
      matrices.map((matrix, i) => ({
        shape,
        tint: colors[i]!.getHex(),
        bounds: unit.clone().applyMatrix4(matrix),
      })),
    );
    const coping = parts.filter(
      ({ tint, bounds }) => tint === 0xe3dcd0 && bounds.min.x < x && bounds.max.x > x,
    );
    expect(coping).toHaveLength(1);
    const cap = coping[0]!.bounds;
    const wings = parts.filter(
      ({ shape, bounds }) => shape === "gable" && bounds.getCenter(new Vector3()).x === x,
    );
    expect(wings).toHaveLength(2);
    for (const { bounds } of wings) {
      expect(bounds.min.x - cap.min.x).toBeCloseTo(0.41, 8);
      expect(cap.max.x - bounds.max.x).toBeCloseTo(0.41, 8);
    }
    expect(cap.min.z).toBeLessThan(north);
    expect(cap.max.z).toBeGreaterThan(south);
    expect(cap.max.y).toBeCloseTo(beamTop, 8);

    const body = parts.find(({ tint }) => tint === 0xc3bdad)!.bounds;
    const lintel = parts.find(({ tint }) => tint === 0xe2dccc)!.bounds;
    expect(body.max.y).toBeCloseTo(cap.min.y, 8);
    expect(lintel.max.y).toBeCloseTo(body.min.y, 8);
    expect(lintel.min.y).toBeCloseTo(beamBottom, 8);
    for (const { bounds } of parts.filter(({ tint }) => tint === 0x4d5551)) {
      expect(bounds.min.x).toBeGreaterThan(x);
      expect(bounds.max.x).toBeLessThan(cap.max.x);
    }
  }
});
