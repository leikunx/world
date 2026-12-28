import { expect, test } from "bun:test";
import { MeshLambertMaterial, PerspectiveCamera, Vector3 } from "three";
import { tower } from "../src/gate";
import type { Builder } from "../src/kit";
import { preparePaint } from "../src/materials";
import { allowed, cameraBlocked, surface } from "../src/navigation";
import { clear, path } from "../src/path";
import { laterBend, revisedGround } from "../src/edition";

type Part = Parameters<Builder["add"]>;

test("the later east vault displays four gilt faces above four lamps and preserves passage clearance", () => {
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
    const backing = porch.filter(([, colour]) => colour === 0x49261c).sort(fromLeft);
    const lamps = porch.filter((part) => part[9] === "lantern").sort(fromLeft);
    if (!laterBend) {
      expect(backing).toHaveLength(0);
      expect(plaques).toHaveLength(0);
      expect(lamps).toHaveLength(0);
      return;
    }
    expect(backing).toHaveLength(4);
    expect(plaques).toHaveLength(4);
    expect(lamps).toHaveLength(4);
    expect(lamps.map((p) => p[4])).toEqual(plaques.map((p) => p[4]));
    expect(lamps.every((p) => p[5] === p[7] && p[2] < plaques[0]![2])).toBeTrue();
    expect(plaques.every((p) => p[8] === Math.PI / 2)).toBeTrue();
    expect(porch.some((p) => p[5] > 4 && p[3] > 7.75)).toBeTrue();
    for (const [i, board] of backing.entries()) {
      const [, , , base, z, width, height] = board;
      const face = plaques[i]!;
      expect(face[4]).toBe(z);
      expect(face[5]).toBeLessThan(width);
      expect(face[6]).toBeLessThan(height);
      expect(width / height).toBeCloseTo(1, 1);
      expect(base + height / 2).toBeCloseTo(7.4155, 4);
      if (i === 0) continue;
      const previous = backing[i - 1]!;
      const gapRatio = (previous[4] - z - width) / width;
      if (revisedGround) {
        expect(gapRatio).toBeGreaterThanOrEqual(1.65);
        expect(gapRatio).toBeLessThanOrEqual(1.75);
      } else expect(gapRatio).toBeCloseTo(1.347, 3);
    }

    const expected = revisedGround
      ? ["M30 70", "M25 43", "M25 46", "M29 41"]
      : ["M30 69", "M24 44", "M23 46", "M29 40"];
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

    // M030-02 faces the plaques at 8 degrees of pitch. Measure the
    // board fronts at mid-height so the projected side edges do not
    // count as part of the face. Both photographs place this ratio
    // near 1.7.
    if (revisedGround) {
      const camera = new PerspectiveCamera(57, 1280 / 720, 0.12, 1070);
      const pitch = (8 * Math.PI) / 180;
      camera.position.set(87, surface(87, -34) + 1.69, -34);
      camera.lookAt(camera.position.clone().add(new Vector3(-Math.cos(pitch), Math.sin(pitch), 0)));
      camera.updateMatrixWorld();
      const edges = backing.map(([, , x, base, z, width, height, depth]) => {
        const front = x + depth / 2;
        const mid = base + height / 2;
        return [
          new Vector3(front, mid, z + width / 2).project(camera).x,
          new Vector3(front, mid, z - width / 2).project(camera).x,
        ] as const;
      });
      for (let i = 1; i < edges.length; i++) {
        const [previousLeft, previousRight] = edges[i - 1]!;
        const [left, right] = edges[i]!;
        const meanWidth = (previousRight - previousLeft + right - left) / 2;
        const gapRatio = (left - previousRight) / meanWidth;
        expect(gapRatio).toBeGreaterThanOrEqual(1.68);
        expect(gapRatio).toBeLessThanOrEqual(1.72);
      }
    }

    for (const [, , x, y, z, width, height, depth] of porch) {
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          for (const edge of [y, y + height])
            expect(cameraBlocked(x + (a * depth) / 2, edge, z + (b * width) / 2)).toBeTrue();
    }
    // The museum wall interrupts the centreline, not the passage.
    for (const [from, to] of [
      [87, 60],
      [60, 87],
    ] as const) {
      expect(clear([from, -34], [to, -34])).toBe(!revisedGround);
      const steps = path([from, -34], [to, -34]);
      expect(steps?.at(-1)).toEqual([to, -34]);
    }
    expect(allowed(78, -34, 4.8)).toBeTrue();
    expect(allowed(78, -34, 5.2)).toBeFalse();
  } finally {
    if (savedDocument) Object.defineProperty(globalThis, "document", savedDocument);
    else Reflect.deleteProperty(globalThis, "document");
    if (savedPath) Object.defineProperty(globalThis, "Path2D", savedPath);
    else Reflect.deleteProperty(globalThis, "Path2D");
  }
});
