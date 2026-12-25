import { expect, test } from "bun:test";
import { readTerrainRows, copyRows, literal } from "../../frontend-web-ux/src/terrain-rows";
import { decode, height, width } from "../../frontend-web-ux/src/land";
import { encodeTerrainRows, groundTransport } from "../terrain-rows";

const buffer = (b: Uint8Array) => Uint8Array.from(b).buffer;
test("ground transport and the original survey agree at all 8,388,608 cells", async () => {
  const raw = Buffer.from(
    await Bun.file(
      new URL("../../frontend-web-ux/src/assets/land.bin", import.meta.url),
    ).arrayBuffer(),
  );
  const wire = groundTransport(raw);
  const actual = decode(buffer(wire));
  expect(actual.length).toBe(width * height);
  expect(Buffer.from(actual).equals(decode(buffer(raw)))).toBe(true);
  expect(wire.length).toBeLessThan(raw.length);
  expect(() => decode(buffer(wire), 5, 31)).toThrow();
});
test("row changes, copied spans, new openings and long literal lengths round trip", () => {
  for (const w of [1, 31, 127, 128, 129, 255, 256, 4096, 16383]) {
    const h = 13;
    const cells = Uint8Array.from({ length: w * h }, (_, i) => {
      const r = Math.floor(i / w),
        x = i % w;
      if (r < 2) return x % 14;
      if (r === 2 || r === 3) return 8;
      if (r < 6) return x < 64 - r ? 13 : 0;
      if (r < 9) return Math.floor(x / (r + 3)) % 5;
      return x % 79 === 1 ? 2 : 3;
    });
    const packed = encodeTerrainRows(cells, w, h);
    expect(Buffer.from(readTerrainRows(buffer(packed), w, h)).equals(cells)).toBe(true);
    expect(encodeTerrainRows(cells, w, h)).toEqual(packed);
    expect(() => readTerrainRows(buffer(packed), w - 1, h)).toThrow();
    expect(() => readTerrainRows(buffer(packed), w, h + 1)).toThrow();
  }
});
test("malformed rows cannot borrow cells from a neighbouring row or leave a partial grid", () => {
  const valid = encodeTerrainRows(Uint8Array.of(3, 3, 3, 3), 2, 2);
  const header = [...valid.subarray(0, 8)];
  const literalRow = [literal + 3, 2];
  for (let i = 0; i < valid.length; i++)
    expect(() => readTerrainRows(buffer(valid.subarray(0, i)), 2, 2)).toThrow();
  for (const bad of [
    [0],
    [255, 2],
    [literal, 0],
    [literal, 3],
    [literal, 128, 128],
    [literal, 128, 0],
    [...literalRow, copyRows, 2],
    [...literalRow, copyRows, 0],
    [...literalRow, 3],
    [...literalRow, 30],
    [...literalRow, 2],
    [...literalRow, 0, 0],
  ])
    expect(() => readTerrainRows(Uint8Array.from([...header, ...bad]).buffer, 2, 2)).toThrow();
  expect(() => encodeTerrainRows(Uint8Array.of(14), 1, 1)).toThrow();
  expect(() => encodeTerrainRows(Uint8Array.of(1), 2, 1)).toThrow();
});
