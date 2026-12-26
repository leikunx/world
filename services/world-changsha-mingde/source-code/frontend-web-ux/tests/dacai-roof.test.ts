import { expect, test } from "bun:test";
import { Color, InstancedMesh, MeshLambertMaterial, Raycaster, Vector3 } from "three";
import { classroom } from "../src/architecture";
import { Builder, type Library } from "../src/kit";
import { allowed } from "../src/navigation";
import { scultaSolids } from "../src/sculta-solids";
import { wings } from "../src/site";

const bytes = await Bun.file(
  new URL("../src/assets/architecture.glb", import.meta.url),
).arrayBuffer();
const geometry = scultaSolids(bytes);
for (const shape of geometry.values()) {
  shape.center();
  const { x, y, z } = shape.boundingBox!.getSize(new Vector3());
  shape.scale(1 / x, 1 / y, 1 / z);
}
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
const dacai = wings.find((wing) => wing[0] === "达材楼")!;
const [, x, z, width] = dacai;

function building(name: string, low: boolean) {
  const index = wings.findIndex((wing) => wing[0] === name);
  const builder = new Builder(lib, low);
  classroom(builder, wings[index]!, index);
  return builder.build(name);
}

for (const low of [true, false]) {
  test("Dacai has two outward slopes with a sealed trough and open ends, low=" + low, () => {
    const model = building(dacai[0], low);
    const fromAbove = (u: number, v: number) => {
      const ray = new Raycaster(new Vector3(u, 30, v), new Vector3(0, -1, 0));
      const hit = ray.intersectObject(model, true)[0]!;
      const mesh = hit.object as InstancedMesh;
      const color = new Color();
      mesh.getColorAt(hit.instanceId!, color);
      return { height: hit.point.y, mesh, color };
    };
    const floor = fromAbove(x, z);
    expect(floor.height).toBeGreaterThan(19);
    expect(floor.height).toBeLessThan(19.2);
    for (const u of [x - width / 2 - 0.21, x, x + width / 2 + 0.21]) {
      for (const offset of [-0.65, 0, 0.65]) {
        const recess = fromAbove(u, z + offset);
        expect(recess.height).toBeCloseTo(floor.height);
        expect(recess.color.getHex()).toBe(floor.color.getHex());
      }
      for (const side of [-1, 1]) {
        const crest = fromAbove(u, z + side);
        const slope = fromAbove(u, z + side * 3);
        const outer = fromAbove(u, z + side * 9);
        expect(crest.height).toBeGreaterThan(slope.height);
        expect(crest.color.r).toBeGreaterThan(slope.color.r);
        expect(slope.height).toBeGreaterThan(outer.height + 1);
        expect(slope.mesh.name).toEndWith("gableSlope · roof");
        expect(slope.mesh.castShadow && slope.mesh.receiveShadow).toBeTrue();
      }
    }
    for (const side of [-1, 1]) {
      const origin = new Vector3(x + side * (width / 2 + 0.8), 19.75, z);
      const ray = new Raycaster(origin, new Vector3(-side, 0, 0));
      expect(ray.intersectObject(model, true)).toHaveLength(0);
      ray.ray.origin.z += 3;
      expect(ray.intersectObject(model, true)[0]!.object.name).toEndWith("gableSlope · plain");
    }
    for (const name of ["国际部", "成德楼北翼"]) {
      const parts = building(name, low).children;
      expect(parts.some((part) => part.name.endsWith("gable · roof"))).toBeTrue();
      expect(parts.some((part) => part.name.endsWith("gableSlope · roof"))).toBeFalse();
    }
  });
}

test("Dacai retains its flight clearance over the slopes and trough", () => {
  for (const u of [x - width / 2, x, x + width / 2]) {
    for (const v of [z - 5, z, z + 5]) {
      expect(allowed(u, v, 21.79)).toBeFalse();
      expect(allowed(u, v, 21.81)).toBeTrue();
    }
  }
});
