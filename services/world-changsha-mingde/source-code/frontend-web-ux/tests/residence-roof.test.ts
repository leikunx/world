import { expect, test } from "bun:test";
import { Box3, MeshLambertMaterial, Vector3 } from "three";
import { residence, residenceStorey } from "../src/dorm-plan";
import { Builder, type Library } from "../src/kit";
import { residenceRoof } from "../src/residence-roof";
import { wings } from "../src/site";

const unitBox = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));

function modelRoof(name: string, low: boolean) {
  const wing = wings.find(([label]) => label === name)!;
  const [, , ridge, , depth, storeys] = wing;
  const eaves = storeys * residenceStorey + 0.33;
  const rise = Math.max(1.2, Math.min(2.3, depth * 0.129));
  const radius = (depth + 1.01) / 2;
  const stone = new MeshLambertMaterial();
  const plain = new MeshLambertMaterial();
  const builder = new Builder({ materials: { stone, plain } } as unknown as Library, low);
  residenceRoof(builder, residence(wing, 0), ridge, depth, eaves, rise);
  const parts = [...builder.items.values()];
  return {
    ridge,
    eaves,
    rise,
    tileAt: (z: number) => eaves + 0.42 + (rise * (1 - Math.abs(z - ridge) / radius)) / 0.976,
    bodies: parts
      .filter(({ mat }) => mat === stone)
      .flatMap(({ matrices }) => matrices.map((matrix) => unitBox.clone().applyMatrix4(matrix))),
    covers: parts
      .filter(({ shape }) => shape === "coping")
      .flatMap(({ matrices }) =>
        matrices.map((matrix) => new Vector3().setFromMatrixPosition(matrix)),
      ),
  };
}

for (const low of [true, false]) {
  test(`middle residence has six north dormers and one small roof projection, low=${low}`, () => {
    const { bodies, covers, ridge, tileAt, eaves, rise } = modelRoof("学生宿舍中楼", low);
    const north = covers.filter(({ z }) => z < ridge).sort((a, b) => a.x - b.x);
    expect(north).toHaveLength(6);
    expect(covers).toHaveLength(12);
    expect(bodies).toHaveLength(13);
    const small = bodies.filter(({ min, max }) => max.x - min.x < 1.5);
    expect(small).toHaveLength(1);
    const bounds = small[0]!;
    expect(bounds.min.x).toBeGreaterThan(north[1]!.x + 1.56);
    expect(bounds.max.x).toBeLessThan(north[2]!.x - 1.56);
    expect(bounds.max.z).toBeLessThan(ridge);
    expect(bounds.min.z).toBeGreaterThan(ridge - 2);
    expect(bounds.min.y).toBeLessThan(tileAt(bounds.min.z));
    expect(bounds.max.y).toBeGreaterThan(tileAt(bounds.max.z));
    expect(bounds.max.y).toBeLessThanOrEqual(eaves + rise + 0.66);
  });

  test(`south residence has five raised covers on each slope, low=${low}`, () => {
    const { bodies, covers, ridge } = modelRoof("学生宿舍南楼", low);
    expect(covers).toHaveLength(10);
    expect(bodies).toHaveLength(10);
    expect(covers.filter(({ z }) => z < ridge)).toHaveLength(5);
    expect(covers.filter(({ z }) => z > ridge)).toHaveLength(5);
    expect(bodies.filter(({ max }) => max.z < ridge)).toHaveLength(5);
    expect(bodies.filter(({ min }) => min.z > ridge)).toHaveLength(5);
  });
}
