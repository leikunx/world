import { expect, test } from "bun:test";
import sharp from "sharp";
import { eastName, schoolTablets } from "../src/east-inscription";

test("the first east gate plaque gap is slightly narrower than the next two", () => {
  const document = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({}) },
  });
  const frameSides: { x: number; width: number }[] = [];
  try {
    eastName((_shape, color, x, _y, _z, width) => {
      if (color === 0x39242b) frameSides.push({ x, width });
    });
  } finally {
    if (document) Object.defineProperty(globalThis, "document", document);
    else Reflect.deleteProperty(globalThis, "document");
  }
  frameSides.sort((a, b) => a.x - b.x);
  expect(frameSides).toHaveLength(8);
  const frames = [0, 2, 4, 6].map((i) => {
    const left = frameSides[i]!;
    const right = frameSides[i + 1]!;
    return { left: left.x - left.width / 2, right: right.x + right.width / 2 };
  });
  const gaps = frames.slice(0, -1).map((left, index) => {
    const right = frames[index + 1]!;
    const meanWidth = (left.right - left.left + right.right - right.left) / 2;
    return (right.left - left.right) / meanWidth;
  });
  for (const ratio of gaps) expect(ratio).toBeLessThan(0.88);
  expect(gaps[0]!).toBeLessThan(gaps[1]!);
  expect(gaps[0]!).toBeLessThan(gaps[2]!);
});

test("the 中 curl has the horizontal margins visible in the rectified plaque", async () => {
  const ring = schoolTablets[2].ink[1];
  const size = 400;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100"><path fill-rule="evenodd" d="${ring}"/></svg>`;
  const alpha = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
  let left = size;
  let right = 0;
  for (let pixel = 0; pixel < size * size; pixel++) {
    if (alpha[pixel * 4 + 3]! < 128) continue;
    const x = pixel % size;
    left = Math.min(left, x);
    right = Math.max(right, x + 1);
  }
  expect(left / (size / 100)).toBeGreaterThanOrEqual(20.5);
  expect(left / (size / 100)).toBeLessThan(22);
  expect(right / (size / 100)).toBeGreaterThan(77);
  expect(right / (size / 100)).toBeLessThanOrEqual(79);
});
