import { expect, test } from "bun:test";
import { arcadeRevision, landscapeRevision, previousGround, revisedGround } from "../src/edition";
import { libraryBeds } from "../src/fixtures";
import { allowed, canStand, initial, readSave } from "../src/navigation";

function saveAt(x: number, z: number, altitude: number) {
  return {
    ...initial(),
    v: 1,
    layout: 6,
    landscape: arcadeRevision,
    x,
    z,
    altitude,
    flying: altitude > 0,
    yaw: 1.21,
    pitch: -0.27,
    dusk: true,
    visited: ["gate", "clock", "lake"],
  };
}

const displaced = [
  { x: 83.9, z: -22.75, altitude: 0 },
  { x: 83.9, z: -45.25, altitude: 0 },
  ...[-1, 1].flatMap((side) => libraryBeds(side).map(({ x, z }) => ({ x, z, altitude: 3 }))),
];

test.skipIf(!previousGround && !revisedGround)(
  "restore walkers and low flights displaced by the clock forecourt pots and trees",
  () => {
    for (const { x, z, altitude } of displaced) {
      const { v, layout, landscape, ...state } = saveAt(x, z, altitude);
      const save = { v, layout, landscape, ...state };
      const legal = altitude ? allowed(x, z, altitude) : canStand(x, z, 0);
      expect(legal).toBe(previousGround);
      if (previousGround) {
        expect(readSave(JSON.stringify(save))).toEqual(state);
        continue;
      }
      for (const revision of [6, 7, 8, 9, 10]) {
        const previous = { ...save, landscape: revision };
        const resumed = readSave(JSON.stringify(previous));
        expect(resumed, JSON.stringify(previous)).toBeDefined();
        expect(resumed).toEqual({ ...state, x: resumed!.x, z: resumed!.z });
        expect(Math.hypot(resumed!.x - x, resumed!.z - z)).toBeWithin(0.01, 1.2);
        expect(
          altitude
            ? allowed(resumed!.x, resumed!.z, altitude)
            : canStand(resumed!.x, resumed!.z, 0),
        ).toBeTrue();
        expect(
          readSave(JSON.stringify({ ...save, ...resumed, landscape: landscapeRevision })),
        ).toEqual(resumed);
      }
    }
  },
);

test.skipIf(!previousGround && !revisedGround)(
  "the original piers and round beds block an older save",
  () => {
    for (const blocked of [
      saveAt(83.4, -22.75, 0),
      saveAt(83.4, -45.25, 0),
      saveAt(80.34, -55.04, 2.6),
    ]) {
      expect(readSave(JSON.stringify(blocked))).toBeUndefined();
    }
  },
);

test.skipIf(!revisedGround)("invalid and current saves do not use the forecourt migration", () => {
  for (const { x, z, altitude } of displaced) {
    const save = saveAt(x, z, altitude);
    for (const metadata of [
      { landscape: landscapeRevision },
      { landscape: 8.5 },
      { landscape: "8" },
      { landscape: 1 },
      { landscape: undefined },
      { layout: 7 },
      { visited: ["unknown"] },
      { flying: !save.flying },
    ]) {
      expect(readSave(JSON.stringify({ ...save, ...metadata }))).toBeUndefined();
    }
  }
});
