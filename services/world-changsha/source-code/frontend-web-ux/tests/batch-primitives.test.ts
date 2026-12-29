import { expect, test } from "bun:test";
import * as T from "three";
import { Batch, frame } from "../src/mesh";
import { Sheet, sheet } from "../src/survey-sheet";

test("rotated poles start on the requested axis and tapered tops keep their caps", () => {
  const b = new Batch();
  b.surface = 4;
  b.pole(3, 2, 5, 2, 4, 0x334455, 4, 1, Math.PI / 2);
  const m = b.finish("pole");
  expect(m).toBeInstanceOf(T.Mesh);
  expect(m.geometry.getAttribute("position").array.slice(0, 12)).toEqual(
    new Float32Array([1, 2, 5, 3, 2, 7, 3, 6, 6, 2, 6, 5]),
  );
  expect(b.count).toBe(12);
  expect(m.geometry.index!.array.slice(0, 9)).toEqual(new Uint16Array([0, 1, 2, 0, 2, 3, 4, 5, 6]));
  expect(m.geometry.getAttribute("finish").array).toEqual(new Uint8Array(28).fill(4));
  expect(m.castShadow && m.receiveShadow).toBeTrue();
  m.geometry.dispose();
  m.material.dispose();
});

test("local frames dispatch through the survey sheet's clipping overrides", () => {
  const b = new Sheet();
  const corner = frame(b, sheet.west, sheet.south, Math.PI / 2);
  expect(corner.at(1, 3, 2)).toEqual([sheet.west - 2, 3, sheet.south + 1]);
  corner.box(0, 2, 0, 4, 2, 4, 0x113399);
  const m = b.finish("cut");
  const p = m.geometry.getAttribute("position");
  expect(p.count).toBe(24);
  expect(b.count).toBe(8);
  for (let i = 0; i < p.count; i++) {
    expect(p.getX(i)).toBeGreaterThanOrEqual(sheet.west);
    expect(p.getZ(i)).toBeLessThanOrEqual(sheet.south);
  }
  m.geometry.dispose();
  m.material.dispose();
});
