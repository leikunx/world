import { revisedGround } from "../src/edition";
import { expect, test } from "bun:test";
import { MeshLambertMaterial } from "three";
import { Builder, type Library } from "../src/kit";
import { flatCarving } from "../src/shuren-exhibition";
import { tablets } from "../src/sizhen";

test("the current board gains closely spaced ink traces without adding guessed characters", () => {
  const letters: { text: string; x: number }[] = [];
  const traces: { x: number; y: number; w: number; h: number }[] = [];
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({
      fillStyle: "",
      fillRect(x: number, y: number, w: number, h: number) {
        if (this.fillStyle === "#83a68d68") traces.push({ x, y, w, h });
      },
      fillText(text: string, x: number) {
        if (this.fillStyle !== "#352923") letters.push({ text, x });
      },
    }),
  };
  const saved = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => canvas },
  });

  const library = {
    materials: { plain: new MeshLambertMaterial() },
  } as unknown as Library;
  try {
    for (const low of [false, true]) {
      letters.length = traces.length = 0;
      flatCarving(new Builder(library, low), tablets[1]);
      expect(letters.map(({ text }) => text).join("")).toBe(tablets[1].lines.join(""));
      const band = (x: number) => Math.round(((0.959 - x / canvas.width) * 27) / 0.9);
      const letterBands = new Set(letters.map(({ x }) => band(x)));
      const traceBands = new Set(traces.map(({ x, w }) => band(x + w / 2)));
      expect(letterBands.size).toBe(tablets[1].lines.length - (revisedGround ? 1 : 0));
      expect(traceBands.size + letterBands.size).toBe(28);
      for (const i of traceBands) expect(letterBands.has(i)).toBeFalse();
      for (const { x, y, w, h } of traces) {
        const position = (x + w / 2) / canvas.width;
        expect(position).toBeGreaterThan(0.05);
        expect(position).toBeLessThan(0.96);
        expect(y / canvas.height).toBeGreaterThan(0.06);
        expect((y + h) / canvas.height).toBeLessThan(position > 0.72 ? 0.51 : 0.94);
      }
    }
  } finally {
    if (saved) Object.defineProperty(globalThis, "document", saved);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
