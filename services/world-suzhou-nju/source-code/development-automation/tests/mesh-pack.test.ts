import { expect, test } from "bun:test";
import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { heights } from "../../frontend-web-ux/mesh-stream";
import { geometry } from "../../frontend-web-ux/geometry";
import { heightFile, packHeights, packMeshes, verifyMeshes } from "../mesh-pack";
import { walkFile } from "../../frontend-web-ux/regions";

const source = (name: string) =>
  gunzipSync(readFileSync(join(import.meta.dir, "../../../models", name)));

test("the overview and every half-metre support height match the original walk surface", () => {
  const names = ["land.bin", ...Array.from({ length: 16 }, (_, id) => walkFile(id))];
  let samples = 0;
  for (const name of names) {
    expect(heightFile(name)).toBe(true);
    const raw = source(name);
    const overview = name === "land.bin";
    const width = overview ? 384 : 768;
    const height = overview ? 336 : 672;
    const decoded = heights(packHeights(name, raw), width, height);
    const expected = new Int16Array(
      raw.buffer,
      raw.byteOffset + (overview ? 8 : 0),
      width * height,
    );
    if (!overview) {
      for (let row = 0; row < expected.length; row += width)
        for (let j = row + 1; j < row + width; j++) expected[j] += expected[j - 1];
    }
    expect(
      Buffer.from(decoded.buffer).equals(
        Buffer.from(expected.buffer, expected.byteOffset, expected.byteLength),
      ),
      name,
    ).toBe(true);
    samples += decoded.length;
  }
  expect(samples).toBe(8386560);
});

test("height differences reset at each row and reject broken lengths and overflows", () => {
  // Absolute -32768, a step of +65535, then a new row at +2 with a -3 step.
  const data = Uint8Array.of(255, 255, 3, 254, 255, 7, 4, 5);
  expect(Array.from(heights(data, 2, 2))).toEqual([-32768, 32767, 2, -1]);
  for (const broken of [
    data.slice(0, -1),
    Uint8Array.of(1, 2, 3, 128),
    Uint8Array.of(...data, 2),
    Uint8Array.of(1, 2, 3, 128, 128, 128),
    Uint8Array.of(254, 255, 3, 2, 1, 2),
  ])
    expect(() => heights(broken, 2, 2)).toThrow();
});

test("mesh boundaries, counts and per-field contents are enforced", () => {
  const raw = source("block-03.bin");
  const packed = packMeshes(raw);
  const bytes = packed.slice();
  const header = new DataView(bytes.buffer);
  expect(() => geometry(bytes.buffer.slice(0, -1))).toThrow();
  expect(() => geometry(bytes.buffer.slice(0, 16))).toThrow();
  bytes[16] ^= 1;
  expect(() => verifyMeshes(raw, bytes)).toThrow();
  bytes.set([128, 128, 128, 128, 16], 16);
  expect(() => geometry(bytes.buffer)).toThrow();
  header.setUint32(4, 0xffffffff, true);
  expect(() => geometry(bytes.buffer)).toThrow();
  expect(() => packMeshes(raw.subarray(0, raw.length - 1))).toThrow();
});
