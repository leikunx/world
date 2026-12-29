import { expect, test } from "bun:test";
import { split } from "../parts";

test("a 99,499 byte file is reused whole and 99,500 starts 96,000 byte parts", () => {
  const bytes = Buffer.alloc(99_500, 7);
  const source = bytes.subarray(1);
  const [whole] = split("tile.webp", source);
  expect(whole!.bytes).toBe(source);
  expect(whole!.fileName).toBe("assets/tile-jwOqy3b0.webp");
  const parts = split("tile.webp", bytes);
  expect(parts.map(({ fileName }) => fileName)).toEqual([
    "assets/tile-0-2R3YVeQf.bin",
    "assets/tile-1-wplIRGxW.bin",
  ]);
  expect(parts.map(({ bytes }) => bytes.length)).toEqual([96_000, 3_500]);
});
