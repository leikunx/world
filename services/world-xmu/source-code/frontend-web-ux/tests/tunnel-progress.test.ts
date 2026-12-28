import { expect, test } from "bun:test";
import { murals } from "../src/pages/home/mural-catalog";
import { boreLength, borePoint } from "../src/pages/home/mural-space";
import { inPassage } from "../src/pages/home/relief";
import {
  FurongTunnelProgress,
  furongTunnelLandmarkId,
  furongTunnelMuralStations,
  furongTunnelPortalNear,
} from "../src/pages/home/tunnel-progress";

function foot(station: number, above = false) {
  const [x, , z] = borePoint(station, 0, 0);
  return { x, z, underground: !above && inPassage(x, z) };
}

function walk(
  progress: FurongTunnelProgress,
  visited: Set<number>,
  start: number,
  end: number,
  { above = false, relocations = 0 } = {},
) {
  const count = Math.max(1, Math.ceil(Math.abs(end - start) / 0.41));
  let from = foot(start, above);
  const events = [];
  for (let i = 1; i <= count; i++) {
    const to = foot(i === count ? end : start + (end - start) * (i / count), above);
    const event = progress.step(from, to, relocations, visited);
    if (event) events.push(event);
    from = to;
  }
  return events;
}

test("discovery thresholds follow the ends of the modeled first mural from both portals", () => {
  const west = murals[0]!;
  const east = murals.at(-1)!;
  const { west: westStart, east: eastStart } = furongTunnelMuralStations;
  const westPadding = westStart - (west.station + west.width / 2);
  const eastPadding = east.station - east.width / 2 - eastStart;
  expect(westPadding).toBeGreaterThanOrEqual(0);
  expect(westPadding).toBeLessThan(0.02);
  expect(eastPadding).toBeGreaterThanOrEqual(0);
  expect(eastPadding).toBeLessThan(0.02);
});

test("the reviewer’s grass slope, portal vicinity, and hill above the murals add no discovery", () => {
  const progress = new FurongTunnelProgress();
  const visited = new Set([0, 1, 2]);
  const hillside = { x: -229.3, z: -106.03, underground: false };
  expect(Math.hypot(hillside.x + 210, hillside.z + 114)).toBeLessThan(21);
  expect(progress.step(hillside, hillside, 0, visited)).toBeUndefined();
  expect(progress.step(hillside, { ...hillside, x: -229.12 }, 0, visited)).toBeUndefined();
  expect(furongTunnelPortalNear(hillside.x, hillside.z)).toBeUndefined();
  for (const [station, end] of [
    [-9.9, "west"],
    [boreLength + 8, "east"],
  ] as const) {
    const { x, z } = foot(station);
    expect(furongTunnelPortalNear(x, z)).toBe(end);
  }
  expect(walk(progress, visited, -14, -0.45)).toEqual([]);
  expect(walk(progress, visited, -0.45, boreLength + 4, { above: true })).toEqual([]);
  expect([...visited]).toEqual([0, 1, 2]);
  expect(progress.completed).toBe(false);
});

const directions = [
  {
    side: "west",
    outside: -5,
    before: 4,
    after: 12,
    endInside: boreLength - 2,
    endOutside: boreLength + 5,
  },
  {
    side: "east",
    outside: boreLength + 5,
    before: boreLength - 14,
    after: boreLength - 17,
    endInside: 2,
    endOutside: -5,
  },
] as const;

