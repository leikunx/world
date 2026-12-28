import { expect, test } from "bun:test";
import { InstancedMesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { revisedGround } from "../src/edition";
import { grounds } from "../src/grounds";
import { Builder, type Library } from "../src/kit";
import { surface } from "../src/navigation";
import { clear } from "../src/path";
import { trails } from "../src/trails";

const materials = Object.fromEntries(
  ["grass", "plain", "asphalt", "path", "plaza", "paving", "shadow"].map((name) => [
    name,
    new MeshBasicMaterial({ name }),
  ]),
);
const library = { materials } as unknown as Library;

test("the current gym apron joins the parking rows to the driveway and leaves soil at the trees", () => {
  for (const low of [true, false]) {
    const b = new Builder(library, low);
    grounds(b);
    const apron = b.root.getObjectByName("体育馆南停车前坪");
    if (!revisedGround) {
      expect(apron).toBeUndefined();
      continue;
    }
    expect(apron).toBeInstanceOf(InstancedMesh);
    if (!(apron instanceof InstancedMesh)) throw Error("缺少体育馆南停车前坪");
    expect(apron.material).toBe(materials.asphalt);
    expect(apron.receiveShadow).toBeTrue();
    const raycaster = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    const hit = (x: number, z: number) => {
      raycaster.ray.origin.set(x, 2, z);
      return raycaster.intersectObject(apron)[0];
    };

    for (const [x, z] of [
      [-61, 68],
      [-42, 74],
      [-32, 77],
      [-11.05, 76],
      [-20, 93],
    ] as const) {
      expect(hit(x, z)?.point.y).toBeCloseTo(0.043);
      expect(surface(x, z)).toBeCloseTo(0.095);
    }
    for (const [x, z] of [
      [-33.44, 65.21],
      [-26.35, 65.92],
      [-61.93, 72.89],
      [-42.15, 87.34],
      [-20, 101],
      [-7.65, 76],
    ] as const)
      expect(hit(x, z)).toBeUndefined();
  }
});

test("R16 retains all collision-checked legs in both directions", () => {
  const { path } = trails.find(({ id }) => id === "R16")!;
  for (const [index, end] of path.slice(1).entries()) {
    const start = path[index]!;
    expect(clear(start, end)).toBeTrue();
    expect(clear(end, start)).toBeTrue();
  }
});
