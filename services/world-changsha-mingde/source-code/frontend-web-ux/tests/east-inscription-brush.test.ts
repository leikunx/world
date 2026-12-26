import { expect, test } from "bun:test";
import sharp from "sharp";
import { schoolTablets } from "../src/east-inscription";

const pixelsPerUnit = 4;
const size = 100 * pixelsPerUnit;

async function glyphInk(glyph: (typeof schoolTablets)[number]["glyph"]) {
  const tablet = schoolTablets.find((entry) => entry.glyph === glyph)!;
  const paths = tablet.ink.map((path) => `<path fill-rule="evenodd" d="${path}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${paths}</svg>`;
  const pixels = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
  return (x: number, y: number) =>
    pixels[(Math.floor(y * pixelsPerUnit) * size + Math.floor(x * pixelsPerUnit)) * 4 + 3]! >= 128;
}

function span(from: number, to: number, matches: (unit: number) => boolean) {
  let length = 0;
  for (let pixel = from * pixelsPerUnit; pixel < to * pixelsPerUnit; pixel++) {
    if (matches((pixel + 0.5) / pixelsPerUnit)) length += 1 / pixelsPerUnit;
  }
  return length;
}

test("the 日 stroke in 明 broadens at the shoulder and thins lower down", async () => {
  const ink = await glyphInk("明");
  const shoulder = span(11, 23, (x) => ink(x, 42));
  const lower = span(11, 23, (x) => ink(x, 62));
  expect(shoulder).toBeGreaterThanOrEqual(8.5);
  expect(lower).toBeLessThan(6.5);
});

test("the lower left stroke of 德 sits under the falling brush tip", async () => {
  const ink = await glyphInk("德");
  expect(ink(20, 72)).toBe(true);
  expect(ink(25, 72)).toBe(false);
});

test("the 中 right eye is taller than it is wide", async () => {
  const ink = await glyphInk("中");
  // The clear opening in 53953549acdf and gate-plaque-r is about 9 by 10 units.
  const width = span(62, 77, (x) => !ink(x, 45));
  const height = span(38, 54, (y) => !ink(68, y));
  expect(width).toBeGreaterThanOrEqual(7.5);
  expect(width).toBeLessThan(10);
  expect(height).toBeGreaterThan(width);
  expect(height).toBeLessThan(12);
});

test("the lower eye of 学 stays compact inside the returning hook", async () => {
  const ink = await glyphInk("学");
  const width = span(42, 58, (x) => !ink(x, 83));
  expect(ink(42, 83)).toBe(true);
  expect(ink(57, 83)).toBe(true);
  expect(width).toBeGreaterThan(8);
  expect(width).toBeLessThan(12);
});
