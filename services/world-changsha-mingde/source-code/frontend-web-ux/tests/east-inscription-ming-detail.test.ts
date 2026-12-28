import { expect, test } from "bun:test";
import sharp from "sharp";
import { schoolTablets } from "../src/east-inscription";

test("the 明 downstrokes reach the lower turn and the hook rounds toward the plaque edge", async () => {
  const size = 400;
  const paths = schoolTablets[0].ink
    .map((path) => `<path fill-rule="evenodd" d="${path}"/>`)
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${paths}</svg>`;
  const pixels = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
  const ink = (x: number, y: number) => pixels[(y * 4 * size + x * 4) * 4 + 3]! >= 128;

  // The larger 53953549acdf plaque resolves the stroke tips and round foot.
  expect(ink(21, 72)).toBe(true);
  expect(ink(25, 72)).toBe(false);
  expect(ink(28, 72)).toBe(true);
  expect(ink(52, 69)).toBe(true);
  expect(ink(73, 85)).toBe(true);
  expect(ink(81, 89)).toBe(true);
  expect(ink(86, 85)).toBe(false);
});
