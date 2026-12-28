import { expect, test } from "bun:test";
import { MeshLambertMaterial } from "three";
import { tower } from "../src/gate";
import type { Builder } from "../src/kit";
import { preparePaint } from "../src/materials";

type Part = Parameters<Builder["add"]>;

test("the current east tower reads 樂誠堂 above a six-by-two window and seven recesses", () => {
  const savedDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const savedPath = Object.getOwnPropertyDescriptor(globalThis, "Path2D");
  const canvases = new Map<object, { strokes: string[]; fields: number[][] }>();
  class BrushPath {
    constructor(readonly svg: string) {}
  }
  Object.defineProperty(globalThis, "Path2D", { configurable: true, value: BrushPath });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement() {
        const strokes: string[] = [];
        const fields: number[][] = [];
        const canvas = {
          getContext: () => ({
            fillRect(...rect: number[]) {
              fields.push(rect);
            },
            scale() {},
            translate() {},
            fill() {},
            stroke(path: BrushPath) {
              strokes.push(path.svg);
            },
          }),
        };
        canvases.set(canvas, { strokes, fields });
        return canvas;
      },
    },
  });

  try {
    const parts: Part[] = [];
    tower({ add: (...part: Part) => parts.push(part), beam() {} } as unknown as Builder);
    const front = parts.filter(
      ([shape, , x, , z]) => shape === "block" && x > 83 && Math.abs(z + 34) < 4.3,
    );
    const plaques = front
      .filter((part) => part[3] > 13 && part[3] < 14 && part[9] instanceof MeshLambertMaterial)
      .sort((a, b) => b[4] - a[4]);
    expect(plaques).toHaveLength(3);
    plaques.forEach((part, i) => {
      const [, , , y, z, width, height] = part;
      expect(y + height).toBeCloseTo(14.92);
      expect(z).toBeCloseTo(-34 + (1 - i) * 2.1);
      expect(2.1 / width).toBeGreaterThan(1.4);
      expect(2.1 / width).toBeLessThan(1.5);
      const material = part[9] as MeshLambertMaterial;
      const image = material.map!.image as HTMLCanvasElement;
      const { fields, strokes } = canvases.get(image)!;
      expect([image.width, image.height]).toEqual([256, 256]);
      expect(strokes).toHaveLength(0);
      preparePaint(material);
      expect(fields).toEqual([
        [0, 0, 256, 256],
        [15, 13, 70, 74],
      ]);
      expect(strokes[0]!.startsWith(["M49 25", "M27 21", "M48 16"][i]!)).toBeTrue();
    });

    const glazing = front.find((p) => p[9] === "glass" && p[3] < 13)!;
    const [, , , sill, , width, height] = glazing;
    expect(width).toBeCloseTo(5.69);
    expect((plaques[1]![3] - sill - height) / height).toBeCloseTo(0.47);
    const jambs = front.filter((p) => p[3] === sill && p[6] === height && p[5] < 0.1);
    expect(jambs).toHaveLength(7);
    jambs.forEach((p, i) => expect(-p[4] - 34).toBeCloseTo(((i - 3) * (width - 0.05)) / 6));
    const transom = front.find((p) => p[5] === width && p[3] > sill && p[3] < sill + height)!;
    expect(transom[3] + transom[6] / 2).toBeCloseTo(sill + height / 2);

    const band = front.filter((p) => p[3] >= 8.67 && p[3] < 9.56 && p[9] === "stone");
    const surface = (u: number, y: number) =>
      Math.max(
        ...band
          .filter((p) => Math.abs(u + p[4] + 34) < p[5] / 2 && p[3] < y && y < p[3] + p[6])
          .map((p) => p[2] + p[7] / 2),
      );
    for (let i = -3; i <= 3; i++) {
      const u = i * 1.17;
      expect(surface(u, 8.75)).toBeCloseTo(84.075);
      expect(surface(u, 9.12)).toBeCloseTo(83.925);
      expect(surface(u, 9.49)).toBeCloseTo(84.075);
      if (i < 3) expect(surface(u + 1.17 / 2, 9.12)).toBeCloseTo(84.075);
    }
  } finally {
    if (savedDocument) Object.defineProperty(globalThis, "document", savedDocument);
    else Reflect.deleteProperty(globalThis, "document");
    if (savedPath) Object.defineProperty(globalThis, "Path2D", savedPath);
    else Reflect.deleteProperty(globalThis, "Path2D");
  }
});
