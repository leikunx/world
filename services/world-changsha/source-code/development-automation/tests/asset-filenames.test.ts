import { expect, test } from "bun:test";
import { split } from "../assets";

test("district keys and surveys keep hexadecimal binary names, even for a single part", () => {
  const bytes = new Uint8Array(96_001).fill(7);
  for (const name of ["streets", "west", "blocks_2"]) {
    expect(split(name, bytes.subarray(1))[0]!.filename).toBe("assets/" + name + "-d91dd855.bin");
  }
  expect(split("a", bytes.subarray(1))[0]!.filename).toBe("assets/a-d91dd855.glb");
  expect(split("garden", bytes).map((v) => v.filename)).toEqual([
    "assets/garden-0-d91dd855.bin",
    "assets/garden-1-ca358758.bin",
  ]);
});
