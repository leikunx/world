import { expect, test } from "bun:test";
import {
  flights,
  pavilion,
  practice,
  rangeBlocks,
  stair,
  summitHeight,
  trailLights,
} from "../src/hills";
import { decode, Land } from "../src/land";
import { Navigation } from "../src/navigation";
import { plantings } from "../src/plantings";
import { crossing } from "../src/routes";
import { local } from "../src/survey";

const land = new Land(
  decode(await Bun.file(new URL("../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const nav = new Navigation(land, plantings(land));

test("033 each radial tee has support, a free path to the aisle and solid dividers", () => {
  expect(rangeBlocks.mat0).toHaveLength(24);
  for (const row of rangeBlocks.mat0) {
    const q = local(practice, row[0]!, row[2]!);
    const surface = row[1]! + row[4]! * 0.5;
    expect(nav.support(q.x, q.z, surface)).toBeCloseTo(surface, 3);
    const rear = local({ ...q, yaw: practice.yaw + row[6]! }, 0, -6.8);
    expect(crossing(nav, { ...q, y: surface }, rear)).toBeCloseTo(0.16);
    expect(crossing(nav, { ...rear, y: 0.16 }, q)).toBeCloseTo(surface);
    expect(nav.canFly(q.x, q.z, 4.6)).toBe(false);
    expect(nav.canFly(q.x, q.z, 6.2)).toBe(true);
  }
  for (const part of rangeBlocks.screen0) {
    const q = local(practice, part[0]!, part[2]!);
    expect(nav.support(q.x, q.z, 0.174)).toBeNull();
  }
});

test("065 / 066 walking surface is above the terrain, aligned with every riser, protected by side walls", () => {
  let y = 0;
  for (const f of flights) {
    for (let j = 0; j < f.steps; j++) {
      const z = f.start - (j + 0.5) * stair.tread;
      y += stair.rise;
      for (const side of [-1, 0, 1]) {
        const p = local(pavilion, side * (stair.width * 0.5 - 0.74), z);
        expect(land.ground(p.x, p.z)).toBeLessThan(y);
        expect(nav.support(p.x, p.z, y - stair.rise)).toBeCloseTo(y, 4);
        if (side) {
          const wall = local(pavilion, side * (stair.width * 0.5 + 0.195), z);
          expect(nav.support(wall.x, wall.z, y, true)).toBeNull();
        }
      }
    }
  }
  expect(y).toBeCloseTo(summitHeight, 4);
  const from = local(pavilion, 0, 109);
  expect(crossing(nav, { ...from, y: 0 }, pavilion)).toBeCloseTo(summitHeight);
  expect(crossing(nav, { ...pavilion, y: summitHeight }, from)).toBeCloseTo(0);
  expect(crossing(nav, { ...from, y: 0 }, pavilion, true)).toBeNull();
  for (const side of [-1, 1]) {
    for (const lamp of trailLights(side))
      expect(nav.support(lamp.x, lamp.z, lamp.y, true)).toBeNull();
  }
  expect(nav.canFly(pavilion.x, pavilion.z, summitHeight + 2.7)).toBe(false);
});

test("111 side paths clear the terrace edge in both directions", () => {
  for (const end of [
    { x: -413, z: -76 },
    { x: -432, z: -82 },
  ]) {
    const top = { ...pavilion, y: summitHeight },
      bottom = { ...end, y: land.elevation(end.x, end.z) };
    expect(crossing(nav, top, bottom)).toBeCloseTo(bottom.y, 4);
    expect(crossing(nav, bottom, top)).toBeCloseTo(top.y, 4);
  }
});
