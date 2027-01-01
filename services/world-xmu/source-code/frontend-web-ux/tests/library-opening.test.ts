import { expect, test } from "bun:test";
import { openingAreas } from "../../development-automation/opening-areas";
import { readRegion } from "../src/pages/home/area-frame";
import { areaKey, readArea } from "../src/pages/home/opening-area";
import { libraryPoint } from "../src/pages/home/library-frame";
import { nearGate, spawn } from "../src/pages/home/opening-route";

test("regional restores see south windows and the same east towers before the district arrives", () => {
  const frames: Uint8Array[] = [];
  const index = openingAreas((_, data) => ({
    bytes: data.length,
    files: [String(frames.push(data) - 1)],
  }));
  for (const point of [
    { x: -786.58377, z: -466.00493 }, // glass doors
    { x: -772.570567, z: -460.527344 }, // first tread approach
    { x: -754.688176, z: -453.537345 }, // opposite pavement
    { x: -756.92, z: -474.41 }, // walking from the gate, looking across the stairs
    { x: -751.3, z: -483 }, // first turn towards the towers
    { x: -747.144043, z: -450.588439 }, // widest postcard
    ...[-42, -28, -19, 19, 28, 42].flatMap((u) => [12, 24, 34].map((v) => libraryPoint(u, v))),
  ]) {
    expect(nearGate(point)).toBe(false);
    expect(readArea(index, point)).toBeUndefined();
  }
  for (const subject of [spawn.player, spawn.car]) expect(nearGate(subject)).toBe(true);
  const old = { x: -834, z: -433.3 };
  const opening = readArea(index, old)!;
  expect(opening.key).toBe(areaKey(old));
  // The former doorway and the south lawn straddle the tile boundary.
  for (const key of [opening.key, "-4,-3"]) {
    const { items } = readRegion(key, frames[Number(index[key]!.files[0])]!).region;
    const oldEntrance = items.filter(
      ([, x, , z]) => Math.abs(x + 83400) <= 3100 && z >= -45300 && z <= -43837,
    );
    expect(oldEntrance).toEqual([]);
    const panes = items.filter(
      ([, x, , z, , , , color]) =>
        Math.abs(x + 83400) < 3100 && z === -45347 && color === "#344451",
    );
    expect(panes).toHaveLength(45);
    const stairs = items.filter(
      ([, x, , z, , , , color]) =>
        x > -79000 && x < -77000 && z < -45000 && z > -47000 && color === "#b0a18e",
    );
    expect(stairs).toHaveLength(13);
    for (const [, x, , z, w, , d, , yaw] of stairs) {
      expect(w).toBe(2310);
      expect(d).toBe(57);
      expect(yaw).toBe(1198);
      expect(Math.abs(0.364062 * (x + 78626.1773) - 0.931375 * (z + 46587.9062))).toBeLessThan(1);
    }
    for (const [tx, tz] of [
      [-79647.5, -45211.2],
      [-78443.1, -48292.3],
    ] as const) {
      const tower = items.find(
        ([, x, , z, , , , color]) => color === "#a34c2d" && Math.hypot(x - tx, z - tz) < 1,
      );
      expect(tower?.[4]).toBe(651);
      expect(tower?.[8]).toBe(1198);
    }
  }
});
