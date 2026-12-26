import { expect, test } from "bun:test";
import { Color, MeshLambertMaterial } from "three";
import { Builder, type Library } from "../src/kit";
import { exhibition } from "../src/shuren-exhibition";
import { relief } from "../src/shuren-plan";
import { tablets } from "../src/sizhen";

function captureCanvas() {
  const planks: { x: number; stops: string[] }[] = [];
  const text: { glyph: string; x: number; y: number; color: string }[] = [];
  const noop = () => {};
  const ctx = {
    fillStyle: "",
    createLinearGradient(x: number) {
      const stops: string[] = [];
      planks.push({ x, stops });
      return { addColorStop: (_offset: number, color: string) => stops.push(color) };
    },
    fillText(glyph: string, x: number, y: number) {
      text.push({ glyph, x, y, color: this.fillStyle });
    },
    fillRect: noop,
    strokeRect: noop,
    beginPath: noop,
    moveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    fill: noop,
    stroke: noop,
    save: noop,
    restore: noop,
    scale: noop,
    rotate: noop,
    translate: noop,
  };
  return { width: 0, height: 0, planks, text, getContext: () => ctx };
}

test("the main carving uses aligned dark, rounded battens and compact gold vertical excerpts", () => {
  const materials = Object.fromEntries(
    ["plain", "lacquer", "lantern"].map((name) => [name, new MeshLambertMaterial({ name })]),
  );
  const canvases: ReturnType<typeof captureCanvas>[] = [];
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement() {
        const canvas = captureCanvas();
        canvases.push(canvas);
        return canvas;
      },
    },
  });
  try {
    for (const low of [false, true]) {
      canvases.length = 0;
      const builder = new Builder({ materials } as unknown as Library, low);
      exhibition(builder, tablets);
      const face = canvases.find(({ planks }) => planks.length === 47)!;
      expect(face).toBeDefined();
      expect([face.width, face.height]).toEqual(low ? [1024, 384] : [2048, 512]);
      const parts = [...builder.items.values()];
      const board = parts.find(
        ({ mat }) => mat instanceof MeshLambertMaterial && mat.map?.image === face,
      )!.matrices[0]!.elements;
      const width = Math.abs(board[0]!);
      const center = board[12]!;
      const joints = parts
        .filter(({ shape }) => shape === "column")
        .flatMap(({ matrices }) => matrices.map(({ elements }) => elements))
        .filter(
          (m) =>
            Math.abs(m[14]! - (relief.z - 0.17)) < 1e-5 &&
            Math.abs(m[12]! - center) <= width / 2 + 1e-5,
        )
        .map((m) => m[12]!)
        .sort((a, b) => a - b);
      expect(joints).toHaveLength(face.planks.length + 1);
      for (const [i, plank] of face.planks.entries()) {
        expect((joints[i]! - center) / width + 0.5).toBeCloseTo(plank.x / face.width, 5);
        const wood = new Color(plank.stops[2]);
        expect(wood.r).toBeGreaterThan(new Color(plank.stops[0]).r * 3);
        expect(wood.r).toBeGreaterThan(new Color(plank.stops.at(-1)!).r * 3);
        expect(wood.r).toBeGreaterThan(wood.g);
      }

      const ink = face.text.filter((_, i) => i % 2 === 1);
      const lines = tablets[1].lines;
      expect(ink.map(({ glyph }) => glyph).join("")).toBe(lines.join(""));
      let offset = 0;
      let right = face.width;
      for (const [j, line] of lines.entries()) {
        const column = ink.slice(offset, offset + line.length);
        const x = column[0]!.x;
        expect(x).toBeLessThan(right);
        if (j === lines.length - 1) {
          expect(x).toBeLessThan(face.width * 0.16);
          expect(column[0]!.y).toBeGreaterThan(face.height * 0.5);
          expect(column.at(-1)!.y).toBeLessThan(face.height * 0.91);
        }
        for (const [k, glyph] of column.entries()) {
          const gold = new Color(glyph.color);
          expect(gold.r).toBeGreaterThan(gold.g);
          expect(gold.g).toBeGreaterThan(gold.b);
          expect(glyph.x).toBe(x);
          if (k) {
            const pitch = (glyph.y - column[k - 1]!.y) / face.height;
            expect(pitch).toBeGreaterThan(0.075);
            expect(pitch).toBeLessThan(j < lines.length - 3 ? 0.1 : 0.13);
          }
        }
        offset += line.length;
        right = x;
      }
    }
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "document", descriptor);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
