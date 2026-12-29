import { expect, test } from "bun:test";
import { chunks } from "../chunks";

test("the places directory does not pull the atlas or walking route into its chunk", () => {
  const chunk = chunks();
  const graph = { getModuleIds: () => [][Symbol.iterator](), getModuleInfo: () => null };
  for (const file of ["places.json", "places.ts", "resources.ts", "regions.ts", "arrival.ts"])
    expect(chunk("/app/" + file, graph)).toBe("directory");
  expect(chunk("/examples/GLTFLoader.js", graph)).toBe("gltf");
  for (const file of ["scene.json", "atlas.ts", "game.ts", "BufferGeometryUtils.js"])
    expect(chunk("/app/" + file, graph)).toBeUndefined();
});
