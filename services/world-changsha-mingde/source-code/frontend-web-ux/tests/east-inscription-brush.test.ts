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

test("the 月 stroke in 明 widens into its left-facing return", async () => {
  const ink = await glyphInk("明");
  // All three rectified views show a wider descending stroke as it nears the return.
  const upper = span(68, 90, (x) => ink(x, 74));
  const lower = span(68, 90, (x) => ink(x, 78));
  expect(upper).toBeGreaterThanOrEqual(6);
  expect(lower).toBeGreaterThanOrEqual(upper + 0.5);
  expect(lower).toBeLessThanOrEqual(8.25);
});

test("the descending 月 stroke leaves room for the turn at y=76", async () => {
  const ink = await glyphInk("明");
  // The game frames put this stroke above the 6.75–7.00 unit photo range.
  // Leave room for the extra width measured in the game frames.
  expect(span(68, 90, (x) => ink(x, 76))).toBeLessThanOrEqual(6.5);
});

test.each([
  ["德", 11, 14.5],
  ["中", 13.75, 16],
] as const)(
  "the highest brush tip of %s leaves the photographed clearance",
  async (glyph, min, max) => {
    const ink = await glyphInk(glyph);
    const rowHasInk = (y: number) => span(0, 100, (x) => ink(x, y)) > 0;
    expect(span(0, min, rowHasInk)).toBe(0);
    expect(span(min, max, rowHasInk)).toBeGreaterThan(0);
  },
);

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

test.each([
  ["center", 40, 53, 15.25, 18.5],
  ["right", 53, 79, 17.5, 20.5],
] as const)(
  "the %s upper dot of 学 leaves space above it and above the cap",
  async (_, left, right, min, max) => {
    const ink = await glyphInk("学");
    let area = 0;
    let verticalMoment = 0;
    for (let pixel = 5 * pixelsPerUnit; pixel < 27 * pixelsPerUnit; pixel++) {
      const y = (pixel + 0.5) / pixelsPerUnit;
      const width = span(left, right, (x) => ink(x, y));
      area += width;
      verticalMoment += width * y;
    }
    const center = verticalMoment / area;
    expect(center).toBeGreaterThanOrEqual(min);
    expect(center).toBeLessThanOrEqual(max);
    const rowHasInk = (y: number) => span(left, right, (x) => ink(x, y)) > 0;
    expect(span(27, 29, rowHasInk)).toBe(0);
  },
);

test("the 学 cap keeps a turn below the gap under the right dot", async () => {
  const ink = await glyphInk("学");
  const crestHasInk = (y: number) => span(64, 80, (x) => ink(x, y)) >= 1;
  expect(span(28, 32, crestHasInk)).toBe(0);
  expect(span(33, 38, crestHasInk)).toBeGreaterThanOrEqual(3);
  expect(span(73, 86, (x) => ink(x, 46))).toBeGreaterThanOrEqual(2);
});

test("the lower eye of 学 stays compact inside the returning hook", async () => {
  const ink = await glyphInk("学");
  const width = span(42, 58, (x) => !ink(x, 83));
  expect(ink(42, 83)).toBe(true);
  expect(ink(57, 83)).toBe(true);
  expect(width).toBeGreaterThan(8);
  expect(width).toBeLessThan(12);
});

test("the lower return in 学 stays broad to the right of the eye", async () => {
  const ink = await glyphInk("学");
  // All three rectified views retain the outer rim beyond x=61 near the foot.
  const rim = span(55, 66, (x) => ink(x, 86));
  expect(rim).toBeGreaterThanOrEqual(6.75);
  expect(rim).toBeLessThanOrEqual(9.25);
  expect(ink(61, 89)).toBe(true);
});

test("the left falling dot in 德 leaves a clear gap before the lower sweep", async () => {
  const ink = await glyphInk("德");
  expect(ink(42, 83)).toBe(true);
  expect(ink(45, 84)).toBe(false);
  expect(ink(59, 84)).toBe(true);
});

test("the 中 stem ends without a broad bulb", async () => {
  const ink = await glyphInk("中");
  const width = (y: number) => span(48, 65, (x) => ink(x, y));
  const stem = (width(76) + width(77) + width(78)) / 3;
  const foot = (width(88) + width(89) + width(90)) / 3;
  expect(foot).toBeGreaterThanOrEqual(stem);
  expect(foot).toBeLessThanOrEqual(stem * 1.2);
});

test("the white eye of the 学 loop keeps its open upper-right corner", async () => {
  const ink = await glyphInk("学");
  let eye = 0;
  for (let y = 77; y < 88; y += 1 / pixelsPerUnit) {
    eye += span(44, 58, (x) => !ink(x, y)) / pixelsPerUnit;
  }
  expect(eye).toBeGreaterThanOrEqual(85);
});
