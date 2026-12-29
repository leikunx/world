import { expect, test } from "bun:test";
import { split } from "../assets";

test("city models use hexadecimal names and reject numbered keys", () => {
  const bytes = new Uint8Array(96_001).fill(7);
  const [part] = split("garden", bytes.subarray(1));
  expect(part!.filename).toBe("assets/garden-d91dd855.glb");
  expect(part!.chunk.byteOffset).toBe(bytes.byteOffset + 1);
  expect(split("garden", bytes).map((v) => v.filename)).toEqual([
    "assets/garden-0-d91dd855.bin",
    "assets/garden-1-ca358758.bin",
  ]);
  for (const invalid of ["a", "blocks_2"])
    expect(() => split(invalid, bytes)).toThrow("Invalid model " + invalid);
});
