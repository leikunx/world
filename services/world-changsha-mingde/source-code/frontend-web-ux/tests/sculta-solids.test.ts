import { expect, test } from "bun:test";
import { Mesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { scultaSolids } from "../src/sculta-solids";

const read = (name: string) =>
  Bun.file(new URL("../src/assets/" + name + ".glb", import.meta.url)).arrayBuffer();

for (const name of ["mingde", "architecture", "sports", "lakeside", "gallery-cast"]) {
  test(
    name + " static kit matches the glTF loader for every named solid and triangle",
    async () => {
      const bytes = await read(name);
      const { scene } = await new GLTFLoader().parseAsync(bytes, "");
      const kit = scultaSolids(bytes);
      expect([...kit.keys()]).toEqual(scene.children.map((m) => m.name));
      for (const obj of scene.children) {
        if (!(obj instanceof Mesh)) throw Error("Expected static mesh");
        const shape = kit.get(obj.name)!;
        const reference = obj.geometry;
        expect(Object.keys(shape.attributes).sort()).toEqual(
          Object.keys(reference.attributes).sort(),
        );
        for (const a of Object.keys(reference.attributes)) {
          const expected = reference.getAttribute(a);
          const actual = shape.getAttribute(a);
          expect(actual.array.buffer).toBe(bytes);
          expect(actual.itemSize).toEqual(expected.itemSize);
          expect(actual.normalized).toEqual(expected.normalized);
          expect(actual.array).toEqual(expected.array);
        }
        expect(shape.index!.array).toEqual(reference.index.array);
        const pos = shape.getAttribute("position");
        expect(shape.index!.array.every((i) => i < pos.count)).toBeTrue();
        shape.computeBoundingBox();
        reference.computeBoundingBox();
        expect(shape.boundingBox).toEqual(reference.boundingBox);
      }
    },
  );
}

test("static kits refuse a truncated chunk, invalid accessor or animated model", async () => {
  const bytes = await read("architecture");
  expect(() => scultaSolids(bytes.slice(0, 16))).toThrow();
  expect(() => scultaSolids(bytes.slice(0, -4))).toThrow();
  const bad = bytes.slice(0);
  const header = new DataView(bad);
  const json = new Uint8Array(bad, 20, header.getUint32(12, true));
  const original = new TextDecoder().decode(json);
  const broken = original.replace(/"count":\s*(\d+)/, (s) => s.replace(/\d/g, "9"));
  expect(broken).not.toEqual(original);
  json.set(new TextEncoder().encode(broken));
  expect(() => scultaSolids(bad)).toThrow();
  const actor = await read("egret-lite");
  expect(() => scultaSolids(actor)).toThrow();
});
