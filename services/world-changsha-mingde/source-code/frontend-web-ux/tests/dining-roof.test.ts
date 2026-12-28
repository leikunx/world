import { expect, test } from "bun:test";
import { revisedGround } from "../src/edition";
import type { Builder } from "../src/kit";
import { diningRoof, diningRoofOutline } from "../src/dining-roof";

type Box = Parameters<Builder["box"]>;

function roofBoxes(eaves: number) {
  const boxes: Box[] = [];
  const builder: Pick<Builder, "box"> = {
    box(...box) {
      boxes.push(box);
    },
  };
  diningRoof(builder as Builder, eaves);
  return boxes;
}

function covers([, x, , z, width, , depth]: Box, u: number, v: number) {
  return Math.abs(x - u) <= width / 2 + 1e-8 && Math.abs(z - v) <= depth / 2 + 1e-8;
}

test("the high south roof returns toward the car park before stepping north", () => {
  const eaves = 13.47;
  const boxes = roofBoxes(eaves);
  const roof = boxes.filter(([, , y, , , , , , finish]) => y > eaves + 2 && finish === "roof");

  for (const x of [24, 29.42, 29.62, 47])
    expect(roof.filter((box) => covers(box, x, 126))).toHaveLength(1);
  expect(roof.some((box) => covers(box, 24, 130))).toBeFalse();
  expect(roof.some((box) => covers(box, 47, 130))).toBeTrue();
  expect(roof.some((box) => covers(box, 40, 112))).toBeFalse();
  expect(roof.some((box) => covers(box, 24, 95))).toBeTrue();

  const coping = boxes.filter(([, , y, , , height]) => y > eaves + 2 && height === 0.34);
  expect(coping.some((box) => covers(box, 29.54, 126))).toBeFalse();
  expect(coping.some((box) => covers(box, 29.54, 130))).toBeTrue();
  expect(coping.some((box) => covers(box, 22.68, 126))).toBeTrue();
  expect(coping.some((box) => covers(box, 24, 128))).toBeTrue();

  const { west, east, north, south } = diningRoofOutline;
  for (const [, x, y, z, width, height, depth] of [...roof, ...coping]) {
    expect(x - width / 2).toBeGreaterThanOrEqual(west - 1e-8);
    expect(x + width / 2).toBeLessThanOrEqual(east + 1e-8);
    expect(z - depth / 2).toBeGreaterThanOrEqual(north - 1e-8);
    // The east part meets the short pitched building at the mapped
    // junction. Keep the car-park turn and its original bound to the west.
    if (revisedGround && z + depth / 2 > south + 1e-8) {
      expect(x - width / 2).toBeGreaterThanOrEqual(32.97 - 1e-8);
      expect(z + depth / 2).toBeLessThanOrEqual(140.05 + 1e-8);
    } else expect(z + depth / 2).toBeLessThanOrEqual(south + 1e-8);
    expect(y + height).toBeLessThan(16.54);
  }
});
