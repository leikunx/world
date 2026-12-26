import { expect, test } from "bun:test";
import { MeshLambertMaterial } from "three";
import { tower } from "../src/gate";
import type { Builder } from "../src/kit";
import { preparePaint } from "../src/materials";
import { allowed, cameraBlocked } from "../src/navigation";
import { clear } from "../src/path";

type Part = Parameters<Builder["add"]>;

test("the east vault displays four gilt faces above four square lamps without reducing passage clearance", () => {
  const savedDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const savedPath = Object.getOwnPropertyDescriptor(globalThis, "Path2D");
  const ink = new Map<object, string[]>();
  class BrushPath {
    constructor(readonly svg: string) {}
  }
  Object.defineProperty(globalThis, "Path2D", { configurable: true, value: BrushPath });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement() {
        const strokes: string[] = [];
        const canvas = {
          getContext: () => ({
            createLinearGradient: () => ({ addColorStop() {} }),
            fillRect() {},
            scale() {},
            translate() {},
            save() {},
            restore() {},
            fill(path: BrushPath) {
              strokes.push(path.svg);
            },
            stroke() {},
          }),
        };
        ink.set(canvas, strokes);
        return canvas;
      },
    },
  });
  try {
    const parts: Part[] = [];
    tower({ add: (...part: Part) => parts.push(part), beam() {} } as unknown as Builder);
    const porch = parts.filter(
      ([shape, , x, y, z]) =>
        shape === "block" && 76 < x && x < 79 && 6.9 < y && Math.abs(z + 34) < 3,
    );
    const fromLeft = (a: Part, b: Part) => b[4] - a[4];
    const plaques = porch
      .filter(([, , , , , , , , , material]) => material instanceof MeshLambertMaterial)
      .sort(fromLeft);
    const lamps = porch.filter((part) => part[9] === "lantern").sort(fromLeft);
    expect(plaques).toHaveLength(4);
    expect(lamps).toHaveLength(4);
    expect(lamps.map((p) => p[4])).toEqual(plaques.map((p) => p[4]));
    expect(lamps.every((p) => p[5] === p[7] && p[2] < plaques[0]![2])).toBeTrue();
    expect(plaques.every((p) => p[8] === Math.PI / 2)).toBeTrue();
    expect(porch.some((p) => p[5] > 4 && p[3] > 7.75)).toBeTrue();

    const expected = ["M30 69", "M24 44", "M23 46", "M29 40"];
    plaques.forEach((part, i) => {
      const material = part[9] as MeshLambertMaterial;
      const strokes = ink.get(material.map!.image as HTMLCanvasElement)!;
      expect(strokes).toHaveLength(0);
      expect(material.emissiveMap).toBe(material.map);
      preparePaint(material);
      expect(strokes[0]!.startsWith(expected[i]!)).toBeTrue();
      const painted = strokes.length;
      preparePaint(material);
      expect(strokes).toHaveLength(painted);
    });

    for (const [, , x, y, z, width, height, depth] of porch) {
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          for (const edge of [y, y + height])
            expect(cameraBlocked(x + (a * depth) / 2, edge, z + (b * width) / 2)).toBeTrue();
    }
    expect(clear([87, -34], [60, -34])).toBeTrue();
    expect(clear([60, -34], [87, -34])).toBeTrue();
    expect(allowed(78, -34, 4.8)).toBeTrue();
    expect(allowed(78, -34, 5.2)).toBeFalse();
  } finally {
    if (savedDocument) Object.defineProperty(globalThis, "document", savedDocument);
    else Reflect.deleteProperty(globalThis, "document");
    if (savedPath) Object.defineProperty(globalThis, "Path2D", savedPath);
    else Reflect.deleteProperty(globalThis, "Path2D");
  }
});
