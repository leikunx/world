import { expect, test } from "bun:test";
import { interiorCollisionRevision, landscapeRevision, libraryEntryRevision } from "../src/edition";
import { allowed, faceLibraryApproach, readSave, saveKey } from "../src/navigation";
import { progress } from "../src/progress";

const oldDoor = {
  v: 1,
  layout: 6,
  landscape: 8,
  x: 107,
  z: -73.6,
  yaw: 0,
  pitch: -0.2,
  rise: 0,
  altitude: 0,
  flying: false,
  dusk: true,
  visited: ["gate", "library", "lake"],
};
type Save = typeof oldDoor & { libraryEntry?: string };

function withSave(record: Save, run: (storage: Storage) => void) {
  const slots = new Map([[saveKey, JSON.stringify(record)]]);
  const storage = {
    getItem: (key: string) => slots.get(key) ?? null,
    setItem: (key: string, value: string) => slots.set(key, value),
  };
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { addEventListener() {} },
  });
  try {
    run(localStorage);
  } finally {
    if (previousStorage) Object.defineProperty(globalThis, "localStorage", previousStorage);
    else Reflect.deleteProperty(globalThis, "localStorage");
    if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
}

test("a light-only save writes the migrated library heading and reloads at that heading", () => {
  withSave(oldDoor, (storage) => {
    const resumed = readSave(storage.getItem(saveKey))!;
    expect(faceLibraryApproach(resumed, oldDoor)).toBeTrue();
    expect(Math.sin(resumed.yaw)).toBeGreaterThan(0.75);
    const journal = progress(resumed, false, false, () => {});
    resumed.dusk = false;
    journal.sky();
    journal.flush(1000, true);

    const raw = storage.getItem(saveKey)!;
    expect(JSON.parse(raw)).toMatchObject({
      landscape: landscapeRevision,
      libraryEntry: libraryEntryRevision,
      interiors: interiorCollisionRevision,
    });
    expect(readSave(raw)).toEqual(resumed);
  });
});

test("a light-only save retains another tab's newer pose and merges both sets of stamps", () => {
  withSave(oldDoor, (storage) => {
    const current = readSave(storage.getItem(saveKey))!;
    expect(faceLibraryApproach(current, oldDoor)).toBeTrue();
    const before = { ...current };
    const journal = progress(current, false, false, () => {});
    const newest = {
      ...oldDoor,
      x: 73,
      z: -84.2,
      yaw: 0.4,
      pitch: -0.3,
      landscape: landscapeRevision,
      libraryEntry: libraryEntryRevision,
      visited: ["gate", "walk"],
    };
    storage.setItem(saveKey, JSON.stringify(newest));

    current.dusk = false;
    journal.sky();
    journal.flush(1000, true);

    const visited = ["gate", "walk", "library", "lake"];
    expect(readSave(storage.getItem(saveKey))).toMatchObject({
      x: newest.x,
      z: newest.z,
      yaw: newest.yaw,
      pitch: newest.pitch,
      dusk: false,
      visited,
    });
    expect(current).toEqual({ ...before, dusk: false, visited });
  });
});

test.each([6, 7])(
  "ground %i migrates a legal library threshold pose while rejecting blocked poses",
  (landscape) => {
    const prior = { ...oldDoor, landscape };
    const resumed = readSave(JSON.stringify(prior))!;
    expect(resumed).toBeDefined();
    expect(resumed).toMatchObject({
      yaw: prior.yaw,
      pitch: prior.pitch,
      visited: prior.visited,
      dusk: true,
    });
    expect(allowed(resumed.x, resumed.z)).toBeTrue();
    const distance = Math.hypot(resumed.x - prior.x, resumed.z - prior.z);
    expect(distance).toBeGreaterThan(0.05);
    expect(distance).toBeLessThan(1);
    expect(faceLibraryApproach(resumed, prior)).toBeTrue();

    const pillar = { ...prior, x: 110.5, z: -71.55 };
    expect(readSave(JSON.stringify(pillar))).toBeUndefined();
    const canopy = { ...prior, x: 114.95, z: -70.5, altitude: 5.5, flying: true };
    expect(readSave(JSON.stringify({ ...canopy, landscape: 8 }))).toBeDefined();
    expect(readSave(JSON.stringify(canopy))).toBeUndefined();
    const tagged = { ...prior, landscape: landscapeRevision, libraryEntry: libraryEntryRevision };
    expect(readSave(JSON.stringify(tagged))).toBeUndefined();
    expect(readSave(JSON.stringify({ ...prior, landscape: 0 }))).toBeUndefined();
    expect(readSave(JSON.stringify({ ...prior, landscape: 7.5 }))).toBeUndefined();
  },
);
