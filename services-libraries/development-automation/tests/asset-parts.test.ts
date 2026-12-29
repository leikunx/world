import { expect, test } from "bun:test";
import { indexedParts, modelParts, namedParts, partSize, splitAsset } from "../src/asset-parts";

test("repeated blocks have distinct names and preserve their original views", () => {
  const bytes = Buffer.alloc(192_002, 7).subarray(1);
  const pieces = splitAsset(bytes, "meshes/tree.day.glb");
  expect(partSize).toBe(96_000);
  expect(pieces.map((p) => p.url)).toEqual([
    "assets/tree.day-0-2R3YVeQf.bin",
    "assets/tree.day-1-2R3YVeQf.bin",
    "assets/tree.day-2-yjWHWPbS.bin",
  ]);
  expect(pieces[1]!.data.byteOffset).toBe(bytes.byteOffset + 96_000);
  expect(pieces[2]!.data.buffer).toBe(bytes.buffer);
  expect(Buffer.concat(pieces.map((p) => p.data))).toEqual(bytes);
  const whole = bytes.subarray(0, 96_000);
  const [item] = splitAsset(whole, "tree.day.glb");
  expect(item!.url).toBe("assets/tree.day-2R3YVeQf.glb");
  expect(item!.data).not.toBe(whole);
  expect(() => splitAsset(Buffer.alloc(0), "empty.glb")).toThrow("Empty asset empty.glb");
});

test("indexed resource tables append in order without leaking other URLs", () => {
  const bytes = Buffer.alloc(96_001, 7);
  const first = indexedParts("glass.webp", bytes.subarray(1));
  const next = indexedParts("kit.glb", bytes, first.parts);
  expect(first.urls).toEqual(["assets/glass-0-2R3YVeQf.webp"]);
  expect(next.urls).toEqual(["assets/kit-0-2R3YVeQf.glb", "assets/kit-1-yjWHWPbS.glb"]);
  expect(next.parts).toBe(first.parts);
  expect([...first.parts.keys()]).toEqual([...first.urls, ...next.urls]);
  expect(indexedParts("empty.bin", Buffer.alloc(0), first.parts).urls).toEqual([]);
  expect(indexedParts("other.bin", bytes).parts.size).toBe(2);
});

test("named parts keep the chosen suffix and preview stem even when split", () => {
  const bytes = Buffer.alloc(96_001, 7);
  expect([...new Map(namedParts("tile-preview", ".webp", bytes)).keys()]).toEqual([
    "assets/tile-preview-0-2R3YVeQf.webp",
    "assets/tile-preview-1-yjWHWPbS.webp",
  ]);
  expect([...new Map(namedParts("tile", ".webp", bytes.subarray(1))).keys()]).toEqual([
    "assets/tile-2R3YVeQf.webp",
  ]);
});

test("model names use eight hexadecimal characters on exact Uint8Array slices", () => {
  const bytes = new Uint8Array(96_002).fill(7).subarray(1);
  const whole = bytes.subarray(1);
  expect(modelParts("mesh", whole)[0]!.filename).toBe("assets/mesh-d91dd855.glb");
  expect(modelParts("mesh", whole, ".bin")[0]!.filename).toBe("assets/mesh-d91dd855.bin");
  const parts = modelParts("mesh", bytes);
  expect(parts.map((p) => p.filename)).toEqual([
    "assets/mesh-0-d91dd855.bin",
    "assets/mesh-1-ca358758.bin",
  ]);
  expect(parts[1]!.chunk.byteOffset).toBe(bytes.byteOffset + 96_000);
  expect(parts[1]!.chunk.buffer).toBe(bytes.buffer);
});
