import { expect, test } from "bun:test";
import { landscapeRevision, libraryEntryRevision } from "../src/edition";
import { allowed, initial, readSave, type State } from "../src/navigation";

const center: State = {
  ...initial(),
  x: 107.875,
  z: -124.76,
  yaw: 1.21,
  pitch: -0.32,
  altitude: 3,
  flying: true,
  dusk: true,
  visited: ["lake", "gate"],
};
const lowFlights = [center, { ...center, altitude: 1.7 }, { ...center, x: 106.8, z: -125.32 }];
const clearFlight = { ...center, altitude: 4 };
const invalidFlights = [
  { ...center, x: 106.4, z: -125.5 },
  { ...center, x: 108.2, z: -123.9, altitude: 0.05 },
];
const oldSave = (state: State) => JSON.stringify({ v: 1, layout: 6, landscape: 8, ...state });
const currentSave = (state: State) =>
  JSON.stringify({
    v: 1,
    layout: 6,
    landscape: landscapeRevision,
    libraryEntry: libraryEntryRevision,
    ...state,
  });

test("ground 8 can save the low Chengde flights and rejects the old wall and buried poses", () => {
  const navigation = new URL("../src/navigation.ts", import.meta.url).href;
  const child = Bun.spawnSync(
    [
      process.execPath,
      "--no-env-file",
      "--preload",
      `${import.meta.dir}/locations/ground8.ts`,
      "--eval",
      `const { readSave } = await import(${JSON.stringify(navigation)});
      const saves = JSON.parse(await Bun.stdin.text());
      console.log(JSON.stringify(saves.map(readSave)));`,
    ],
    {
      stdin: Buffer.from(
        JSON.stringify([...lowFlights, clearFlight, ...invalidFlights].map(oldSave)),
      ),
    },
  );
  expect(child.exitCode, child.stderr.toString()).toBe(0);
  expect(JSON.parse(child.stdout.toString())).toEqual([...lowFlights, clearFlight, null, null]);
});

test("the new Chengde canopy restores displaced ground 8 flights with their progress intact", () => {
  for (const state of lowFlights) {
    expect(allowed(state.x, state.z, state.altitude)).toBeFalse();
    const restored = readSave(oldSave(state))!;
    expect(restored).toBeDefined();
    expect(allowed(restored.x, restored.z, restored.altitude)).toBeTrue();
    expect(Math.hypot(restored.x - state.x, restored.z - state.z)).toBeLessThan(2.5);
    expect({ ...restored, x: state.x, z: state.z }).toEqual(state);
    expect(readSave(currentSave(restored))).toEqual(restored);
    expect(readSave(currentSave(state))).toBeUndefined();
  }
  expect(readSave(oldSave(clearFlight))).toEqual(clearFlight);
  for (const state of invalidFlights) expect(readSave(oldSave(state))).toBeUndefined();
});
