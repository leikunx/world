import { expect, test } from "bun:test";
import { landscapeRevision, revisedGround } from "../src/edition";
import {
  allowed,
  airBase,
  cameraBlocked,
  landOrFly,
  footstep,
  initial,
  readSave,
  surface,
} from "../src/navigation";
import { offset, track } from "../src/fixtures";
import {
  aroundField,
  basin,
  deckTop,
  drop,
  flights,
  gateV,
  lengthOf,
  pitchY,
  platform,
  southLandingEnd,
  southShortFlight,
  southShortStart,
  stairInner,
  stairs,
} from "../src/field-plan";
import { boundary, inside, line, type Point } from "../src/site";
import { nearby } from "../src/whereabouts";
import levels from "../../../data/survey/field-measurements.json";
import { terrainKit, source } from "../../sculta/compile";

test("the track depression fits the school boundary and district slabs leave it open", async () => {
  const kit = await Bun.file(source("architecture")).text();
  expect(terrainKit(kit)).toEqual(kit);
  expect(kit).toContain("fieldBase = extrude2d(");
  const strip: Point[] = [];
  aroundField(-980, -930, 970, 940, (x, z, width, depth) => {
    if (width > 1500) return;
    for (const k of [-1, 1]) strip.push([x - (Math.sign(x) * width) / 2, z + (k * depth) / 2]);
  });
  for (const p of [...strip, ...basin]) expect(inside(...p, boundary), String(p)).toBeTrue();
  for (const [x, z] of strip) expect(inside(x, z, basin)).toBeFalse();
});
test("a walk up and down all three exterior stairs changes the ground by three metres", () => {
  for (const f of flights) {
    const from = lengthOf(f) + 0.46;
    const entry = offset(track, f.u - f.dx * from, f.v - f.dz * from);
    const state = { ...initial(), x: entry[0], z: entry[1] };
    expect(allowed(...entry)).toBeTrue();
    expect(surface(...entry)).toBeCloseTo(pitchY, 5);
    const steps = stairs(f);
    expect(steps.length).toEqual(20);
    for (const p of steps) {
      const [x, z] = offset(track, p.u, p.v);
      expect(surface(x, z)).toBeCloseTo(p.y, 5);
      expect(readSave(JSON.stringify({ v: 1, ...state, x, z }))?.x).toBe(x);
    }
    const n = Math.ceil((from + 1.1) / 0.136);
    let last = pitchY;
    const climb = (up: boolean) => {
      const heights: number[] = [];
      for (let step = 0; step <= n; step++) {
        const ahead = ((up ? step : n - step) * (from + 1.1)) / n - from;
        const point = offset(track, f.u + f.dx * ahead, f.v + f.dz * ahead);
        expect(footstep(state, ...point), String(point)).toBeTrue();
        const y = surface(...point);
        expect(Math.abs(last - y)).toBeLessThan(0.151);
        if (Math.abs(last - y) > 0.05) heights.push(y);
        last = y;
      }
      expect(heights.length).toBe(20);
    };
    climb(true);
    expect(last).toBeCloseTo(deckTop, 6);
    expect(last - pitchY).toBeCloseTo(drop, 6);
    climb(false);
    expect(last).toBeCloseTo(pitchY, 6);
  }
  expect(allowed(platform.x, platform.z)).toBeTrue();
  for (const v of [-52, 0, 40, 54, 66]) expect(allowed(...offset(track, 49, v))).toBeFalse();
  expect(allowed(...offset(track, 49, gateV))).toBeTrue();
});

test("the south short flight turns west from the original landing in the current edition", () => {
  const long = flights[0]!;
  const short = southShortFlight;
  expect([long.dx, long.dz]).toEqual([0, 1]);
  expect([short.dx, short.dz]).toEqual(revisedGround ? [1, 0] : [0, -1]);
  if (!revisedGround) return;
  expect(lengthOf(short)).toBeLessThan(lengthOf(long));
  const tile = (u: number, v: number) => offset(track, u, v);
  expect(nearby(...tile(short.u - 2, short.v))?.id).toBe("south-steps");
  const foot = short.u - lengthOf(short);
  const first = tile(long.u, long.v - lengthOf(long) - 0.45);
  const path = [first, tile(long.u, gateV), tile(long.u, short.v), tile(foot - 0.45, short.v)];
  const walker = { ...initial(), x: first[0], z: first[1] };
  for (const points of [path, [...path].reverse()]) {
    for (const [i, [a, b]] of points.slice(1).entries()) {
      const [x, z] = points[i]!;
      const steps = Math.ceil(Math.hypot(a - x, b - z) / 0.075);
      for (let j = 1; j <= steps; j++) {
        const next: Point = [x + ((a - x) * j) / steps, z + ((b - z) * j) / steps];
        const y = surface(walker.x, walker.z);
        expect(footstep(walker, ...next), String(next)).toBeTrue();
        expect(Math.abs(surface(...next) - y)).toBeLessThan(0.151);
      }
    }
    expect(surface(walker.x, walker.z)).toBeCloseTo(pitchY, 5);
  }
  for (const v of [southShortStart, southLandingEnd]) {
    const guard = tile(short.u - 0.7, v);
    expect(allowed(...guard)).toBeFalse();
    expect(allowed(...guard, 0.35)).toBeFalse();
    expect(allowed(...guard, 1)).toBeTrue();
    expect(cameraBlocked(guard[0], 0.35 + airBase, guard[1])).toBeTrue();
  }
  expect(allowed(...tile(long.u, southLandingEnd))).toBeFalse();
  expect(surface(...tile(long.u, southLandingEnd + 0.8))).toBeCloseTo(pitchY, 5);
  expect(allowed(...tile(long.u, southLandingEnd + 0.8))).toBeTrue();
});

