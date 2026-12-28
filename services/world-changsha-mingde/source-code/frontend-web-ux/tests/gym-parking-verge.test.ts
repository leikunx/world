import { expect, test } from "bun:test";
import { InstancedMesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { revisedGround } from "../src/edition";
import { grounds } from "../src/grounds";
import { Builder, type Library } from "../src/kit";
import { surface } from "../src/navigation";
import { clear } from "../src/path";

const materials = Object.fromEntries(
  ["grass", "plain", "asphalt", "path", "plaza", "paving", "shadow"].map((name) => [
    name,
    new MeshBasicMaterial({ name }),
  ]),
);
const library = { materials } as unknown as Library;

test("048 the gym apron has a low concrete edge along its planted verge", () => {
  for (const low of [true, false]) {
    const b = new Builder(library, low);
    grounds(b);
    const curb = b.root.getObjectByName("体育馆南停车坪绿带路缘");
    if (!revisedGround) {
      expect(curb).toBeUndefined();
      continue;
    }
    expect(curb).toBeInstanceOf(InstancedMesh);
    if (!(curb instanceof InstancedMesh)) throw Error("缺少体育馆南停车坪绿带路缘");
    expect(curb.material).toBe(materials.path);
    expect(curb.receiveShadow).toBeTrue();

    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    const height = (x: number, z: number) => {
      ray.ray.origin.set(x, 1, z);
      return ray.intersectObject(curb)[0]?.point.y;
    };
    for (const [x, z] of [
      [-63, 69.77],
      [-54.1, 75.4],
      [-43, 82.985],
      [-27, 93.92],
    ] as const) {
      const top = height(x, z)!;
      expect(top).toBeGreaterThan(0.095);
      expect(top).toBeLessThan(0.13);
      expect(height(x, z - 0.35)).toBeUndefined();
      expect(height(x, z + 0.35)).toBeUndefined();
    }
    for (const [x, z] of [
      [-70, 65.35], // Mapped walk where it meets the parking area.
      [-11.55, 76], // Parking and the entrance roadway.
      [-19.31, 96.42], // Driveway beside the gate-side end of the verge.
      [-20, 103], // South gate approach.
    ] as const)
      expect(height(x, z)).toBeUndefined();
  }
});

test("048 retains the bidirectional walk across the apron verge", () => {
  const parking = [-27.4, 93.1] as const;
  const verge = [-27.4, 94.1] as const;
  expect(clear(parking, verge)).toBeTrue();
  expect(clear(verge, parking)).toBeTrue();
  expect(surface(...parking)).toBeCloseTo(0.095);
  expect(surface(...verge)).toBeCloseTo(0.095);
});
