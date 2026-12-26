import { expect, test } from "bun:test";
import { MeshLambertMaterial } from "three";
import { birthdayRoom } from "../src/birthday";
import { Builder, type Library } from "../src/kit";

test("both dining detail levels place the green poster in the white bay beside the birthday print", () => {
  const letters: { text: string; x: number; color: string }[] = [];
  const panels: { x: number; width: number; color: string }[] = [];
  const noop = () => {};
  let left = 0;
  const ctx = {
    fillStyle: "",
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
    fillRect(x: number, _y: number, width: number) {
      panels.push({ x, width, color: this.fillStyle });
    },
    fillText(text: string, x: number) {
      letters.push({ text, x: x + left, color: this.fillStyle });
    },
    translate(x: number) {
      left = x;
    },
    restore() {
      left = 0;
    },
    arc: noop,
    beginPath: noop,
    ellipse: noop,
    fill: noop,
    lineTo: noop,
    moveTo: noop,
    rotate: noop,
    save: noop,
    stroke: noop,
    strokeRect: noop,
  };
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) },
  });
  try {
    for (const low of [true, false]) {
      letters.length = 0;
      panels.length = 0;
      const materials = Object.fromEntries(
        ["plain", "lacquer", "clear", "shadow"].map((name) => [
          name,
          new MeshLambertMaterial({ name }),
        ]),
      );
      const builder = new Builder({ materials } as unknown as Library, low);
      birthdayRoom(builder);
      const wall = [...builder.items.values()].find(
        ({ shape, mat }) => shape === "block" && mat.name === "decal",
      )!;
      const matrix = wall.matrices[0]!.elements;
      const canvas = (wall.mat as MeshLambertMaterial).map!.image as HTMLCanvasElement;
      expect(canvas.width * canvas.height).toBeLessThanOrEqual(640 * 320);
      const bay = panels.find(({ color }) => color === "#efede5")!;
      const poster = panels.find(({ color }) => color === "#3b995d")!;
      expect(poster.x).toBeGreaterThan(bay.x);
      expect(poster.x + poster.width).toBeLessThan(bay.x + bay.width);
      expect(letters.map(({ text }) => text)).toEqual(["生日快乐", "Happy Birthday", "油"]);
      for (const heading of letters.slice(0, 2)) {
        expect(heading.color).toBe("#174f95");
        expect(heading.x).toBeLessThan(bay.x);
      }
      expect(letters[2]!.x).toBeGreaterThan(poster.x);
      expect(letters[2]!.x).toBeLessThan(poster.x + poster.width);
      const blocks = [...builder.items.values()].flatMap((part) =>
        part.matrices.map((m, i) => ({
          transform: m.elements,
          color: part.colors[i]!.getHex(),
        })),
      );
      const rail = blocks.find(({ color }) => color === 0x59c09c)!.transform;
      const bayStart = matrix[14]! + matrix[2]! * (bay.x / canvas.width - 0.5);
      expect(rail[14]! + rail[2]! / 2).toBeCloseTo(bayStart, 2);
    }
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "document", descriptor);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
