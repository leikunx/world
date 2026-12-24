import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { resources, restoreRig } from "../parts";

test("each rider restores the complete original GLB from two immutable parts", async () => {
  const root = resolve(import.meta.dir, "../../../models");
  const { entries, files } = await resources(root);
  const riders = entries.filter((asset) => asset.name.endsWith(".glb"));
  expect(riders.length).toBe(3);
  for (const { urls, name } of riders) {
    expect(urls.length).toBe(2);
    const packed = Buffer.concat(urls.map((url) => files.get(url)!));
    if (name === "changfeng.glb") expect(packed.length).toBeLessThan(180000);
    const copy = Buffer.from(packed);
    const original = readFileSync(resolve(root, name));
    expect(restoreRig(packed).equals(original)).toBe(true);
    expect(packed.equals(copy)).toBe(true);
    expect(() => restoreRig(packed.subarray(0, 8))).toThrow();
    expect(() => restoreRig(packed.subarray(0, 96000))).toThrow();
    copy.writeUInt32LE(0x7ffffffc, 5);
    expect(() => restoreRig(copy)).toThrow();
  }
});
