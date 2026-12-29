import { expect, test } from "bun:test";
import { split } from "../parts";

test("a preview suffix survives a single block and only larger files change extensions", () => {
  const bytes = Buffer.alloc(96_001, 7);
  expect(split(bytes.subarray(1), "tile-first.webp")[0]!.url).toBe(
    "assets/tile-first-2R3YVeQf.webp",
  );
  const pieces = split(bytes, "tile.glb");
  expect(pieces.map((p) => p.url)).toEqual([
    "assets/tile-0-2R3YVeQf.bin",
    "assets/tile-1-yjWHWPbS.bin",
  ]);
  expect(pieces[1]!.data.buffer).toBe(bytes.buffer);
  expect(() => split(Buffer.alloc(0), "empty.webp")).toThrow("Empty asset empty.webp");
});
