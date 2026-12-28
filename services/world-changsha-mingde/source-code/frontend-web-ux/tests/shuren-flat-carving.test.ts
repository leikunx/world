import { expect, test } from "bun:test";
import { Color, MeshLambertMaterial, Vector3 } from "three";
import { edition, revisedGround } from "../src/edition";
import { Builder, type Library } from "../src/kit";
import { allowed, footstep, initial } from "../src/navigation";
import { flatCarving } from "../src/shuren-exhibition";
import { blueStand, hallLevel, hallX, relief } from "../src/shuren-plan";
import { flatTablet } from "../src/shuren-tablet-plan";
import { furnishShuren, tablets } from "../src/sizhen";

const finishes = ["plain", "stone", "brick", "glass", "clear", "lantern", "lacquer", "shadow"];
const materials = Object.fromEntries(
  finishes.map((name) => [name, new MeshLambertMaterial({ name })]),
);
const library = { materials } as unknown as Library;

test("the current side-wall texture sets green excerpts right to left with the seal below the signature", () => {
  const glyphs: { text: string; x: number; y: number; color: string }[] = [];
  const fills: { x: number; y: number; w: number; h: number; color: string }[] = [];
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({
      fillStyle: "",
      fillText(text: string, x: number, y: number) {
        glyphs.push({ text, x, y, color: this.fillStyle });
      },
      fillRect(x: number, y: number, w: number, h: number) {
        fills.push({ x, y, w, h, color: this.fillStyle });
      },
    }),
  };
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => canvas },
  });
  try {
    for (const low of [false, true]) {
      glyphs.length = fills.length = 0;
      const b = new Builder(library, low);
      flatCarving(b, tablets[1]);
      expect([canvas.width, canvas.height]).toEqual(low ? [1024, 340] : [1536, 512]);
      expect(fills.filter(({ color }) => color === "#47231e")).toHaveLength(24);
      const ink = glyphs.filter((_, i) => i % 2 === 1);
      expect(ink.map(({ text }) => text).join("")).toBe(tablets[1].lines.join(""));
      let consumed = 0;
      let previous = canvas.width;
      for (const line of tablets[1].lines) {
        const column = ink.slice(consumed, consumed + line.length);
        const { x } = column[0]!;
        if (revisedGround && line === "蔡元培") {
          expect(x).toBe(previous);
          expect(column[0]!.y).toBeGreaterThan(ink[consumed - 1]!.y);
        } else expect(x).toBeLessThan(previous);
        for (const [i, glyph] of column.entries()) {
          const green = new Color(glyph.color);
          expect(green.g).toBeGreaterThan(green.r);
          expect(green.g).toBeGreaterThan(green.b);
          expect(glyph.x).toBe(x);
          if (i) expect(glyph.y).toBeGreaterThan(column[i - 1]!.y);
        }
        consumed += line.length;
        previous = x;
      }
      const seal = fills.find(({ color }) => color === "#963e3b")!;
      const signature = ink.at(-1)!;
      expect(signature.x).toBeLessThan(canvas.width * 0.1);
      expect(seal.x + seal.w / 2).toBeCloseTo(signature.x, 5);
      expect(seal.y).toBeGreaterThan(signature.y);
      expect(seal.y + seal.h).toBeLessThan(canvas.height);
    }
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "document", descriptor);
    else Reflect.deleteProperty(globalThis, "document");
  }
});

test("the default board stays flush to the old wall, with the old exhibition in dated editions", () => {
  for (const low of [false, true]) {
    const b = new Builder(library, low);
    const canRead = furnishShuren(b, tablets);
    const parts = [...b.items.values()].flatMap(({ matrices }) =>
      matrices.map((matrix) => {
        const { x, y, z } = new Vector3().setFromMatrixPosition(matrix);
        return { matrix, x, y, z, width: Math.abs(matrix.elements[0]!) };
      }),
    );
    const wall = parts.find(
      ({ x, z, width }) =>
        x === relief.x && z === relief.z + 0.08 && width === relief.width + 0.254,
    )!;
    const board = parts.find(({ x, width }) => x === flatTablet.x && width === flatTablet.width);
    const slopingCases = parts.filter(
      ({ matrix, z }) => z > 14.6 && z < 14.9 && Math.abs(matrix.elements[6]!) > 0.3,
    );
    expect(wall).toBeDefined();
    expect(parts.some(({ x, z }) => x === blueStand.x && z === blueStand.z)).toBe(!!edition);
    expect(slopingCases).toHaveLength(edition ? 16 : 0);
    expect(b.root.children.some(({ name }) => name.includes("展柜前盆栽"))).toBe(!!edition);
    if (edition) {
      expect(board).toBeUndefined();
    } else {
      expect(board).toBeDefined();
      const front = new Vector3(0, 0, 0.5).applyMatrix4(board!.matrix);
      const rear = new Vector3(0, 0, -0.5).applyMatrix4(board!.matrix);
      const oldWallFront = wall.z - Math.abs(wall.matrix.elements[10]!) / 2;
      expect(front.z).toBeCloseTo(flatTablet.face, 6);
      expect(rear.z).toBeCloseTo(oldWallFront, 6);
      expect(board!.y - flatTablet.height / 2).toBeCloseTo(hallLevel + 1.52, 6);
    }
    expect(canRead(hallX, 7.6)).toBeTrue();
    expect(canRead(hallX, 4.3)).toBeFalse();
    if (edition) expect(canRead(hallX, 14.65)).toBeFalse();
    expect(tablets.map(({ name }) => name)).toEqual(["校训", "题跋", "四箴"]);
  }
});

if (!edition) {
  test("the board can be read on the last walkable step at the center and both ends", () => {
    const canRead = furnishShuren(new Builder(library, false), tablets);
    const left = flatTablet.x - flatTablet.width / 2;
    const right = flatTablet.x + flatTablet.width / 2;
    const z = 14.7;
    const reading = [hallX, left + 0.05, right - 0.05].map((x) => {
      const walker = { ...initial(), x, z: 14.55 };
      expect(allowed(walker.x, walker.z)).toBeTrue();
      expect(footstep(walker, x, z)).toBeTrue();
      expect(footstep(walker, x, 14.8)).toBeFalse();
      expect(canRead(x, flatTablet.face)).toBeFalse();
      return canRead(walker.x, walker.z);
    });
    expect(reading).toEqual([true, true, true]);
    expect(canRead(left - 0.05, z)).toBeFalse();
    expect(canRead(right + 0.05, z)).toBeFalse();
  });
}
