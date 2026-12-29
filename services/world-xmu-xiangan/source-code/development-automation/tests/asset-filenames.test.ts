import { expect, test } from "bun:test";
import { split } from "../parts";

test("preview names and the bench extension are independent of the chunk count", () => {
  const bytes = Buffer.alloc(96_001, 7);
  const { entry, parts } = split("canopy.webp", bytes, true);
  expect(entry.urls).toEqual([
    "assets/canopy-preview-0-2R3YVeQf.webp",
    "assets/canopy-preview-1-yjWHWPbS.webp",
  ]);
  expect(entry.preview).toBeTrue();
  expect([...parts.keys()]).toEqual(entry.urls);
  expect(split("bench.glb", bytes.subarray(1)).entry.urls).toEqual(["assets/bench-2R3YVeQf.glb"]);
  expect(split("model.glb", bytes.subarray(1)).entry.urls).toEqual(["assets/model-2R3YVeQf.bin"]);
});
