import { expect, test } from "bun:test";
import { laterBend } from "../src/edition";
import { footstep, initial } from "../src/navigation";
import { drawPlan } from "../src/plan";
import { beds } from "../src/plantings";
import { inside, type Point } from "../src/site";

function drawnBeds() {
  const outlines: Point[][] = [];
  let path: Point[] = [];
  const noop = () => {};
  const canvas = {
    fillStyle: "",
    save: noop,
    scale: noop,
    translate: noop,
    restore: noop,
    closePath: noop,
    stroke: noop,
    arc: noop,
    beginPath() {
      path = [];
    },
    lineTo(x: number, z: number) {
      path.push([x, z]);
    },
    fill() {
      if (this.fillStyle === "#90ab73") outlines.push(path);
    },
    fillRect(x: number, z: number, width: number, depth: number) {
      if (this.fillStyle === "#90ab73") {
        outlines.push([
          [x, z],
          [x + width, z],
          [x + width, z + depth],
          [x, z + depth],
        ]);
      }
    },
  };
  drawPlan(canvas as unknown as CanvasRenderingContext2D, 1);
  return outlines;
}

test("the shared map shows every walkable forecourt cutout in the current edition", () => {
  const outlines = drawnBeds();
  expect(outlines).toHaveLength(4);
  for (const [index, { x, z, direction }] of beds.entries()) {
    const outline = outlines[index]!;
    const nearX = x + (x < 115.5 ? 7.69 : -7.69);
    const nearZ = z - direction * 4.35;
    const message = "cutout at " + [nearX, nearZ].join(", ");
    expect(inside(nearX, z, outline), "the adjoining bed stays green").toBeTrue();
    if (!laterBend) {
      expect(outline).toEqual([
        [x - 9, z - 5],
        [x + 9, z - 5],
        [x + 9, z + 5],
        [x - 9, z + 5],
      ]);
      expect(inside(nearX, nearZ, outline), message).toBeTrue();
      continue;
    }
    const walker = { ...initial(), x: nearX, z: z - direction * 5.7 };
    for (let step = 1; step <= 27; step++) {
      const nextZ = z - direction * (5.7 - step * 0.05);
      expect(footstep(walker, nearX, nextZ), message).toBeTrue();
    }
    expect(walker.z).toBeCloseTo(nearZ, 8);
    expect(inside(nearX, nearZ, outline), message).toBeFalse();
  }
});
