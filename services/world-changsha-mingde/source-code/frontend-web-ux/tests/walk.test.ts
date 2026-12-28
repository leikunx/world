import { revisedGround } from "../src/edition";
import { librarySouth } from "../src/library-entrance-plan";
import { expect, test } from "bun:test";
import {
  allowed,
  bridge,
  explore,
  initial,
  landOrFly,
  move,
  readSave,
  surface,
} from "../src/navigation";
import { places, east, line, local, inside, pond, boundary, type Point } from "../src/site";
import { guided } from "../src/guided";
import { itinerary, clear, path } from "../src/path";
import { offset, track } from "../src/fixtures";

test("all eight running lanes are continuous past the stands, trees and field lights", () => {
  // Follow each painted lane centre along both straights and semicircles.
  // A step shorter than the player's radius catches even a single post.
  for (let lane = 1; lane <= 8; lane++) {
    const radius = 35.65 + (lane - 0.5) * 1.22;
    const blocked: Point[] = [];
    function check(x: number, z: number) {
      const point = offset(track, x, z);
      if (!allowed(...point)) blocked.push(point);
    }
    for (const sign of [-1, 1]) {
      for (let i = -205; i <= 205; i++) check(sign * radius, i / 5);
      for (let i = 0; i <= 800; i++) {
        const a = (Math.PI * i) / 800;
        check(sign * radius * Math.cos(a), sign * (41 + radius * Math.sin(a)));
      }
    }
    expect(blocked, "lane " + lane).toEqual([]);
  }
});

test("gate, tower vault and both sides of the bridge have physical clearance", () => {
  const state = initial();
  for (let i = 0; i < 160; i++) move(state, 0.04, 1, 0, 0);
  expect(state.x).toBeCloseTo(138.72);
  for (let i = 0; i < 160; i++) move(state, 0.04, -1, 0, 0);
  expect(state.x).toBeCloseTo(east.x);
  expect(allowed(156.7, -29)).toBeFalse();
  expect(clear([87, -34], [60, -34])).toBe(!revisedGround);
  expect(path([87, -34], [60, -34])?.at(-1)).toEqual([60, -34]);
  expect(clear([60, -34], [60, -54])).toBeFalse();
  expect(clear([62, -34], [62, -54])).toBeTrue();
  expect(allowed(99, -34)).toBeFalse();
  expect(allowed(133, -112)).toBeFalse();
  expect(inside(133, -112, pond)).toBeTrue();
  expect(allowed(134, -103.36)).toBeFalse();
  for (let x = bridge.start; x < bridge.end; x += 0.25) {
    expect(allowed(x, bridge.z)).toBeTrue();
    expect(Math.abs(surface(x + 0.22, bridge.z) - surface(x, bridge.z))).toBeLessThan(0.09);
  }
  expect(surface(128.25, -101.6)).toBeCloseTo(0.93);
  expect(surface(-46.6, 8.94)).toBeCloseTo(2.2);
});
test("each map link lands on a reachable patch, including the paving at 四箴堂", () => {
  for (const p of places) {
    expect(allowed(p.x, p.z), p.name).toBeTrue();
    expect(inside(p.x, p.z, boundary) || p === east).toBeTrue();
    const saved = initial(p);
    expect(readSave(JSON.stringify({ v: 1, ...saved }))).toEqual(saved);
    const pts = itinerary(initial(), p);
    expect(pts?.at(-1)).toEqual([p.x, p.z]);
  }
});
test("continuous circuit clears the corner of the library at different refresh rates", () => {
  for (const rate of [10, 13, 20, 24, 30, 37, 60, 75, 90, 120, 144]) {
    const st = initial();
    const log: string[] = [];
    const loop = guided(st, undefined, (s) => log.push(s))!;
    let frame = 0;
    while (frame++ < rate * 200 && loop.frame(1 / rate)) {
      if (!allowed(st.x, st.z)) throw Error("Collision at " + st.x + ", " + st.z);
      explore(st);
    }
    expect(st.visited.sort(), rate + " Hz").toEqual(places.map((p) => p.id).sort());
    expect(log.at(-1)).toBe("环校漫游结束");
    expect([st.x, st.z]).toEqual([east.x, east.z]);
  }
}, 15000);
test("cannot rise through a roof or land in the lake", () => {
  const st = initial();
  st.x = 155;
  expect(landOrFly(st)).toBeFalse();
  st.x = east.x;
  expect(landOrFly(st)).toBeTrue();
  st.x = 133;
  st.z = -112;
  expect(landOrFly(st)).toBeFalse();
  st.x = 160;
  st.z = -34;
  expect(landOrFly(st)).toBeTrue();
  expect(st.flying).toBeFalse();
});
test("malformed or foreign saves cannot steer or unlock the campus", () => {
  const valid = { v: 1, ...initial() };
  for (const change of [
    { v: 4 },
    { x: Infinity },
    { pitch: 4 },
    { x: 99 },
    { visited: ["gate", "gate"] },
    { visited: ["foreign"] },
    { flying: true },
    { altitude: 41 },
  ]) {
    expect(readSave(JSON.stringify({ ...valid, ...change }))).toBeUndefined();
  }
  expect(readSave("not JSON")).toBeUndefined();
});
test("rotation preserves the gate controls and independent field length", () => {
  const door = line(470178198)[1]!,
    south = line(470178196)[1]!;
  expect(Math.hypot(door[0] - 155, door[1] + 34)).toBeLessThan(0.3);
  expect(Math.hypot(south[0] + 25.38, south[1] - 109.46)).toBeLessThan(0.12);
  const field = line(470178179);
  const a = field[0]!,
    b = field[1]!,
    c = field[2]!;
  const span = (a: readonly number[], b: readonly number[]) =>
    Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);
  expect(span(a, b)).toBeCloseTo(70.91, 1);
  expect(span(b, c)).toBeCloseTo(108.79, 1);
  expect(span(local([12, 7]), local([-5, 8]))).toBeCloseTo(Math.sqrt(290));
});

