import { test, expect } from "bun:test";
import { walkLocation } from "../../src/hud";
import { initial } from "../../src/navigation";
import { findPlace } from "../../src/site";
import { residencePaths } from "../../src/covered-plan";

test("free landings and the approaches name the ground underfoot", () => {
  const st = initial();
  for (const [x, z, id] of [
    [108.45, -99, "chuci"],
    [107, -96, "library"],
    [101, -99.45, "academicians"],
    [-20, 103, "south"],
    [-15, 81, "south-path"],
    [-70, 68, "south-path"],
    [-58.6, -126.59, "north-steps"],
    [-61.57, -2, "south-steps"],
    [-57, -2, "forecourt"],
    [-55.09, -2, "forecourt"],
    [-36, -24, "basketball"],
    [-35, -24, "gym"],
    [-17, -88, "basketball"],
    [-14, -88, "west-road"],
    [-5, -65, "west-road"],
  ] as const) {
    expect(walkLocation({ ...st, x, z }).id, String([x, z])).toBe(id);
  }
  expect(walkLocation({ ...st, x: -36, z: -24 }, { place: findPlace("gym")! }).id).toBe("gym");
});

test("each dorm link ends at the outside of its own deck", () => {
  const st = initial();
  for (const [i, { x, z, width }] of residencePaths.entries()) {
    const id = i === 0 ? "link-north" : "link-south";
    expect(walkLocation({ ...st, x, z }).id).toBe(id);
    for (const side of [-1, 1]) {
      expect(walkLocation({ ...st, x: x + side * (width / 2 + 0.1), z }).id).not.toBe(id);
    }
  }
});
