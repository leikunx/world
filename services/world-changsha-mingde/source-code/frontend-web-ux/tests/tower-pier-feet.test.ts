import { expect, test } from "bun:test";
import { Box3, MeshLambertMaterial, Vector3 } from "three";
import { laterBend } from "../src/edition";
import { tower } from "../src/gate";
import { Builder, type Library } from "../src/kit";
import { allowed, surface } from "../src/navigation";

const materials = Object.fromEntries(
  ["plain", "brick", "clear", "glass", "gallery", "stone", "lantern", "roof"].map((name) => [
    name,
    new MeshLambertMaterial({ name }),
  ]),
);

test("the front stone courses fit under the two piers and stay out of the vault opening", () => {
  const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({}) },
  });
  try {
    for (const low of [true, false]) {
      const builder = new Builder({ materials } as unknown as Library, low);
      tower(builder);
      const stone = builder.items.get("block:" + materials.stone!.id)!;
      const boxes = stone.matrices.map((matrix) => unit.clone().applyMatrix4(matrix));
      for (const sign of [-1, 1]) {
        const z = -34 + sign * 5.24;
        const pier = boxes.find(
          (box) =>
            box.max.x > 84 &&
            box.max.y > 21 &&
            Math.abs(box.getCenter(new Vector3()).z - z) < 0.001,
        )!;
        expect(pier.min.y).toBeCloseTo(laterBend ? 0.15 : 0.02);
        expect(pier.max.y).toBeCloseTo(21.47);
        const feet = boxes.filter(
          (box) =>
            box.max.x > 84 &&
            box.max.y < 0.2 &&
            Math.abs(box.getCenter(new Vector3()).z - z) < 0.001,
        );
        expect(feet).toHaveLength(laterBend ? 1 : 0);
        if (laterBend) {
          const foot = feet[0]!;
          expect(foot.min.y).toBeCloseTo(0.02);
          expect(foot.max.y).toBeCloseTo(pier.min.y);
          expect(foot.max.y).toBeGreaterThan(surface(foot.max.x, z));
          expect(foot.min.x).toBeCloseTo(pier.min.x);
          expect(foot.max.x - pier.max.x).toBeCloseTo(0.05);
          expect(foot.min.z).toBeCloseTo(pier.min.z);
          expect(foot.max.z).toBeCloseTo(pier.max.z);
        }
      }
    }
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "document", descriptor);
    else Reflect.deleteProperty(globalThis, "document");
  }
  for (const z of [-37, -34, -31])
    for (let x = 82.5; x <= 86; x += 0.125) expect(allowed(x, z)).toBeTrue();
});
