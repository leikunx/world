import { expect, test } from "bun:test";
import { chunks } from "../chunks";

test("survey, terrain and landmark chunks retain the campus loading boundaries", () => {
  const chunk = chunks();
  const graph = { getModuleIds: () => [][Symbol.iterator](), getModuleInfo: () => null };
  for (const [file, group] of Object.entries({
    "BufferGeometryUtils.js": "gltf",
    "GLTFLoader.js": "gltf",
    "sites.json": "survey",
    "crossings.ts": "waterfront",
    "phase-two.ts": "gardens",
    "terrain.ts": "landscape",
    "models/landmarks.json": "studies",
    "library.ts": "landmarks",
    "stadium.ts": "districts",
  }))
    expect(chunk("/app/" + file, graph)).toBe(group);
  for (const file of ["landmarks.json", "game.ts", "visitors.ts", "atlas.ts"])
    expect(chunk("/app/" + file, graph)).toBeUndefined();
});
