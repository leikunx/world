import { expect, test } from "bun:test";
import sharp from "sharp";
import { eastName, schoolTablets } from "../src/east-inscription";

test("the pale strips between the street-facing plaques are nearly a plaque wide", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({}) },
  });
  const sides: { left: number; right: number }[] = [];
  try {
    eastName((_shape, color, x, _y, _z, width) => {
      if (color === 0x39242b) sides.push({ left: x - width / 2, right: x + width / 2 });
    });
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
  expect(sides).toHaveLength(8);
  sides.sort((a, b) => a.left - b.left);
  for (let i = 0; i < 6; i += 2) {
    const left = sides[i]!;
    const right = sides[i + 1]!;
    const gap = sides[i + 2]!.left - right.right;
    const ratio = gap / (right.right - left.left);
    expect(ratio).toBeGreaterThan(0.86);
    expect(ratio).toBeLessThan(0.98);
  }
});

test("the brush drawing of 中 keeps an open left curl and an enclosed right eye", async () => {
  const paths = schoolTablets[2].ink.map((path) => `<path fill-rule="evenodd" d="${path}"/>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">${paths.join("")}</svg>`;
  const alpha = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
  const ink = (x: number, y: number) => alpha[(y * 100 + x) * 4 + 3]!;

  expect(ink(21, 54)).toBeGreaterThan(180);
  expect(ink(30, 54)).toBe(0);
  expect(ink(28, 63)).toBeGreaterThan(180);
  expect(ink(57, 45)).toBeGreaterThan(180);
  expect(ink(68, 45)).toBe(0);
  expect(ink(77, 45)).toBeGreaterThan(180);
});
