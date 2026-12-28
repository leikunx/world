import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { revisedGround } from "../src/edition";
import {
  deckTop,
  flights,
  gateV,
  midpoint,
  southLandingEnd,
  southShortFlight,
  southShortStart,
  stairInner,
  stairs,
} from "../src/field-plan";
import { offset, track } from "../src/fixtures";
import { Builder, type Library } from "../src/kit";
import { terraces } from "../src/terraces";

test("stone panels follow both south flights and their shared landing at both detail levels", () => {
  const materials = Object.fromEntries(
    ["stone", "plain", "path", "glass"].map((name, id) => [name, { id, name }]),
  );
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
  // The noticeboard creates a canvas. Its pixels are drawn lazily and are outside this check.
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({}) },
  });
  try {
    for (const low of [true, false]) {
      const builder = new Builder({ materials } as unknown as Library, low);
      terraces(builder);
      const stone = [...builder.items.values()]
        .filter(({ mat, shape }) => mat.name === "stone" && shape === "block")
        .flatMap(({ matrices }) => matrices.map((matrix) => matrix.clone().invert()));
      function contains(u: number, y: number, v: number) {
        const [x, z] = offset(track, u, v);
        return stone.some((matrix) => {
          const p = new Vector3(x, y, z).applyMatrix4(matrix);
          return Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) < 0.5;
        });
      }
      const samples = [{ v: gateV, y: deckTop }];
      for (const flight of flights.filter(({ dz }) => dz !== 0)) {
        const treads = stairs(flight);
        samples.push(treads[3]!, treads[9]!, treads[16]!);
      }
      for (const { v, y } of samples) {
        expect(contains(stairInner, y + 0.54, v)).toBeTrue();
        expect(contains(midpoint, y + 0.54, v)).toBeFalse();
      }
      if (revisedGround) {
        for (const i of [3, 9, 16]) {
          const { u, v, y } = stairs(southShortFlight)[i]!;
          expect(contains(u, y + 0.54, southShortStart)).toBeTrue();
          expect(contains(u, y + 0.54, southLandingEnd)).toBeTrue();
          expect(contains(u, y + 0.54, v)).toBeFalse();
        }
        expect(contains(midpoint, deckTop + 0.54, southLandingEnd)).toBeTrue();
      }
    }
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "document", descriptor);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
