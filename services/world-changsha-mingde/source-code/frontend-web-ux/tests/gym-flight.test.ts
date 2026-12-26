import { expect, test } from "bun:test";
import { laterBend } from "../src/edition";
import { southGym } from "../src/gym-south-plan";
import { airBase, allowed, cameraBlocked } from "../src/navigation";

const centerX = -49.2;

test.skipIf(!laterBend)("flight clears the lowered arena roof and follows the slope", () => {
  for (let z = 17; z <= 54; z += 0.25) {
    expect(allowed(centerX, z, 17), `above the arena at z=${z}`).toBeTrue();
    expect(cameraBlocked(centerX, 17 + airBase + 1.8, z)).toBeFalse();
  }
  for (const z of [21.25, 50.75]) {
    expect(allowed(centerX, z, 15.8)).toBeTrue();
    expect(allowed(centerX, z, 15.1)).toBeFalse();
  }
  expect(allowed(centerX, 36, 16.6)).toBeFalse();
  expect(cameraBlocked(centerX, 17, 36)).toBeFalse();
  expect(allowed(centerX, 36, 11)).toBeTrue();
  expect(allowed(southGym.x, 59, 13.15)).toBeTrue();
  expect(allowed(southGym.x, 59, 12.8)).toBeFalse();
});

test.skipIf(!laterBend)(
  "the south canopy blocks its slab, sign and braces but leaves the gap above it open",
  () => {
    const { x, canopy, clear, door } = southGym;
    const aisleX = x + 1.15;
    for (let z = canopy + 0.9; z >= door + 1; z -= 0.1)
      expect(allowed(aisleX, z, 8.2), `above the entrance at z=${z}`).toBeTrue();
    expect(allowed(aisleX, canopy - 1.25, 6.9)).toBeFalse();
    expect(allowed(x, canopy - 0.15, 8.2)).toBeFalse();
    expect(allowed(x + clear / 8, canopy - 1.7, 8.15)).toBeFalse();
    expect(allowed(x, door + 0.08)).toBeFalse();
  },
);
