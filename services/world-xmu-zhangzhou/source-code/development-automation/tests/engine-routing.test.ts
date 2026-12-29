import { expect, test } from "bun:test";
import type { ModuleInfo } from "rollup";
import { engineChunks } from "../engine";

test("actor overrides and the four engine merges keep their original order", () => {
  const root = "/node_modules/three/src/";
  const ids = Array.from({ length: 11 }, (_, i) => root + String(i + 1).padStart(2, "0") + ".js");
  // Each source occupies its own estimated bucket before the local remapping.
  const info: Pick<ModuleInfo, "code" | "isIncluded" | "importedIds"> = {
    code: 'export default "' + "a".repeat(50_000) + '";',
    isIncluded: true,
    importedIds: [],
  };
  const graph = {
    getModuleIds: () => ids.values(),
    getModuleInfo: (id: string) => (ids.includes(id) ? (info as ModuleInfo) : null),
  };
  const chunk = engineChunks();
  expect(ids.map((id) => chunk(id, graph))).toEqual(
    [2, 2, 3, 4, 5, 6, 6, 11, 9, 9, 11].map((n) => "three-" + n),
  );
  expect(chunk(root + "objects/Bone.js", graph)).toBe("actor-runtime");
  expect(chunk(root + "loaders/FileLoader.js", graph)).toBe("actor-runtime");
  expect(chunk(root + "loaders/GLTFLoader.js", graph)).toBe("geometry-reader");
  expect(chunk("/examples/SkeletonUtils.js", graph)).toBe("geometry-reader");
  expect(chunk("/examples/BufferGeometryUtils.js", graph)).toBe("landscape");
  expect(chunk("/examples/Reflector.js", graph)).toBe("landscape");
  expect(chunk("/data/survey/nanqiang-square.json", graph)).toBe("navigation");
  expect(chunk("/src/market.ts", graph)).toBe("commercial");
});

test("the shared part scheduler and digest check stay in the campus chunk with the local resource loader", () => {
  const graph = { getModuleIds: () => [].values(), getModuleInfo: () => null };
  const chunk = engineChunks();
  expect(chunk("/frontend-web-ux/src/resources.ts", graph)).toBe("campus");
  for (const root of ["/services-libraries", "/node_modules/@libraries"]) {
    expect(chunk(root + "/city-runtime/src/resource-parts.ts", graph)).toBe("campus");
    expect(chunk(root + "/world-resources/src/part-integrity.ts", graph)).toBe("campus");
    expect(chunk(root + "/world-resources/src/resources.ts", graph)).toBeUndefined();
    expect(chunk(root + "/city-runtime/src/resources.ts", graph)).toBeUndefined();
  }
  expect(chunk("/some-package/src/resource-parts.ts", graph)).toBeUndefined();
});
