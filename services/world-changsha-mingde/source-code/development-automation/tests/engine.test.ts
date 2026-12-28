import { test } from "bun:test";
import { strict as assert } from "node:assert";
import { build } from "vite";
import { limit } from "../parts";
import { options } from "../config";

test("production chunks keep white atlas, portico and avatar dependencies on their routes", async () => {
  const result = await build({
    ...options,
    logLevel: "warn",
    build: { ...options.build, write: false },
  });
  assert.ok(!Array.isArray(result) && "output" in result);
  const chunks = new Map(
    result.output.filter((file) => file.type === "chunk").map((chunk) => [chunk.fileName, chunk]),
  );

  for (const chunk of chunks.values()) {
    const bytes = Buffer.byteLength(chunk.code);
    assert.ok(bytes < limit, chunk.fileName + " (" + bytes + " bytes)");
  }

  const checked = new Set<string>();
  const checking = new Set<string>();
  function verifyAcyclic(file: string) {
    if (checked.has(file)) return;
    assert.ok(!checking.has(file), [...checking, file].join(" → "));
    const chunk = chunks.get(file);
    assert.ok(chunk, `Missing static chunk ${file}`);
    checking.add(file);
    chunk.imports.forEach(verifyAcyclic);
    checking.delete(file);
    checked.add(file);
  }
  chunks.forEach((_, file) => verifyAcyclic(file));

  function modulesFor(...roots: string[]) {
    const visited = new Set<string>();
    function include(file: string) {
      if (visited.has(file)) return;
      visited.add(file);
      chunks.get(file)!.imports.forEach(include);
    }
    for (const root of roots) {
      const entry = [...chunks.values()].find((chunk) =>
        chunk.moduleIds.some((id) => id.endsWith(`/frontend-web-ux/src/${root}.ts`)),
      );
      assert.ok(entry, `Missing root module ${root}`);
      include(entry.fileName);
    }
    const modules = [...visited].flatMap((file) => chunks.get(file)!.moduleIds);
    return (suffix: string) => modules.some((id) => id.endsWith(`/${suffix}`));
  }

  const white = modulesFor("atlas/main", "atlas/massing-layer", "atlas/entry", "district/streets");
  assert.ok(white("extras/ShapeUtils.js"));
  assert.ok(!white("geometries/ExtrudeGeometry.js"));
  assert.ok(!white("extras/core/Curve.js"));
  assert.ok(!white("loaders/FileLoader.js"));
  assert.ok(!white("clock-gallery.ts"));
  assert.ok(!white("clock-paving.ts"));

  const color = modulesFor("atlas/main", "atlas/sandbox-layer");
  const walk = modulesFor("game", "scene");
  for (const uses of [color, walk]) {
    assert.ok(uses("shuren-vault.ts"));
    assert.ok(uses("clock-gallery.ts"));
    assert.ok(uses("clock-paving.ts"));
    assert.ok(uses("geometries/ExtrudeGeometry.js"));
    assert.ok(!uses("loaders/FileLoader.js"));
  }

  for (const root of ["load-actor", "load-changfeng"]) {
    const actor = modulesFor(root);
    assert.ok(actor("loaders/GLTFLoader.js"));
    assert.ok(actor("loaders/FileLoader.js"));
  }
});
