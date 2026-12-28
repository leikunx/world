import { expect, test } from "bun:test";
import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace } from "three";
import { originalPlan } from "../src/edition";
import { surfaces } from "../src/materials";

test("only the new foliage texture fixes its Canvas2D raster path", () => {
  const noop = () => {};
  const gradient = { addColorStop: noop };
  const pen = new Proxy(
    { createLinearGradient: () => gradient, createRadialGradient: () => gradient },
    { get: (target, key) => Reflect.get(target, key) ?? noop },
  );
  const requested = new Map<object, CanvasRenderingContext2DSettings>();
  const saved = {
    document: Object.getOwnPropertyDescriptor(globalThis, "document"),
    Path2D: Object.getOwnPropertyDescriptor(globalThis, "Path2D"),
  };
  class BrushPath {
    moveTo = noop;
    bezierCurveTo = noop;
    quadraticCurveTo = noop;
  }
  Object.defineProperty(globalThis, "Path2D", { configurable: true, value: BrushPath });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement: () => ({
        getContext(_kind: "2d", options?: CanvasRenderingContext2DSettings) {
          if (options) requested.set(this, options);
          return pen;
        },
      }),
    },
  });
  try {
    const { leaves } = surfaces();
    const map = leaves.map as CanvasTexture;
    expect(map).toBeInstanceOf(CanvasTexture);
    expect([map.image.width, map.image.height]).toEqual(originalPlan ? [256, 256] : [512, 512]);
    expect([...requested]).toEqual(originalPlan ? [] : [[map.image, { willReadFrequently: true }]]);
    expect(map.colorSpace).toBe(SRGBColorSpace);
    expect(map.minFilter).toBe(LinearMipmapLinearFilter);
    expect(map.generateMipmaps).toBeTrue();
    expect(map.anisotropy).toBe(4);
    expect(leaves.alphaTest).toBe(0.35);
  } finally {
    for (const [name, descriptor] of Object.entries(saved)) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
});