test("the terraces and projecting roofs leave room to walk but block vertical flight", () => {
  for (const [x, z] of [
    [librarySouth.x, revisedGround ? librarySouth.face + 0.6 : -71.55],
    [110, -0.96],
    [143.5, 10.15],
  ] as const) {
    const state = { ...initial(), x, z };
    expect(allowed(x, z)).toBeTrue();
    expect(landOrFly(state)).toBeFalse();
    expect(state.altitude).toBe(0);
  }
  const onStep = { ...initial(), x: librarySouth.x, z: -71.55 };
  expect(allowed(onStep.x, onStep.z)).toBeTrue();
  expect(landOrFly(onStep)).toBe(revisedGround);
  expect(onStep.altitude).toBe(revisedGround ? 11 : 0);
  expect(allowed(93.5, -52.4, 3.5)).toBeFalse();
  expect(allowed(93.5, -52.4, 6)).toBeTrue();
  expect(allowed(125, -84, 17.5)).toBeFalse();
  expect(allowed(125, -84, 18.1)).toBeTrue();
  expect(allowed(105, -84, 18.1)).toBeFalse();
  expect(allowed(137.1, -85, 8)).toBeFalse();
  expect(allowed(137.1, -85, 14)).toBeTrue();
});

test("the gate stamp requires entering the passage on foot", () => {
  const s = initial();
  for (const x of [172, 166.6, 160, 155.3]) {
    s.x = x;
    expect(explore(s)).toBeUndefined();
  }
  s.x = 154;
  s.flying = true;
  s.altitude = 12;
  expect(explore(s)).toBeUndefined();
  s.flying = false;
  s.altitude = 0;
  expect(explore(s)?.id).toBe("gate");
  expect(explore(s)).toBeUndefined();
  expect(s.visited).toEqual(["gate"]);
});

test("a clear footpath under a span cannot become a flight corridor", () => {
  for (const [x, z] of [
    [61.6, -63.2],
    [60.5, -5.6],
    [-25.12, 109.16],
    [-151.7, -64],
    [32.25, 49.3],
    [108.45, -110.12],
    [64.52, -14.17],
  ] as const) {
    expect(allowed(x, z)).toBeTrue();
    expect(landOrFly({ ...initial(), x, z })).toBeFalse();
    expect(landOrFly({ ...initial(), x, z, altitude: 31, flying: true })).toBeFalse();
    expect(itinerary({ x, z }, east)?.at(-1)).toEqual([east.x, east.z]);
  }
  expect(clear([61, -16.77], [66, -16.77])).toBeFalse();
  expect(clear([61, -14.17], [66, -14.17])).toBeTrue();
  expect(clear([112, -101.6], [145, -101.6])).toBeTrue();
});

test("walking, restoring and landing respect diagonal walls, pillars and the arts hall", () => {
  for (const [x, z] of [
    [37, 53.25],
    [64.52, -16.77],
    [-29.21, 105.68],
    [-21.03, 112.63],
    [110.5, -108.93],
    [81.52, -65.502],
    [-86.24, 25.95],
    [-155.72, -66.21],
    [0, -163.05],
    [153.73, -85],
  ] as const) {
    const state = { ...initial(), x, z };
    expect(allowed(x, z)).toBeFalse();
    expect(landOrFly({ ...state, altitude: 29, flying: true })).toBeFalse();
    expect(readSave(JSON.stringify({ v: 1, ...state }))).toBeUndefined();
  }
  expect(landOrFly({ ...initial(), x: -127, z: -50 })).toBeTrue();
});

test("the three-storey dining roof clears the previous 17 m flight without moving it", () => {
  const state = { ...initial(), x: 36, z: 90, flying: true, altitude: 17 };
  expect(allowed(36, 90, 16)).toBeFalse();
  expect(allowed(36, 90, 17)).toBeTrue();
  for (const layout of [undefined, 2, 3])
    expect(readSave(JSON.stringify({ v: 1, layout, ...state }))).toEqual(state);
});

test("previous campus saves recover near a changed wall, terrace, fence or raised roof", () => {
  for (const [x, z, altitude] of [
    [130, 75, 0],
    [49, 53, 1],
    [-62.25, -18, 0],
    [72, 148.5, 0],

    [128, 74, 23],
    [90, 19.5, 0],
    [90, -94.75, 0],
    [29, 54, 15],
  ] as const) {
    const old = {
      v: 1,
      ...initial(),
      x,
      z,
      altitude,
      flying: altitude > 0,
      dusk: true,
      visited: ["gate", "clock"],
    };
    expect(allowed(x, z, altitude)).toBeFalse();
    const next = readSave(JSON.stringify(old))!;
    expect(next, JSON.stringify(old)).toBeDefined();
    expect(allowed(next.x, next.z, next.altitude)).toBeTrue();
    expect(next.flying).toBe(old.flying);
    expect(next.dusk).toBeTrue();
    expect(next.visited).toEqual(old.visited);
    expect(Math.hypot(x - next.x, z - next.z, altitude - next.altitude)).toBeLessThanOrEqual(
      altitude ? 12.01 : 4,
    );
    expect(readSave(JSON.stringify({ ...old, layout: 2 }))).toBeUndefined();
    expect(readSave(JSON.stringify({ ...old, rise: 3.65 }))).toBeUndefined();
    expect(readSave(JSON.stringify({ v: 1, ...next, layout: 2 }))).toEqual(next);
  }
});
