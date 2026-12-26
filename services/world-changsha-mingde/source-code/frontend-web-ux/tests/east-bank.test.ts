import { expect, test } from "bun:test";
import { bridge, offset } from "../src/fixtures";
import { edition, landscapeRevision } from "../src/edition";
import { waterfront, parapetTop, railOffset } from "../src/lake-plan";
import { allowed, initial, readSave } from "../src/navigation";
import { trees } from "../src/plantings";
import { gap, inside, line, pond } from "../src/site";

const eastern = waterfront.filter((w) => w.east);

test("071 returns to the north rail of Taibai Bridge without closing either end of the deck", () => {
  if (edition) {
    expect(eastern).toHaveLength(0);
    return;
  }
  expect(eastern.map((a) => a.index)).toEqual([3, 4, 5, 6]);
  const last = eastern.at(-1)!;
  const tip = offset(last.frame, last.length / 2, 0);
  expect(bridge.z - tip[1]).toBeCloseTo(railOffset + 0.14, 4);
  expect(tip[0]).toBeGreaterThan(136.4);
  let prev = pond[2]!;
  for (const { frame, length, panels } of eastern) {
    const start = offset(frame, -length / 2, 0);
    expect(Math.hypot(start[0] - prev[0], start[1] - prev[1])).toBeLessThan(0.00001);
    prev = offset(frame, length / 2, 0);
    expect(length / panels).toBeGreaterThan(1.62);
    expect(length / panels).toBeLessThan(2.45);
    for (let s = -length / 2 + 0.41; s < length / 2 - 0.4; s += 0.14) {
      const outer = offset(frame, s, -0.81);
      expect(inside(...outer, pond)).toBeFalse();
      expect(allowed(...outer)).toBeTrue();
      expect(allowed(...offset(frame, s, -0.17))).toBeFalse();
      expect(allowed(...offset(frame, s, -0.17), parapetTop)).toBeTrue();
    }
  }
  for (const side of [-1, 0, 1]) {
    for (let x = bridge.start; x <= bridge.end; x += 0.2)
      expect(allowed(x, bridge.z + side)).toBeTrue();
  }
});

test("071 the fork stays separate from the north road bend and trees lean in from land", () => {
  if (edition) return;
  const lane = line(470178142);
  const foot = line(470178225);
  expect(foot[0]).toEqual(lane[3]!);
  expect(lane[3]![1] - lane[2]![1]).toBeGreaterThan(21);
  expect(foot[1]![0] - foot[0]![0]).toBeLessThan(-13);
  expect(foot[1]![1] - foot[0]![1]).toBeLessThan(-3);
  for (const [from, to] of [
    [lane[4]!, lane[3]!],
    [foot[0]!, foot[1]!],
    [foot[1]!, foot[2]!],
  ] as const) {
    for (let i = 0; i <= 80; i++) {
      expect(
        allowed(from[0] + ((to[0] - from[0]) * i) / 80, from[1] + ((to[1] - from[1]) * i) / 80),
      ).toBeTrue();
    }
  }
  const stems = trees.filter((t) => t.eastBank);
  expect(stems.length).toBeGreaterThanOrEqual(4);
  expect(stems.some((t) => t.willow)).toBeTrue();
  for (const { x, z } of stems) {
    expect(inside(x, z, pond)).toBeFalse();
    expect(gap(x, z, lane[3]!, lane[4]!)).toBeGreaterThan(4);
    expect(Math.min(...foot.slice(1).map((b, i) => gap(x, z, foot[i]!, b)))).toBeGreaterThan(2);
    expect(allowed(x, z)).toBeFalse();
  }
});

test("071 migrate dry shoreline poses once, preserve pilot state, reject submerged or current slots", () => {
  if (edition) return;
  const old = {
    ...initial(),
    layout: 6,
    v: 1,
    landscape: 6,
    dusk: true,
    yaw: 1.25,
    visited: ["lake", "gate"],
  };
  for (const { frame } of eastern) {
    for (const altitude of [0, 0.45]) {
      const [x, z] = offset(frame, 0, -0.16);
      const [wetX, wetZ] = offset(frame, 0, 0.18);
      const slot = { ...old, x, z, altitude, flying: altitude > 0 };
      const a = readSave(JSON.stringify(slot));
      expect(a).toMatchObject({
        yaw: 1.25,
        altitude,
        flying: altitude > 0,
        dusk: true,
        visited: old.visited,
      });
      expect(Math.hypot(a!.x - x, a!.z - z)).toBeLessThan(0.65);
      expect(allowed(a!.x, a!.z, altitude)).toBeTrue();
      expect(readSave(JSON.stringify({ ...slot, x: wetX, z: wetZ }))).toBeUndefined();
      expect(readSave(JSON.stringify({ ...slot, landscape: landscapeRevision }))).toBeUndefined();
      expect(
        readSave(JSON.stringify({ ...slot, x: a!.x, z: a!.z, landscape: landscapeRevision })),
      ).toMatchObject({ x: a!.x, z: a!.z });
    }
  }
});

test("071 restores an unversioned dry save displaced by the new east parapet", () => {
  if (edition) return;
  const { frame } = eastern.find(({ index }) => index === 4)!;
  const [x, z] = offset(frame, 0, -0.16);
  const [wetX, wetZ] = offset(frame, 0, 0.18);
  const dry = { ...initial(), x, z, dusk: true, yaw: 1.25, visited: ["lake", "gate"] };
  const slot = { ...dry, v: 1, layout: 6 };
  // The old planter overlapped the collision bounds of this new wall section.
  const oldPlanter = { ...slot, x: 137.45795, z: -106.8189 };

  expect(inside(x, z, pond)).toBeFalse();
  expect(allowed(x, z)).toBeFalse();
  expect(inside(oldPlanter.x, oldPlanter.z, pond)).toBeFalse();
  expect(allowed(oldPlanter.x, oldPlanter.z)).toBeFalse();
  expect(readSave(JSON.stringify(oldPlanter))).toBeUndefined();
  expect(readSave(JSON.stringify({ ...oldPlanter, layout: 5 }))).toBeUndefined();
  expect(inside(wetX, wetZ, pond)).toBeTrue();
  expect(readSave(JSON.stringify({ ...slot, x: wetX, z: wetZ }))).toBeUndefined();
  expect(readSave(JSON.stringify({ ...slot, layout: 99 }))).toBeUndefined();
  expect(readSave(JSON.stringify({ ...slot, landscape: landscapeRevision }))).toBeUndefined();

  const restored = readSave(JSON.stringify(slot))!;
  expect(restored).toBeDefined();
  expect(restored).toEqual({ ...dry, x: restored.x, z: restored.z });
  expect(Math.hypot(restored.x - x, restored.z - z)).toBeLessThan(0.65);
  expect(allowed(restored.x, restored.z)).toBeTrue();
  expect(readSave(JSON.stringify({ ...slot, ...restored, landscape: landscapeRevision }))).toEqual(
    restored,
  );
});
