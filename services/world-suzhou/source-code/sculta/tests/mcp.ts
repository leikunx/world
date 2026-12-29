import { strict as assert } from "node:assert";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { verifyScultaHistory } from "@libraries/development-automation/tests/sculta-history";

const source = (
  await readFile(resolve(import.meta.dir, "../../../models/riverside.sculta"), "utf8")
)
  .split("\n")
  .filter((line) => /^(units|pier|moon)/.test(line))
  .join("\n");
await verifyScultaHistory(
  {
    bin: resolve(import.meta.dir, "../../../node_modules/sculta-3d/bin/sculta-mcp.mjs"),
    prefix: "sculta-suzhou-",
    client: "world-suzhou",
    code: source + " | move(5,0,2)",
    tag: "gate",
    inspect: { lint: true },
    expected: /0 findings/,
  },
  async (file) => {
    const doc = await new NodeIO().readBinary(file);
    assert.deepEqual(
      doc
        .getRoot()
        .listNodes()
        .map((n) => n.getName())
        .sort(),
      ["moon", "pier"],
    );
  },
);
