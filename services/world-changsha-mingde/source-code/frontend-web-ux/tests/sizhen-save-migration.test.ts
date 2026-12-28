import { expect, test } from "bun:test";
import {
  arcadeRevision,
  flagWallRevision,
  interiorCollisionRevision,
  libraryEntryRevision,
  northCourtRevision,
  previousGround,
  revisedGround,
} from "../src/edition";
import { flightPath } from "../src/flight-transition";
import {
  airBase,
  allowed,
  canStand,
  initial,
  landOrFly,
  readSave,
  saveKey,
} from "../src/navigation";
import { progress } from "../src/progress";
import { hallX, northLobby, northRamp } from "../src/shuren-plan";

const westRail = { x: 102.8, z: northRamp.back };
const oldGlazing = { x: hallX, z: northLobby.glazing };
const solidNorthWall = { x: 120.13, z: northLobby.face };
const westLobbyWall = { x: 103.12, z: northRamp.back };
const reader = { x: hallX, z: 7.6 };
const overEntrance = { x: 110, z: -1.16 };

function savedPose(point: { x: number; z: number }, altitude: number, landscape = arcadeRevision) {
  return {
    ...initial(),
    ...point,
    v: 1,
    layout: 6,
    landscape,
    altitude,
    flying: altitude > 0,
    yaw: -0.94,
    pitch: 0.17,
    dusk: true,
    visited: ["gate", "sizhen"],
  };
}

function load(save: ReturnType<typeof savedPose>) {
  return readSave(JSON.stringify(save));
}

if (previousGround) {
  test("ground 8 can save beside the west lobby before the ramp rail was added", () => {
    for (const altitude of [0, 0.2, 1.2]) {
      const original = savedPose(westRail, altitude);
      expect(allowed(original.x, original.z, altitude)).toBeTrue();
      expect(load(original)).toMatchObject(original.flying ? westRail : { ...westRail, rise: 0 });
    }
    expect(allowed(oldGlazing.x, oldGlazing.z, 1.52)).toBeTrue();
    expect(allowed(oldGlazing.x, oldGlazing.z, 1.2)).toBeFalse();
    expect(allowed(solidNorthWall.x, solidNorthWall.z, 2)).toBeFalse();
    expect(allowed(westLobbyWall.x, westLobbyWall.z)).toBeFalse();
  });

  test("ground 8 still restores an unchanged flight over its lower roof", () => {
    const original = savedPose(overEntrance, 7.1 - airBase);
    expect(load(original)).toMatchObject({ ...overEntrance, altitude: original.altitude });
    expect(readSave(JSON.stringify({ ...original, sizhenRoof: 1 }))).toBeUndefined();
  });
}

