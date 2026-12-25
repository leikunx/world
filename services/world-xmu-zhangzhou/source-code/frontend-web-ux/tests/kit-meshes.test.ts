import { test, expect } from "bun:test";
import { Mesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { kitMeshes } from "../src/kit-meshes";

const file = await Bun.file(
  new URL("../src/assets/architecture.glb", import.meta.url),
).arrayBuffer();

test("the static kit preserves every vertex, normal and triangle in the original Sculta file", async () => {
  const model = await new GLTFLoader().parseAsync(file.slice(0), "");
  const parts = kitMeshes(file.slice(0));
  const children = model.scene.children;
  expect([...parts.keys()]).toEqual(children.map((m) => m.name));
  expect(children).toHaveLength(25);
  for (const m of children) {
    if (!(m instanceof Mesh)) throw new Error("non-mesh child");
    const part = parts.get(m.name)!;
    expect(part.getIndex()!.array).toEqual(m.geometry.index.array);
    for (const name of ["position", "normal"])
      expect(part.getAttribute(name).array).toEqual(m.geometry.getAttribute(name).array);
    part.dispose();
  }
});
test("fresh geometry can be normalized more than once without changing the cached source", () => {
  const a = kitMeshes(file.slice(0)).get("bay")!;
  const first = a.getAttribute("position").getX(0);
  a.translate(1, 0, 0);
  expect(kitMeshes(file.slice(0)).get("bay")!.getAttribute("position").getX(0)).toBe(first);
});
test("the kit rejects truncated data, mismatched lengths and transforms it cannot apply", () => {
  for (const n of [0, 8, 20, 146, file.byteLength - 1])
    expect(() => kitMeshes(file.slice(0, n))).toThrow();
  const bad = file.slice(0);
  new DataView(bad).setUint32(12, 0xffffffff, true);
  expect(() => kitMeshes(bad)).toThrow();
  const changed = Buffer.from(file.slice(0));
  const offset = changed.indexOf('"extras"', changed.indexOf('"nodes":['));
  expect(offset).toBeGreaterThan(0);
  changed.write('"matrix"', offset);
  expect(() =>
    kitMeshes(
      changed.buffer.slice(changed.byteOffset, changed.byteOffset + changed.length) as ArrayBuffer,
    ),
  ).toThrow();
});
