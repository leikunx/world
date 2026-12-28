import { expect, test } from "bun:test";
import { Box3, Ray, Vector3 } from "three";
import { classroom } from "../src/architecture";
import { revisedGround } from "../src/edition";
import type { Builder } from "../src/kit";
import { libraryBrickBand, librarySouth } from "../src/library-entrance-plan";
import { wings } from "../src/site";

type Part = Parameters<Builder["add"]>;
const wing = wings.findIndex(([name]) => name === "图书馆");
const { x, face } = librarySouth;
const { west, east, top } = libraryBrickBand;

function bounds([, , x, y, z, width, height, depth]: Part) {
  return new Box3(
    new Vector3(x - width / 2, y, z - depth / 2),
    new Vector3(x + width / 2, y + height, z + depth / 2),
  );
}

for (const low of [true, false]) {
  test(`the library upper glazing has five groups in one sightline (low=${low})`, () => {
    const parts: Part[] = [];
    const document = Object.getOwnPropertyDescriptor(globalThis, "document");
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { createElement: () => ({}) },
    });
    try {
      classroom(
        {
          low,
          add: (...part: Part) => parts.push(part),
          box: (...part: Parameters<Builder["box"]>) => parts.push(["block", ...part]),
          beam() {},
        } as unknown as Builder,
        wings[wing]!,
        wing,
      );
    } finally {
      if (document) Object.defineProperty(globalThis, "document", document);
      else Reflect.deleteProperty(globalThis, "document");
    }

    const strips = parts.filter(
      (part) =>
        part[9] === "glass" &&
        part[5] > (east - west) * 0.9 &&
        part[3] >= top &&
        part[4] > face - 0.2 &&
        part[4] < face,
    );
    if (!revisedGround) {
      expect(strips).toHaveLength(0);
      return;
    }
    expect(strips).toHaveLength(1);
    const strip = strips[0]!;
    const pane = bounds(strip);
    expect(strip[2]).toBeCloseTo(x);
    expect(pane.min.y).toBeCloseTo(top);
    expect(pane.max.z).toBeLessThan(face + libraryBrickBand.front);
    const mullions = parts
      .filter(
        (part) =>
          part[0] === "block" &&
          part[3] === strip[3] &&
          part[6] === strip[6] &&
          part[5] < 0.12 &&
          part[2] > west &&
          part[2] < east &&
          bounds(part).max.z > pane.max.z,
      )
      .sort((a, b) => a[2] - b[2]);
    expect(mullions).toHaveLength(6);
    expect(bounds(mullions[0]!).min.x).toBeCloseTo(pane.min.x);
    expect(bounds(mullions[5]!).max.x).toBeCloseTo(pane.max.x);

    const candidates = parts
      .filter((part) => part[0] === "block" && !part[8])
      .map((part) => ({ part, box: bounds(part) }));
    function expectGlass(eye: Vector3, target: Vector3) {
      const ray = new Ray(eye, target.clone().sub(eye).normalize());
      let first: Part | undefined;
      let nearest = Infinity;
      for (const { part, box } of candidates) {
        const point = ray.intersectBox(box, new Vector3());
        if (!point) continue;
        const distance = point.distanceToSquared(eye);
        if (distance < nearest) {
          first = part;
          nearest = distance;
        }
      }
      expect(first).toBe(strip);
    }
    for (let i = 0; i < mullions.length - 1; i++) {
      const group = (mullions[i]![2] + mullions[i + 1]![2]) / 2;
      // Check the old floor band elevation, then sight the pane from U004 and V004.
      expectGlass(new Vector3(group, 11.22, face + 2), new Vector3(group, 11.22, pane.max.z));
      const target = new Vector3(group, pane.min.y + strip[6] * 0.2, pane.max.z);
      expectGlass(new Vector3(x, 1.84, -61), target);
      expectGlass(new Vector3(130, 1.84, -62), target);
    }
  });
}