for (const { side, outside, before, after, endInside, endOutside } of directions) {
  test(side + " entry discovers once, even after returning and reloading a legacy visit", () => {
    const progress = new FurongTunnelProgress();
    const visited = new Set<number>();
    expect(walk(progress, visited, outside, before)).toEqual([]);
    expect(walk(progress, visited, before, before)).toEqual([]);
    expect(walk(progress, visited, before, after)).toEqual(["discovered"]);
    expect([...visited]).toEqual([furongTunnelLandmarkId]);
    expect(walk(progress, visited, after, outside)).toEqual([]);
    progress.restore();
    expect(walk(progress, visited, outside, after)).toEqual([]);
    expect(walk(progress, visited, after, outside)).toEqual([]);
    expect(progress.completed).toBe(false);
  });

  test(side + " to opposite entrance produces a separate and persistent crossing event", () => {
    const progress = new FurongTunnelProgress();
    const visited = new Set<number>();
    expect(walk(progress, visited, outside, before)).toEqual([]);
    expect(walk(progress, visited, before, after)).toEqual(["discovered"]);
    expect(walk(progress, visited, after, after)).toEqual([]);
    expect(walk(progress, visited, after, endInside)).toEqual([]);
    expect(progress.completed).toBe(false);
    expect(walk(progress, visited, endInside, endOutside)).toEqual(["crossed"]);
    expect(progress.completed).toBe(true);
    expect(walk(progress, visited, endOutside, outside)).toEqual([]);
    const reloaded = new FurongTunnelProgress();
    reloaded.restore(progress.completed);
    expect(walk(reloaded, visited, outside, endOutside)).toEqual([]);
    expect(reloaded.completed).toBe(true);
    expect([...visited]).toEqual([furongTunnelLandmarkId]);
  });
}

test("relocations and returning halfway keep the crossing pending for a continuous walk", () => {
  const progress = new FurongTunnelProgress();
  const visited = new Set([furongTunnelLandmarkId]);
  expect(walk(progress, visited, -5, 50)).toEqual([]);
  expect(walk(progress, visited, 50, -5)).toEqual([]);
  expect(walk(progress, visited, -5, 50)).toEqual([]);
  expect(walk(progress, visited, 50, boreLength + 5, { relocations: 1 })).toEqual([]);
  expect(progress.completed).toBe(false);
  expect(walk(progress, visited, boreLength + 5, 800, { relocations: 1 })).toEqual([]);
  expect(walk(progress, visited, 3, -5, { relocations: 1 })).toEqual([]);
  expect(progress.completed).toBe(false);
  expect(walk(progress, visited, -5, boreLength + 5, { relocations: 1 })).toEqual(["crossed"]);
});

test("a save inside grants no stationary visit and cannot reconstitute a partial crossing", () => {
  const progress = new FurongTunnelProgress();
  const visited = new Set<number>();
  expect(walk(progress, visited, 4, 4)).toEqual([]);
  expect(walk(progress, visited, 4, 11)).toEqual(["discovered"]);
  expect(walk(progress, visited, 11, boreLength + 5)).toEqual([]);
  expect(progress.completed).toBe(false);
  expect(walk(progress, visited, boreLength + 5, 700)).toEqual([]);
  progress.restore();
  expect(walk(progress, visited, 700, -5)).toEqual([]);
  expect(progress.completed).toBe(false);
});

test("a large jump through the tunnel and breaking onto another surface cannot complete it", () => {
  const progress = new FurongTunnelProgress();
  const visited = new Set<number>();
  expect(progress.step(foot(-4), foot(20), 0, visited)).toBeUndefined();
  expect(walk(progress, visited, -4, 15)).toEqual(["discovered"]);
  expect(progress.step(foot(15), foot(15.35, true), 0, visited)).toBeUndefined();
  expect(walk(progress, visited, 15.35, boreLength + 5)).toEqual([]);
  expect(progress.completed).toBe(false);
});

test("leaving walking mode interrupts the attempt and preserves a completed crossing", () => {
  const progress = new FurongTunnelProgress();
  const visited = new Set([furongTunnelLandmarkId]);
  expect(walk(progress, visited, -5, 50)).toEqual([]);
  progress.interrupt();
  expect(walk(progress, visited, 50, boreLength + 5)).toEqual([]);
  expect(progress.completed).toBe(false);
  expect(walk(progress, visited, boreLength + 5, -5)).toEqual(["crossed"]);
  progress.interrupt();
  expect(progress.completed).toBe(true);
});
