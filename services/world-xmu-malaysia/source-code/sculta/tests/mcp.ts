import { strict as assert } from "node:assert";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { verifyScultaHistory } from "@libraries/development-automation/tests/sculta-history";

await verifyScultaHistory(
  {
    bin: resolve(import.meta.dir, "../../../node_modules/sculta-3d/bin/sculta-mcp.mjs"),
    prefix: "sculta-malaysia-",
    client: "xmum",
    code: await Bun.file(resolve(import.meta.dir, "../../../models/campus.sculta")).text(),
    tag: "a3",
    inspect: { part: "arcade" },
    expected: /arcade/,
  },
  async (file) => {
    const doc = await new NodeIO().readBinary(file);
    const names = doc
      .getRoot()
      .listNodes()
      .map((n) => n.getName());
    assert.equal(names.length, 22);
    assert(
      names.includes("arcade") &&
        names.includes("rib") &&
        names.includes("flared") &&
        names.includes("cupola") &&
        !names.includes("trial"),
    );
    assert.deepEqual(
      file,
      await readFile(resolve(import.meta.dir, "../../frontend-web-ux/src/assets/architecture.glb")),
    );
  },
);
