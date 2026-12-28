import { expect, test } from "bun:test";
import { classroom } from "../src/architecture";
import { revisedGround } from "../src/edition";
import type { Builder } from "../src/kit";
import { libraryBrickBand, librarySouth } from "../src/library-entrance-plan";
import { clear } from "../src/path";
import { wings } from "../src/site";

const index = wings.findIndex(([name]) => name === "图书馆");
const center = (libraryBrickBand.west + libraryBrickBand.east) / 2;
const { face, approach, interior } = librarySouth;
type Part = Parameters<Builder["add"]>;

for (const low of [true, false]) {
  const detail = low ? "mobile" : "desktop";
  test(`the library brick band fits above the south entry (${detail})`, () => {
    const parts: Part[] = [];
    const builder = {
      low,
      add: (...part: Part) => parts.push(part),
      box() {},
      beam() {},
    } as unknown as Builder;
    const document = Object.getOwnPropertyDescriptor(globalThis, "document");
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { createElement: () => ({}) },
    });
    try {
      classroom(builder, wings[index]!, index);
    } finally {
      if (document) Object.defineProperty(globalThis, "document", document);
      else Reflect.deleteProperty(globalThis, "document");
    }
    const band = parts.filter(
      ([shape, , x, y, z, width, height]) =>
        shape === "block" &&
        x - width / 2 >= libraryBrickBand.west - 1e-8 &&
        x + width / 2 <= libraryBrickBand.east + 1e-8 &&
        y >= 7.31 - 1e-8 &&
        y + height <= 10.95 + 1e-8 &&
        z > face - 0.1,
    );
    const panes = band.filter((part) => part[9] === "glass").sort((a, b) => a[2] - b[2]);
    expect(clear(approach, interior)).toBeTrue();
    expect(clear(interior, approach)).toBeTrue();
    if (!revisedGround) {
      expect(panes).toHaveLength(4);
      return;
    }

    expect(librarySouth.x).toBeCloseTo(120.825);
    expect(panes).toHaveLength(5);
    expect(panes[2]![2]).toBeCloseTo(center, 8);
    const pitch = panes[1]![2] - panes[0]![2];
    const brick = band.filter((part) => part[9] === "brick");
    for (const [i, pane] of panes.entries()) {
      const [, , x, y, z, width, height, depth] = pane;
      expect(height / width).toBeGreaterThan(4);
      expect(x).toBeCloseTo(center + (i - 2) * pitch, 8);
      const middle = y + height / 2;
      expect(
        brick.some(
          ([, , u, v, at, w, h, d]) =>
            Math.abs(u - x) < w / 2 && middle > v && middle < v + h && at + d / 2 > z + depth / 2,
        ),
      ).toBeFalse();
    }
    const trims = band.filter((part) => part[9] === "stone");
    expect(trims).toHaveLength(2);
    for (const [, , x, , , width] of trims) {
      expect(x - width / 2).toBeCloseTo(libraryBrickBand.west, 8);
      expect(x + width / 2).toBeCloseTo(libraryBrickBand.east, 8);
    }
    const front = (part: Part) => part[4] + part[7] / 2;
    expect(Math.max(...brick.map(front))).toBeGreaterThan(face + 0.4);
    expect(Math.max(...panes.map(front))).toBeLessThan(Math.max(...brick.map(front)));
    expect(Math.max(...band.map(front))).toBeLessThanOrEqual(face + 0.465 + 1e-8);
    expect(Math.max(...band.map(front))).toBeCloseTo(face + libraryBrickBand.front, 6);
    expect(Math.min(...band.map((p) => p[3]))).toBeCloseTo(libraryBrickBand.bottom, 6);
    expect(Math.max(...band.map((p) => p[3] + p[6]))).toBeCloseTo(libraryBrickBand.top, 6);
  });
}
