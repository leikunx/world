import { expect, test } from "bun:test";
import { directoryChunks } from "../src/directory-chunks";

const empty = { getModuleIds: () => [], getModuleInfo: () => null };

test("group only the selected catalog and its startup modules", () => {
  const chunk = directoryChunks("tour.v2.json");
  for (const name of [
    "tour.v2.json",
    "places.ts",
    "resources.ts",
    "regions.ts",
    "preferences.ts",
    "arrival.ts",
  ])
    expect(chunk("/app/" + name, empty)).toBe("directory");
  for (const root of ["/repo/services-libraries", "/app/node_modules/@libraries"]) {
    expect(chunk(root + "/world-resources/src/part-policy.ts", empty)).toBe("directory");
    expect(chunk(root + "/world-resources/src/network-events.ts", empty)).toBe("directory");
  }
  expect(chunk("/examples/GLTFLoader.js", empty)).toBe("gltf");
  for (const id of [
    "tour.v2.json",
    "/app/tour-v2.json",
    "/app/not-tour.v2.json",
    "/app/tour.v2.json?raw",
    "/app/scene.json",
    "/app/places.json",
    "/app/old-resources.ts",
    "/app/places.ts?url",
    "/app/other/src/part-policy.ts",
    "/app/my-world-resources/src/part-policy.ts",
    "/app/world-resources/src/part-policy.ts?raw",
    "/app/other/src/network-events.ts",
    "/app/world-resources/src/network-events.ts?raw",
    "GLTFLoader.js",
    "/examples/GLTFLoader.js?raw",
    "/examples/gltfloader.js",
  ])
    expect(chunk(id, empty)).toBeUndefined();
});

test("initialize the engine on the first override and isolate builds", () => {
  const id = "/app/node_modules/three/src/Vector3.js";
  const graph = {
    getModuleIds: () => [id],
    getModuleInfo: () => ({ isIncluded: true, importedIds: [], code: "" }),
  };
  for (const file of ["catalog.json", "GLTFLoader.js"]) {
    const chunk = directoryChunks("catalog.json");
    expect(chunk(id, empty)).toBeUndefined();
    expect(chunk("/app/" + file, graph)).toBe(file === "catalog.json" ? "directory" : "gltf");
    expect(chunk(id, empty)).toBe("engine-1");
  }
});
