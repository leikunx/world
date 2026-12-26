import { expect, test } from "bun:test";
import { MeshLambertMaterial, Raycaster, Vector3 } from "three";
import { Builder, type Library } from "../src/kit";
import { libraryRoof } from "../src/library-roof";
import { scultaSolids } from "../src/sculta-solids";
import { wings } from "../src/site";

const wing = wings.find(([name]) => name === "图书馆")!;
const [, x, z, width] = wing;
const west = x - width / 2;
const east = x + width / 2;
const step = east - width / 3;

for (const low of [true, false]) {
  test("the library roof has a recessed slot through the east step, low=" + low, async () => {
    const bytes = await Bun.file(
      new URL("../src/assets/architecture.glb", import.meta.url),
    ).arrayBuffer();
    const geometry = scultaSolids(bytes);
    const materials = {
      plain: new MeshLambertMaterial({ name: "plain" }),
      roof: new MeshLambertMaterial({ name: "roof" }),
    };
    const b = new Builder({ geometry, materials } as unknown as Library, low);
    libraryRoof(b, wing, east - step, 18.58, 14.93, 2.3);
    const parts = b.build("library roof").children;
    const top = (sampleX: number, sampleZ: number) => {
      const ray = new Raycaster(new Vector3(sampleX, 30, sampleZ), new Vector3(0, -1, 0));
      return ray.intersectObjects(parts)[0]!.point.y;
    };

    for (const sampleX of [west + 1, 98, step - 1, step + 1, 127, east - 1]) {
      const slot = top(sampleX, z);
      for (const dir of [-1, 1]) {
        const inner = top(sampleX, z + dir * 1.3);
        expect(inner - slot).toBeGreaterThan(1);
        expect(inner - top(sampleX, z + dir * 7)).toBeGreaterThan(1);
      }
    }

    for (const dir of [-1, 1]) {
      expect(top(step - 1, z + dir * 1.3) - top(step + 1, z + dir * 1.3)).toBeCloseTo(3.65);
      for (const end of [west, east])
        expect(top(end, z + dir * 1.3) - top(end, z)).toBeGreaterThan(1);
    }
  });
}
