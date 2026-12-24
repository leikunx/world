import { expect, test } from "bun:test";
import { split, digest, partSize, limit } from "../parts";
import { gzipSync } from "node:zlib";

test("binary resources retain order, hash and room for compression headers at each boundary", () => {
  for (const length of [1, partSize, partSize + 1, limit, partSize * 3 + 1]) {
    const source = Buffer.alloc(length);
    for (let i = 0; i < length; i++) source[i] = (i * 29 + Math.floor(i / 8192)) % 256;
    const parts = split(source, "asset.glb");
    expect(parts.length).toBe(Math.ceil(length / partSize));
    expect(new Set(parts.map((p) => p.file)).size).toBe(parts.length);
    for (const { file, data } of parts) {
      expect(data.length).toBeLessThan(limit);
      expect(gzipSync(data).length).toBeLessThan(limit);
      expect(file).toContain("-" + digest(data).slice(0, 8) + ".");
    }
    expect(Buffer.concat(parts.map((x) => x.data)).equals(source)).toBe(true);
  }
  expect(() => split(Buffer.alloc(0), "empty.glb")).toThrow("Empty asset");
});
test("a change only invalidates the part that contains it", () => {
  const bytes = Buffer.alloc(210000, 7);
  const first = split(bytes, "a.webp");
  bytes[partSize] = 10;
  const next = split(bytes, "a.webp");
  expect(first[0]!.file).toEqual(next[0]!.file);
  expect(first[1]!.file).not.toEqual(next[1]!.file);
  expect(first[2]!.file).toEqual(next[2]!.file);
});
