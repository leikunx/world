import { expect, test } from "bun:test";
import { partition } from "../parts";

test("single parts stay numbered and split files retain their original suffix", () => {
  const bytes = Buffer.alloc(96_001, 7);
  const single = partition("photo.webp", bytes.subarray(1));
  expect(single.urls).toEqual(["assets/photo-0-2R3YVeQf.webp"]);
  expect(single.parts.get(single.urls[0]!)!.buffer).toBe(bytes.buffer);
  const model = partition("model-a.glb", bytes);
  expect(model.urls).toEqual(["assets/model-a-0-2R3YVeQf.glb", "assets/model-a-1-yjWHWPbS.glb"]);
  expect([...model.parts.keys()]).toEqual(model.urls);
  expect(() => partition("model.1.glb", bytes)).toThrow("Invalid source model.1.glb");
  expect(() => partition("zero.bin", Buffer.alloc(0))).toThrow("Invalid source zero.bin");
});
