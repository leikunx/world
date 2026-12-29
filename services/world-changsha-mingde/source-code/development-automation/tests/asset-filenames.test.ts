import { expect, test } from "bun:test";
import { split } from "../parts";

test("unsplit media keep their original extension and longer files become numbered binary parts", () => {
  const bytes = Buffer.alloc(96_001, 7);
  const [whole] = split(bytes.subarray(1), "tree.day.webp");
  expect(whole!.file).toBe("assets/tree.day-2R3YVeQf.webp");
  expect(whole!.data.byteOffset).toBe(bytes.byteOffset + 1);
  expect(split(bytes, "tree.day.webp").map((p) => p.file)).toEqual([
    "assets/tree.day-0-2R3YVeQf.bin",
    "assets/tree.day-1-yjWHWPbS.bin",
  ]);
});