test.skipIf(!revisedGround)("existing poses near the turned stair keep their save data", () => {
  const otherData = { dusk: true, visited: ["track"], yaw: -2.15 };
  function save([x, z]: Point, altitude: number) {
    return {
      ...initial(),
      ...otherData,
      x,
      z,
      altitude,
      flying: altitude > 0,
      v: 1,
      layout: 6,
      landscape: 10,
    };
  }
  const walk = save(offset(track, 43.5, southShortStart), 0);
  const lowFlight = save(offset(track, stairInner - 0.64, southShortStart), 0.35);
  for (const state of [walk, lowFlight]) {
    expect(allowed(state.x, state.z, state.altitude)).toBeFalse();
    expect(readSave(JSON.stringify({ ...state, landscape: landscapeRevision }))).toBeUndefined();
    const restored = readSave(JSON.stringify(state))!;
    expect(restored).toMatchObject({
      ...otherData,
      altitude: state.altitude,
      flying: state.flying,
    });
    expect(Math.hypot(restored.x - state.x, restored.z - state.z)).toBeLessThan(0.61);
    expect(allowed(restored.x, restored.z, restored.altitude)).toBeTrue();
  }
  const kept = save(offset(track, 47.54, gateV), 0);
  expect(readSave(JSON.stringify(kept))).toMatchObject({ x: kept.x, z: kept.z, ...otherData });
  const oldWall = save(offset(track, stairInner, southLandingEnd), 0);
  expect(readSave(JSON.stringify(oldWall))).toBeUndefined();
});

test("terrain and building comparisons retain separate source values and overlap support", () => {
  function median(id: number, a: number[][]) {
    for (const [x, z] of a) expect(inside(x!, z!, line(id))).toBeTrue();
    const h = a.map((p) => p[2]!).sort((a, b) => a - b);
    return (h[h.length / 2]! + h[h.length / 2 - 1]!) / 2;
  }
  const { track, court } = levels.surfaceSamples;
  expect(track.length).toBe(16);
  expect(court.length).toBe(6);
  expect(median(470178155, court) - median(470178157, track)).toBeCloseTo(1.4);
  expect(Object.keys(levels.buildings).length).toBe(12);
  for (const item of Object.values(levels.buildings)) {
    expect(item.cnCount).toBeGreaterThan(0);
    expect(item.cnQuartiles[1]).toBeGreaterThan(10);
    expect(item.footprints.length).toBeGreaterThan(0);
  }
});

test("the lowered floodlights and the retaining rail share a world datum with the flight camera", () => {
  const light = offset(track, 46.5, -57);
  expect(allowed(...light)).toBeFalse();
  expect(allowed(...light, 15)).toBeFalse();
  expect(allowed(...light, 16.25)).toBeTrue();
  expect(cameraBlocked(light[0], 15.7, light[1])).toBeTrue();
  expect(cameraBlocked(light[0], 16.5, light[1])).toBeFalse();
  const wall = offset(track, 49, 0);
  expect(allowed(...wall, 1)).toBeFalse();
  expect(allowed(...wall, 1.5)).toBeTrue();
  expect(cameraBlocked(wall[0], 1.1, wall[1])).toBeTrue();
  expect(cameraBlocked(wall[0], 1.65, wall[1])).toBeFalse();
  const bar = offset(track, 0, 53);
  expect(cameraBlocked(bar[0], -0.39, bar[1])).toBeTrue();
  expect(allowed(...bar, 1)).toBeTrue();
});
test("the south flashing blocks vertical landing but leaves a walkable apron", () => {
  for (const [x, z] of [
    [-76.4, 52.05],
    [-76.55, 52.23],
  ] as const) {
    expect(allowed(x, z)).toBeTrue();
    expect(allowed(x, z, 13)).toBeFalse();
    expect(landOrFly({ ...initial(), x, z, altitude: 32, flying: true })).toBeFalse();
  }
});
test("a pre-upgrade low flight above the gym stairs preserves the visit and clears the new tread", () => {
  const old = {
    v: 1,
    ...initial(),
    x: -54,
    z: 6,
    flying: true,
    altitude: 1,
    dusk: true,
    visited: ["track"],
  };
  expect(allowed(old.x, old.z, old.altitude)).toBeFalse();
  const restored = readSave(JSON.stringify(old))!;
  expect(restored).toMatchObject({
    x: old.x,
    z: old.z,
    dusk: true,
    flying: true,
    visited: ["track"],
  });
  expect(allowed(restored.x, restored.z, restored.altitude)).toBeTrue();
  expect(readSave(JSON.stringify({ ...old, layout: 2 }))).toBeUndefined();
});