if (revisedGround) {
  test("old flights displaced by the taller 四箴堂 roof retain their altitude and progress", () => {
    for (const landscape of [8, 9, 10, 11, 12, 13, 14]) {
      const original = savedPose(overEntrance, 7.1 - airBase, landscape);
      expect(allowed(original.x, original.z, original.altitude)).toBeFalse();
      const restored = load(original);
      expect(restored, "landscape " + landscape).toBeDefined();
      expect(restored).toMatchObject({
        altitude: original.altitude,
        rise: 0,
        flying: true,
        yaw: original.yaw,
        pitch: original.pitch,
        dusk: original.dusk,
        visited: original.visited,
      });
      const { x, z, altitude } = restored!;
      expect(allowed(x, z, altitude)).toBeTrue();
      expect(Math.hypot(x - original.x, z - original.z)).toBeLessThan(1);
    }

    // The pre-arcade canopy was higher than the lobby used by grounds 8–14.
    for (const landscape of [undefined, 7]) {
      const overOldCanopy = { ...savedPose(overEntrance, 7.55 - airBase), landscape };
      expect(readSave(JSON.stringify(overOldCanopy))).toMatchObject({
        flying: true,
        altitude: overOldCanopy.altitude,
      });
      expect(
        readSave(JSON.stringify({ ...overOldCanopy, altitude: 7.1 - airBase })),
      ).toBeUndefined();
    }
  });

  test("the roof upgrade rejects current, old blocked, and malformed saves", () => {
    const original = savedPose(overEntrance, 7.1 - airBase, 14);
    for (const other of [
      { sizhenRoof: 1 },
      { sizhenRoof: 2 },
      { sizhenRoof: "1" },
      { sizhenRoof: null },
      { layout: 5 },
      { landscape: 15 },
      { landscape: 13.5 },
      { ...solidNorthWall, altitude: 2 },
      { altitude: 6.5 - airBase },
      { altitude: 130.01 },
      { altitude: Infinity },
      { yaw: 20 },
      { pitch: 1.51 },
      { rise: 1 },
      { flying: false },
      { visited: ["gate", "gate"] },
    ]) {
      expect(readSave(JSON.stringify({ ...original, ...other }))).toBeUndefined();
    }
    const stand = savedPose(reader, 0, 14);
    expect(load(stand)).toEqual({
      ...initial(),
      ...reader,
      yaw: stand.yaw,
      pitch: stand.pitch,
      dusk: stand.dusk,
      visited: stand.visited,
    });
    const clear = savedPose(overEntrance, 9 - airBase, 14);
    expect(load(clear)).toMatchObject({ ...overEntrance, altitude: clear.altitude });
    expect(readSave(JSON.stringify({ ...clear, sizhenRoof: 1 }))).toEqual(load(clear));
    for (const sizhenRoof of [2, "1", null])
      expect(readSave(JSON.stringify({ ...clear, sizhenRoof }))).toBeUndefined();
  });

  test("the migrated flight upgrades on a light change and saves a checked landing endpoint", () => {
    const original = {
      ...savedPose(overEntrance, 7.1 - airBase, 14),
      libraryEntry: libraryEntryRevision,
      interiors: interiorCollisionRevision,
    };
    const records = new Map([[saveKey, JSON.stringify(original)]]);
    const storage = {
      getItem: (key: string) => records.get(key) ?? null,
      setItem: (key: string, value: string) => records.set(key, value),
    };
    const priorStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    const priorWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { addEventListener() {} },
    });
    try {
      const resumed = readSave(storage.getItem(saveKey))!;
      expect(resumed).toBeDefined();
      const journal = progress(resumed, false, false, () => {});
      resumed.dusk = false;
      journal.sky();
      journal.flush(1000, true);
      const upgraded = storage.getItem(saveKey)!;
      expect(JSON.parse(upgraded)).toMatchObject({ v: 1, layout: 6, landscape: 14, sizhenRoof: 1 });
      expect(readSave(upgraded)).toEqual(resumed);

      const landing = { ...resumed };
      expect(landOrFly(landing)).toBeTrue();
      const descent = flightPath(resumed, landing);
      expect(descent.advance(0.2).phase).toBe("descent");
      expect(resumed.flying).toBeTrue();
      progress(
        resumed,
        true,
        false,
        () => {},
        () => descent.target,
      ).flush(1000, true);
      expect(readSave(storage.getItem(saveKey))).toEqual({
        ...resumed,
        flying: false,
        altitude: 0,
      });
      expect(canStand(landing.x, landing.z, 0)).toBeTrue();
    } finally {
      if (priorStorage) Object.defineProperty(globalThis, "localStorage", priorStorage);
      else Reflect.deleteProperty(globalThis, "localStorage");
      if (priorWindow) Object.defineProperty(globalThis, "window", priorWindow);
      else Reflect.deleteProperty(globalThis, "window");
    }
  });

  test("ground 8 resumes legal ground and flight poses blocked by the new west ramp rail", () => {
    for (const altitude of [0, 0.2, 1.2]) {
      const original = savedPose(westRail, altitude);
      expect(allowed(original.x, original.z, altitude)).toBeFalse();
      const restored = load(original);
      expect(restored).toBeDefined();
      if (!restored) continue;
      const { x, z } = restored;
      expect(Math.hypot(x - original.x, z - original.z)).toBeLessThan(0.6);
      expect(altitude ? allowed(x, z, altitude) : canStand(x, z, 0)).toBeTrue();
      expect(restored).toMatchObject({
        altitude,
        rise: 0,
        flying: original.flying,
        yaw: original.yaw,
        pitch: original.pitch,
        dusk: original.dusk,
        visited: original.visited,
      });
    }
  });

  test("ground 8 validates the old glass height, floor and walls before moving a visitor", () => {
    const clearFlight = savedPose(oldGlazing, 1.52);
    const restored = load(clearFlight);
    expect(restored).toBeDefined();
    if (restored) expect(allowed(restored.x, restored.z, clearFlight.altitude)).toBeTrue();
    expect(load(savedPose(oldGlazing, 1.2))).toBeUndefined();
    expect(load(savedPose(solidNorthWall, 2))).toBeUndefined();
    expect(load(savedPose(westLobbyWall, 0))).toBeUndefined();
  });

  test("grounds 9 and 10 already have the low landing and resume ordinary hall saves", () => {
    for (const landscape of [northCourtRevision, flagWallRevision]) {
      expect(load(savedPose(westRail, 0, landscape))).toBeUndefined();
      expect(load(savedPose(oldGlazing, 1.52, landscape))).toBeUndefined();
      expect(load(savedPose(reader, 0, landscape))).toMatchObject(reader);
    }
  });
}
