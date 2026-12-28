import { expect, test } from "bun:test";
import { arcadeRevision, landscapeRevision, previousGround, revisedGround } from "../src/edition";
import { allowed, initial, readSave } from "../src/navigation";
import { inCourtBounds, northCourtPaving } from "../src/north-court-plan";

for (const [x, z] of [
  [17.4, -50.45],
  [41.35, -57.4],
  [55.8, -61.65],
] as const) {
  for (const altitude of [0, 0.25, 0.5]) {
    test(`restore a previous ground save at (${x}, ${z}) with altitude ${altitude}`, () => {
      const old = { ...initial(), x, z, altitude, flying: altitude > 0, visited: ["garden"] };
      const save = JSON.stringify({ ...old, v: 1, layout: 6, landscape: arcadeRevision });
      const restored = readSave(save);
      if (previousGround) expect(restored).toEqual(old);
      expect(restored).toMatchObject({
        altitude,
        flying: old.flying,
        yaw: old.yaw,
        pitch: old.pitch,
        visited: old.visited,
      });
      expect(allowed(restored!.x, restored!.z, altitude)).toBeTrue();
    });
  }
}

if (revisedGround) {
  function preArcadeSave(x: number, z: number, altitude: number) {
    return {
      ...initial(),
      v: 1,
      layout: 6,
      landscape: arcadeRevision - 1,
      x,
      z,
      altitude,
      flying: altitude > 0,
      yaw: 1.2,
      pitch: -0.2,
      dusk: true,
      visited: ["garden", "gate"],
    };
  }

  test("a direct upgrade from before the north arcade apron restores a legal pose within the court", () => {
    for (const [x, z] of [
      [38, -53.9],
      [22.5, -57.3],
    ] as const) {
      for (const altitude of [0, 0.25]) {
        const save = preArcadeSave(x, z, altitude);
        expect(allowed(x, z, altitude)).toBeFalse();
        expect(
          readSave(JSON.stringify({ ...save, layout: undefined, landscape: undefined })),
        ).toBeUndefined();
        const state = readSave(JSON.stringify(save))!;
        expect(state).toBeDefined();
        expect(state).toMatchObject({
          altitude,
          flying: save.flying,
          rise: save.rise,
          yaw: save.yaw,
          pitch: save.pitch,
          dusk: save.dusk,
          visited: save.visited,
        });
        expect(allowed(state.x, state.z, altitude)).toBeTrue();
        expect(
          northCourtPaving.some((slab) => inCourtBounds(state.x, state.z, slab, 0.01)),
        ).toBeTrue();
        expect(Math.hypot(state.x - x, state.z - z)).toBeLessThan(7);
        expect(
          readSave(JSON.stringify({ ...save, ...state, landscape: landscapeRevision })),
        ).toEqual(state);
      }
    }
  });

  test("the pre-arcade bench, lamp and higher ground still invalidate an old pose", () => {
    for (const [x, z, altitude] of [
      [25, -56.11, 0],
      [26.94, -56.36, 0.25],
      [22.5, -57.3, 0.06],
    ] as const) {
      const save = preArcadeSave(x, z, altitude);
      expect(readSave(JSON.stringify(save))).toBeUndefined();
      expect(readSave(JSON.stringify({ ...save, landscape: arcadeRevision }))).toBeDefined();
    }
  });
}
