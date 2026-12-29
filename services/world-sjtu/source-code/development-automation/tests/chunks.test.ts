import { expect, test } from "bun:test";
import { chunks } from "../chunks";

test("the scene directory stays separate from walk, atlas and the glTF loader", () => {
  const chunk = chunks();
  const graph = { getModuleIds: () => [][Symbol.iterator](), getModuleInfo: () => null };
  for (const file of ["scene.json", "places.ts", "resources.ts", "preferences.ts", "arrival.ts"])
    expect(chunk("/app/" + file, graph)).toBe("directory");
  expect(chunk("/examples/GLTFLoader.js", graph)).toBe("gltf");
  for (const file of ["places.json", "atlas.ts", "walk.ts", "BufferGeometryUtils.js"])
    expect(chunk("/app/" + file, graph)).toBeUndefined();
});
