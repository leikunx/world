import { expect, test } from "bun:test";
import sharp from "sharp";
import { schoolTablets } from "../src/east-inscription";

test("the small eye in 明 remains open between two brush strokes", async () => {
  const pixelsPerUnit = 4;
  const size = 100 * pixelsPerUnit;
  const paths = schoolTablets[0].ink
    .map((path) => `<path fill-rule="evenodd" d="${path}"/>`)
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${paths}</svg>`;
  const pixels = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
  const y = 48 * pixelsPerUnit;
  const hasInk = (pixel: number) => pixels[(y * size + pixel) * 4 + 3]! >= 128;

  // The three rectified views resolve a narrow enclosed opening here.
  const left = 62 * pixelsPerUnit;
  const right = 68 * pixelsPerUnit;
  expect(hasInk(left)).toBe(true);
  expect(hasInk(right)).toBe(true);
  let whitePixels = 0;
  for (let pixel = left; pixel < right; pixel++) {
    if (!hasInk(pixel)) whitePixels++;
  }
  const width = whitePixels / pixelsPerUnit;
  expect(width).toBeGreaterThanOrEqual(3.5);
  expect(width).toBeLessThanOrEqual(4.25);
});
