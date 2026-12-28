import { expect, test } from "bun:test";
import { Box3, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { classroom } from "../src/architecture";
import { Builder, type Library, normalizedSolid } from "../src/kit";
import { allowed } from "../src/navigation";
import { schoolOf } from "../src/school-plan";
import { scultaSolids } from "../src/sculta-solids";
import { wings } from "../src/site";
import { middleCourt } from "../src/west-court-plan";

const bytes = await Bun.file(
  new URL("../src/assets/architecture.glb", import.meta.url),
).arrayBuffer();
const geometry = new Map(
  Array.from(scultaSolids(bytes), ([name, solid]) => [name, normalizedSolid(solid)]),
);
const materials = new Proxy<Record<string, MeshBasicMaterial>>(
  {},
  {
    get(cache, key) {
      const name = String(key);
      return (cache[name] ??= new MeshBasicMaterial({ name }));
    },
  },
);
const lib = { geometry, materials } as unknown as Library;
const index = wings.findIndex(([name]) => name === middleCourt);
const wing = wings[index]!;
const plan = schoolOf(wing);
const center = (plan.face + plan.rear) / 2;
const west = plan.left + 4;
const east = plan.right - 3;

for (const low of [true, false]) {
  test(
    "the middle wing has a continuous north slope and a short southwest slope, low=" + low,
    () => {
      const builder = new Builder(lib, low);
      classroom(builder, wing, index);
      const model = builder.build(middleCourt);
      model.updateMatrixWorld(true);
      const fromAbove = (x: number, offset: number) => {
        const ray = new Raycaster(new Vector3(x, 30, center + offset), new Vector3(0, -1, 0));
        return ray.intersectObject(model, true)[0]!;
      };
      for (const x of [west, plan.x, east]) {
        const northRidge = fromAbove(x, -0.45);
        const northEave = fromAbove(x, -6.75);
        const rim = fromAbove(x, -0.14);
        const deck = fromAbove(x, 0.85);
        expect(northRidge.object.name).toEndWith("gableSlope · roof");
        expect(northEave.object.name).toBe(northRidge.object.name);
        expect(northRidge.point.y).toBeGreaterThan(northEave.point.y + 2);
        expect(northRidge.point.y).toBeGreaterThan(rim.point.y);
        expect(rim.object.name).toEndWith("block · plain");
        expect(rim.point.y).toBeGreaterThan(deck.point.y + 2);
        expect(deck.object.name).toEndWith("block · roof");
        expect(deck.point.y).toBeCloseTo(19.005);
      }
      const southRidge = fromAbove(west, 2.2);
      const southEave = fromAbove(west, 6.75);
      expect(southRidge.object.name).toEndWith("gableSlope · roof");
      expect(southEave.object.name).toBe(southRidge.object.name);
      expect(southRidge.point.y).toBeGreaterThan(southEave.point.y + 1);
      expect(southRidge.point.y).toBeLessThan(fromAbove(west, -0.45).point.y - 1);
      expect(fromAbove(plan.left + 7.5, 3.5).object.name).toEndWith("gableSlope · roof");
      for (const x of [plan.left + 8.5, plan.x, east]) {
        const deck = fromAbove(x, 3.5);
        expect(deck.object.name).toEndWith("block · roof");
        expect(deck.point.y).toBeCloseTo(19.005);
      }
      expect(new Box3().setFromObject(model).max.y).toBeLessThan(21.8);

      // The west gallery entrances remain clear of visible geometry at eye level.
      for (const z of [plan.face + 1.1, plan.rear - 1.1]) {
        const ray = new Raycaster(
          new Vector3(plan.left - 0.8, 1.65, z),
          new Vector3(1, 0, 0),
          0,
          1.6,
        );
        expect(ray.intersectObject(model, true)).toHaveLength(0);
        for (const dx of [-0.8, 0, 0.8]) expect(allowed(plan.left + dx, z)).toBeTrue();
      }
    },
  );
}

test("the middle wing retains the existing flight clearance above both pitches and the deck", () => {
  for (const x of [west, plan.x, east]) {
    for (const offset of [-5, 0.85, 3.5]) {
      expect(allowed(x, center + offset, 21.79)).toBeFalse();
      expect(allowed(x, center + offset, 21.81)).toBeTrue();
    }
  }
});
