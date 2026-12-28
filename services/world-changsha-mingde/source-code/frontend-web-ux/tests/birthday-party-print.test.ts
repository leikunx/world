import { expect, test } from "bun:test";
import { MeshLambertMaterial } from "three";
import { birthdayRoom } from "../src/birthday";
import { Builder, type Library } from "../src/kit";

test("the birthday print keeps the navy stars and uneven gift stack on the timber display", () => {
  const stars: number[] = [];
  const blocks: { x: number; y: number; width: number; height: number; color: string }[] = [];
  const noop = () => {};
  let left = 0;
  let points = 0;
  const ctx = {
    fillStyle: "",
    createLinearGradient: () => ({ addColorStop: noop }),
    fillRect(x: number, y: number, width: number, height: number) {
      blocks.push({ x, y, width, height, color: this.fillStyle });
    },
    beginPath() {
      points = 0;
    },
    moveTo(x: number) {
      left = x;
    },
    lineTo() {
      points++;
    },
    fill() {
      if (this.fillStyle === "#174f95" && points === 10) stars.push(left);
    },
    arc: noop,
    ellipse: noop,
    fillText: noop,
    rotate: noop,
    save: noop,
    restore: noop,
    stroke: noop,
    strokeRect: noop,
    translate: noop,
  };
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext() {
          return this.width === 512
            ? ctx
            : {
                createLinearGradient: ctx.createLinearGradient,
                createRadialGradient: ctx.createLinearGradient,
                fillRect: noop,
              };
        },
      }),
    },
  });
  try {
    for (const low of [true, false]) {
      stars.length = 0;
      blocks.length = 0;
      const materials = Object.fromEntries(
        ["plain", "lacquer", "clear", "shadow"].map((name) => [
          name,
          new MeshLambertMaterial({ name }),
        ]),
      );
      birthdayRoom(new Builder({ materials } as unknown as Library, low));
      const paper = blocks.find(({ color }) => color === "#fffaf1")!;
      const bay = blocks.find(({ color }) => color === "#efede5")!;
      expect(stars).toHaveLength(5);
      for (const x of stars) {
        expect(x).toBeGreaterThan(paper.x);
        expect(x).toBeLessThan(paper.x + paper.width);
      }
      const cyan = blocks.find(({ color }) => color === "#49bbdc")!;
      const redBottom = blocks.find(({ color }) => color === "#e74c42")!;
      const redTop = blocks.find(({ color }) => color === "#dc453d")!;
      expect(cyan.width).toBeGreaterThan(3 * cyan.height);
      expect(cyan.y + cyan.height).toBe(redBottom.y + redBottom.height);
      expect(redTop.y + redTop.height).toBe(redBottom.y);
      expect(redTop.x).toBeGreaterThan(redBottom.x);
      expect(redTop.x + redTop.width).toBeLessThan(redBottom.x + redBottom.width);
      expect(redBottom.x + redBottom.width).toBeLessThan(bay.x);
    }
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "document", descriptor);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
