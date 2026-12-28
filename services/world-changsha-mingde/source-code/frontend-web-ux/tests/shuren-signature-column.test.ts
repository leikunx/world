import { revisedGround } from "../src/edition";
import { expect, test } from "bun:test";
import { MeshLambertMaterial } from "three";
import { Builder, type Library } from "../src/kit";
import { flatCarving } from "../src/shuren-exhibition";
import { tablets } from "../src/sizhen";

test("the date and signature follow the selected woodcut with a seal under the signature", () => {
  const letters: { text: string; x: number; y: number }[] = [];
  const seals: { x: number; top: number; bottom: number }[] = [];
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({
      fillStyle: "",
      fillText(text: string, x: number, y: number) {
        if (this.fillStyle !== "#352923") letters.push({ text, x, y });
      },
      fillRect(x: number, y: number, width: number, height: number) {
        if (this.fillStyle === "#963e3b")
          seals.push({ x: x + width / 2, top: y, bottom: y + height });
      },
    }),
  };
  const saved = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => canvas },
  });

  const library = { materials: { plain: new MeshLambertMaterial() } } as unknown as Library;
  const tablet = tablets[1];
  try {
    for (const low of [false, true]) {
      letters.length = seals.length = 0;
      flatCarving(new Builder(library, low), tablet);
      expect(letters.map(({ text }) => text).join("")).toBe(tablet.lines.join(""));
      const closing = letters.slice(-"三月十五日蔡元培".length);
      const { x, y: first } = closing[0]!;
      const pitch = closing[1]!.y - first;
      if (!revisedGround) {
        const signatureX = closing[5]!.x;
        expect(x).toBeGreaterThan(signatureX);
        expect(closing.slice(0, 5).every((g) => g.x === x)).toBeTrue();
        expect(closing.slice(5).every((g) => g.x === signatureX)).toBeTrue();
        expect(seals).toHaveLength(1);
        expect(seals[0]!.x).toBeCloseTo(signatureX, 5);
        expect(seals[0]!.top).toBeGreaterThan(closing.at(-1)!.y);
        continue;
      }
      expect(x).toBeLessThan(canvas.width * 0.1);
      expect(first).toBeGreaterThan(0);
      expect(pitch).toBeGreaterThan(0);
      expect(letters.at(-closing.length - 1)!.x).toBeGreaterThan(x);
      for (const [index, glyph] of closing.entries()) {
        expect(glyph.x).toBe(x);
        expect(glyph.y).toBeCloseTo(first + index * pitch, 5);
      }
      expect(seals).toHaveLength(1);
      expect(seals[0]!.x).toBeCloseTo(x, 5);
      expect(seals[0]!.top).toBeGreaterThan(closing.at(-1)!.y);
      expect(seals[0]!.bottom).toBeLessThan(canvas.height);
    }
  } finally {
    if (saved) Object.defineProperty(globalThis, "document", saved);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
