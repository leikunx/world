import { expect, test } from "bun:test";
import { Color, InstancedMesh, Matrix4, MeshLambertMaterial, Raycaster, Vector3 } from "three";
import { classroom } from "../src/architecture";
import { Builder, normalizedSolid, type Library } from "../src/kit";
import { levelY, schoolOf } from "../src/school-plan";
import { scultaSolids } from "../src/sculta-solids";
import { wings } from "../src/site";

const bytes = await Bun.file(
  new URL("../src/assets/architecture.glb", import.meta.url),
).arrayBuffer();
const geometry = new Map(
  Array.from(scultaSolids(bytes), ([name, shape]) => [name, normalizedSolid(shape)]),
);
const materials = new Proxy<Record<string, MeshLambertMaterial>>(
  {},
  {
    get(cache, key) {
      const name = String(key);
      return (cache[name] ??= new MeshLambertMaterial({ name }));
    },
  },
);
const lib = { materials, geometry } as unknown as Library;
const index = wings.findIndex((wing) => wing[0] === "国际部");
const wing = wings[index]!;
const p = schoolOf(wing);
const scale = p.width / 38.4;
const centers = [-17.83, -12.54, -9.05, -4.9, -1.03, 2.71, 6.42, 10.05, 13.72, 17.28];

for (const low of [true, false]) {
  test(`International wing has a solid window grid and the west recesses, low=${low}`, () => {
    const b = new Builder(lib, low);
    classroom(b, wing, index);
    const model = b.build(wing[0]);
    function hit(origin: Vector3, direction: Vector3) {
      const first = new Raycaster(origin, direction).intersectObject(model, true)[0];
      expect(first).toBeDefined();
      return first!;
    }
    const front = (x: number, y: number) =>
      hit(new Vector3(p.x + x * scale, y, p.rear + 9), new Vector3(0, 0, -1));
    const fromEast = (y: number, offset: number) =>
      hit(new Vector3(p.right + 4, y, p.z + offset), new Vector3(-1, 0, 0));
    const fromWest = (y: number, offset: number) =>
      hit(new Vector3(p.left - 4, y, p.z + offset), new Vector3(1, 0, 0));

    for (let floor = 1; floor < 5; floor++) {
      const y = levelY(floor) + 1.65;
      for (const x of centers) {
        const opening = front(x + 0.19, y);
        expect(opening.object.name).toEndWith("block · glass");
        expect(opening.point.z).toBeCloseTo(p.rear - 0.19);
      }
      const recess = front(-15.2, y);
      expect(recess.object.name).toEndWith("block · brick");
      expect(recess.point.z).toBeCloseTo(p.rear + (floor < 4 ? -1.36 : 0.1));
      expect(fromWest(y, -0.03).object.name).toEndWith("block · glass");
      expect(fromWest(y, 2.6).object.name).toEndWith("block · brick");
      expect(fromEast(y, -4.65).point.x).toBeCloseTo(p.right + 0.1);
      if (floor < 4) {
        expect(fromEast(levelY(floor) + 0.39, -4.65).point.x).toBeCloseTo(p.right + 1.65);
      } else {
        expect(fromEast(levelY(floor) + 0.39, -4.65).point.x).toBeCloseTo(p.right + 0.1);
        expect(fromEast(y, -0.23).object.name).toEndWith("block · glass");
      }
    }
    for (const side of [-1, 1]) {
      const gable = side < 0 ? fromWest(20.02, 0) : fromEast(20.02, 0);
      expect(gable.object.name).toEndWith("gable · plain");
      const tint = new Color();
      (gable.object as InstancedMesh).getColorAt(gable.instanceId!, tint);
      expect(tint.getHex()).toBe(0xf7eedc);
    }

    const approach = front(7.54, levelY(0) + 1.65);
    expect(approach.point.z).toBeLessThan(p.rear - 1);
    const canopyX = p.x + 7.54 * scale;
    const canopy = hit(new Vector3(canopyX, 30, p.rear + 2.1), new Vector3(0, -1, 0));
    expect(canopy.point.y).toBeCloseTo(levelY(1) - 0.19);
    const matrix = new Matrix4();
    const anchor = new Vector3();
    const rods: number[] = [];
    for (const child of model.children as InstancedMesh[]) {
      if (!child.name.endsWith("column · plain")) continue;
      for (let i = 0; i < child.count; i++) {
        child.getMatrixAt(i, matrix);
        anchor.setFromMatrixPosition(matrix);
        if (anchor.z > p.rear + 0.8 && anchor.y > 4 && anchor.y < 5) rods.push(anchor.x);
      }
    }
    expect(rods).toHaveLength(2);
    expect(rods.sort((a, c) => a - c)[1]! - rods[0]!).toBeCloseTo(0.73 * scale);

    const batches = model.children as InstancedMesh[];
    expect(batches).toHaveLength(13);
    const triangles = batches.reduce(
      (sum, { count, geometry }) =>
        sum + (count * (geometry.index?.count ?? geometry.getAttribute("position").count)) / 3,
      0,
    );
    expect(triangles).toBeLessThanOrEqual(low ? 34916 : 38500);
  });
}
