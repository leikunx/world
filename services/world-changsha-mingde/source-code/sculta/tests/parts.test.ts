import { expect, test } from "bun:test";
import { Color, Matrix4, type Material } from "three";
import { label } from "../../frontend-web-ux/src/materials";
import { solidParts } from "../parts";

test("a CAD export reads the painted label even when it precedes the first WebGL frame", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  let draws = 0;
  const context = {
    getImageData: () => ({ data: draws ? [119, 54, 33, 255] : [0, 0, 0, 0] }),
  };
  let mat: Material;
  try {
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { createElement: () => ({ getContext: () => context }) },
    });
    mat = label(24, 18, (pen, w, h) => {
      expect(pen).toBe(context as unknown as CanvasRenderingContext2D);
      expect([w, h]).toEqual([24, 18]);
      draws++;
    });
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  const item = {
    shape: "panel" as const,
    mat,
    matrices: [new Matrix4()],
    colors: [new Color(0xffffff)],
  };
  const plate = { items: new Map([["label", item]]) };
  expect(draws).toBe(0);
  for (let i = 0; i < 2; i++) expect(solidParts(plate, new Matrix4())[0]!.color).toBe("773621");
  expect(draws).toBe(1);
});
