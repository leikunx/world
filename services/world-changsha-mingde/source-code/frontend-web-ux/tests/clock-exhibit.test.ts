import { expect, test } from "bun:test";
import { revisedGround } from "../src/edition";
import {
  allowed,
  surface,
  cameraBlocked,
  initial,
  footstep,
  readSave,
  landOrFly,
} from "../src/navigation";
import { clear } from "../src/path";

test.skipIf(!revisedGround)(
  "the present gallery has eight real risers and a clear route to the cabinet and back",
  () => {
    const approach = [
      [84, -34],
      [79, -34],
      [75.3, -34],
      [74.75, -32.3],
      [73.1, -32.3],
    ] as const;
    const state = { ...initial(), x: 84, z: -34 };
    const legs = [...approach, ...approach.slice(0, -1).reverse()];
    const changes: number[] = [];
    for (const [x, z] of legs) {
      const u = state.x,
        v = state.z,
        n = Math.ceil(Math.hypot(u - x, v - z) / 0.055);
      for (let i = 1; i <= n; i++) {
        const h = surface(state.x, state.z);
        expect(footstep(state, u + ((x - u) * i) / n, v + ((z - v) * i) / n)).toBeTrue();
        const delta = surface(state.x, state.z) - h;
        if (Math.abs(delta) > 1e-5) changes.push(Math.round(delta * 1000));
        expect(cameraBlocked(state.x, h + 1.69, state.z)).toBeFalse();
      }
    }
    expect(changes).toEqual([...Array(8).fill(145), ...Array(8).fill(-145)]);
    expect([state.x, state.z]).toEqual([84, -34]);
    expect(clear([75.3, -34], [68, -34])).toBeFalse();
    for (const [x, z] of [
      [71.28, -36],
      [71.91, -35.1],
      [73.37, -34.24],
      [73.56, -30.46],
      [73.56, -37.54],
    ] as const) {
      expect(allowed(x, z)).toBeFalse();
      expect(cameraBlocked(x, 1.62, z)).toBeTrue();
    }
    expect(allowed(74.3, -33.8, 0.81)).toBeFalse();
    expect(allowed(74.65, -33.8, 1.38)).toBeTrue();
    expect(landOrFly({ ...initial(), x: 75.3, z: -34 })).toBeFalse();
    expect(allowed(75.3, -34, 38)).toBeTrue();
  },
);

test.skipIf(!revisedGround)("only old valid flights can be moved past the new gallery", () => {
  const save = {
    v: 1,
    layout: 6,
    ...initial(),
    x: 73.25,
    z: -34,
    altitude: 0.73,
    flying: true,
    visited: ["gate"],
  };
  for (const landscape of [7, 8, 9, 10, 11]) {
    for (const [x, z] of [
      [75, -38.35],
      [78, -29.85],
    ] as const)
      expect(readSave(JSON.stringify({ ...save, x, z, landscape }))).toBeUndefined();
    if (landscape >= 9)
      expect(
        readSave(
          JSON.stringify({ ...save, x: 38, z: -53.9, altitude: 0, flying: false, landscape }),
        ),
      ).toBeUndefined();
    expect(readSave(JSON.stringify({ ...save, landscape, altitude: 6.3 }))).toBeUndefined();
  }
  expect(readSave(JSON.stringify({ ...save, landscape: 11 }))).toBeUndefined();
});
