import { expect, test } from "bun:test";
import sharp from "sharp";
import { schoolTablets } from "../src/east-inscription";

const pixelsPerUnit = 4;
const size = 100 * pixelsPerUnit;

async function mingInk() {
  const paths = schoolTablets[0].ink
    .map((path) => `<path fill-rule="evenodd" d="${path}"/>`)
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${paths}</svg>`;
  const pixels = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
  return (x: number, y: number) => {
    const index = Math.floor(y * pixelsPerUnit) * size + Math.floor(x * pixelsPerUnit);
    return pixels[index * 4 + 3]! >= 128;
  };
}

test("the left strokes of 明 turn inward and keep the lower slit open", async () => {
  const ink = await mingInk();
  // Coordinates from the plaque rectified in 2d9b97dd19df at 41.5 s.
  expect(ink(22, 62)).toBe(true);
  expect(ink(24, 65)).toBe(false);
  expect(ink(20, 68)).toBe(true);
  expect(ink(24, 68)).toBe(false);
  expect(ink(27, 68)).toBe(true);
  expect(ink(32, 68)).toBe(false);
});

test("the right stroke of 明 encloses a small eye above the left-facing return", async () => {
  const ink = await mingInk();
  expect(ink(60.5, 48)).toBe(true);
  expect(ink(64, 48)).toBe(false);
  expect(ink(67, 48)).toBe(true);

  let rightEdge = 0;
  for (let y = 73; y < 96; y += 1 / pixelsPerUnit) {
    for (let x = 55; x < 100; x += 1 / pixelsPerUnit) {
      if (ink(x, y)) rightEdge = Math.max(rightEdge, x + 1 / pixelsPerUnit);
    }
  }
  // Both photographs place the outer hook roughly 16–17 units from the edge.
  expect(100 - rightEdge).toBeGreaterThanOrEqual(15.5);
  expect(100 - rightEdge).toBeLessThanOrEqual(17.5);
});

test("the left-facing return in 明 leaves a notch above the joined foot", async () => {
  const ink = await mingInk();
  // Both rectified photos show the rising tip separated from the descending stroke.
  expect(ink(70, 80)).toBe(false);
  expect(ink(65.5, 81.25)).toBe(true);
  expect(ink(68, 81.5)).toBe(true);
  expect(ink(74, 81.5)).toBe(false);
  expect(ink(81, 81.5)).toBe(true);
  expect(ink(76.5, 82)).toBe(false);
  expect(ink(74, 85)).toBe(true);
  // The rising point tapers before reaching the shallow floor of the notch.
  expect(ink(64.75, 81.25)).toBe(true);
  expect(ink(68.5, 84.25)).toBe(false);
  expect(ink(75, 83)).toBe(true);
});
