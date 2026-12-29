import { strict as assert } from "node:assert";
import { resolve } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { verifyScultaHistory } from "@libraries/development-automation/tests/sculta-history";

await verifyScultaHistory(
  {
    bin: resolve(import.meta.dir, "../../../node_modules/sculta-3d/bin/sculta-mcp.mjs"),
    prefix: "sculta-changsha-",
    client: "world-changsha",
    code: "pier = box(0.68,0.68,4,z0=0) | bevel(vertical,0.05)\ncap = box(0.90,0.90,0.24,z0=4)",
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
      ["cap", "pier"],
    );
  },
);
