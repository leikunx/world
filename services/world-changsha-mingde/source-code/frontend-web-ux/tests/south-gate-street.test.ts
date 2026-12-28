import { expect, test } from "bun:test";
import { BoxGeometry, Color, InstancedMesh, Matrix4, Vector3 } from "three";
import { setStreets, streetMap } from "../src/district/extent";
import { spans } from "../src/district/plan";
import { streets } from "../src/district/streets";
import { revisedGround } from "../src/edition";
import { offset, southGate } from "../src/fixtures";
import { clear } from "../src/path";

const approach = spans.find(({ a, road }) => a[0] === -30.5 && road.id === 903127065)!;
const { a, angle } = approach;
const world = (along: number, across: number) => offset([a[0], a[1], angle], along, across);

async function buildStreets(low: boolean) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  const context = new Proxy(
    { createLinearGradient: () => ({ addColorStop() {} }) },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  );
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({ getContext: () => context }) },
  });
  try {
    return await streets(new BoxGeometry(), false, low, true);
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

test("the south gate zebra spans Baoziling Road and lands in the tree verge opening", async () => {
  for (const low of [true, false]) {
    const { root, streetMap: district } = await buildStreets(low);
    const matrix = new Matrix4();
    const color = new Color();
    const position = new Vector3();
    const dimensions = new Vector3();
    const pieces = root.children
      .filter(
        (mesh): mesh is InstancedMesh => mesh instanceof InstancedMesh && !!mesh.instanceColor,
      )
      .flatMap((mesh) =>
        Array.from({ length: mesh.count }, (_, i) => {
          mesh.getColorAt(i, color);
          mesh.getMatrixAt(i, matrix);
          position.setFromMatrixPosition(matrix);
          dimensions.setFromMatrixScale(matrix);
          const x = position.x - a[0];
          const z = position.z - a[1];
          return {
            color: color.getHex(),
            along: Math.cos(angle) * x - Math.sin(angle) * z,
            across: Math.sin(angle) * x + Math.cos(angle) * z,
            width: dimensions.x,
            depth: dimensions.z,
            top: position.y + dimensions.y / 2,
          };
        }),
      )
      .filter(({ along, across }) => Math.abs(along) < 25 && Math.abs(across) < 18);
    const stripes = pieces.filter(({ color, top }) => color === 0xe4e2d6 && top < 0.1);
    expect(stripes).toHaveLength(revisedGround ? 13 : 0);
    if (!revisedGround) continue;
    for (const stripe of stripes) {
      expect(stripe.along).toBeCloseTo(3.65, 5);
      expect(stripe.width).toBeCloseTo(3.55, 5);
      expect(stripe.top).toBeGreaterThan(0.06);
      expect(Math.abs(stripe.across) + stripe.depth / 2).toBeLessThan(5.5);
    }
    const distantStripe = Math.min(...stripes.map(({ across, depth }) => across - depth / 2));
    expect(distantStripe).toBeCloseTo(-5.5, 1);
    const floor = (along: number, across: number, top: number, color: number) =>
      pieces.some(
        (p) =>
          p.color === color &&
          Math.abs(p.top - top) < 0.001 &&
          Math.abs(p.along - along) < p.width / 2 &&
          Math.abs(p.across - across) < p.depth / 2,
      );
    for (let across = -11.4; across <= -5.55; across += 0.1)
      expect(floor(3.65, across, 0.048, 0xd4cfc2)).toBeTrue();
    for (const along of [-9.56, 8]) {
      expect(floor(along, -8.55, 0.044, 0xa7b68a)).toBeTrue();
      expect(floor(along, -10.55, 0.048, 0xd4cfc2)).toBeTrue();
    }
    expect(floor(3.65, -8.55, 0.044, 0xa7b68a)).toBeFalse();
    for (const side of [-1, 1]) {
      expect(floor(7, side * 5.07, 0.085, 0xe4dfce)).toBeTrue();
      expect(floor(3.65, side * 5.07, 0.085, 0xe4dfce)).toBeFalse();
    }
    expect(floor(3.65, 0, 0.083, 0xf9f3da)).toBeFalse();
    expect(floor(13, 0, 0.083, 0xf9f3da)).toBeTrue();
    expect(pieces.some(({ color }) => color === 0xe0d4bd)).toBeFalse();

    const before = streetMap();
    setStreets(district);
    try {
      const route = [
        offset(southGate, 0, -3),
        offset(southGate, 0, 2.4),
        world(3.65, 4.38),
        world(3.65, -10.55),
      ];
      for (let i = 1; i < route.length; i++) {
        expect(clear(route[i - 1]!, route[i]!)).toBeTrue();
        expect(clear(route[i]!, route[i - 1]!)).toBeTrue();
      }
    } finally {
      setStreets(before);
    }
  }
});
