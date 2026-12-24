import { test, expect } from "bun:test";
import { readTarget, resolveTarget } from "../src/landing";
import { allowed, initial, landOrFly } from "../src/navigation";
import { onSite, setStreets } from "../src/district/extent";

test("discard malformed or out-of-district coordinates before loading anything", () => {
  for (const query of [
    "",
    "fly=1,,0",
    "land=0,0",
    "land=0,0,0,1",
    "fly=0,NaN,0",
    "land=1,1,9",
    "land=1010,0,0",
    "fly=1,1,1&land=1,1,1",
  ])
    expect(readTarget(new URLSearchParams(query))).toBeUndefined();
});
test("an open point stays exact, buildings choose nearby open ground and a flight clears the roof", async () => {
  const target = { x: 119, z: -34, yaw: -1.5, fly: false };
  expect(await resolveTarget(target)).toMatchObject({ x: 119, z: -34, yaw: -1.5, flying: false });
  try {
    for (const [x, z] of [
      [75, -34],
      [30, -51],
      [110, -84],
      [28, 110],
      [-25.25, -55.2],
      [217, -26],
      [990, 1020],
      [-960, -1060],
    ] as const) {
      for (const fly of [true, false]) {
        const pose = await resolveTarget({ ...target, x, z, fly });
        expect(pose).toBeDefined();
        const { x: a, z: b, altitude } = pose!;
        expect(allowed(a, b, altitude)).toBe(true);
        expect(onSite(x, z)).toBe(onSite(a, b));
        if (fly) expect(altitude).toBeGreaterThan(15);
        else expect(landOrFly({ ...initial(), ...pose })).toBe(true);
      }
    }
  } finally {
    setStreets(undefined);
  }
});
