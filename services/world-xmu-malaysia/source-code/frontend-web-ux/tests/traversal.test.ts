import { expect, test } from "bun:test";
import { concert, concertPiers, courts, exchange, poolEntrance, promenade } from "../src/districts";
import { canFollow } from "../src/footpath";
import { trip } from "./trips";
import { navigation } from "../src/navigation";
import { findPlace, nearby, places } from "../src/places";
import { plantSchedule } from "../src/planting";
import { Explorer, idle } from "../src/player";
import { local, offset, ly3, gate, checkpoint, nameStone, rise } from "../src/survey";

const plan = await Bun.file(new URL("../src/assets/planting.bin", import.meta.url)).arrayBuffer();
const nav = navigation(plantSchedule(plan).obstacles);

test("the main drive clears the gate leaves and keeps the university name visible", () => {
  for (const p of plantSchedule(plan).plants) {
    if (p.z < nameStone.z - 1 || p.z > 146 || p.size < 0.7) continue;
    expect(Math.abs(p.x) - p.width).toBeGreaterThan(3.3);
  }
  for (const x of [0, -4.9, 4.9])
    for (let dz = -4; dz < 6; dz += 0.12) {
      expect(nav.walk(x, gate.z + dz, 0.46)).toBe(true);
    }
  for (const s of [-1, 1]) {
    for (const x of [checkpoint.house, checkpoint.port, checkpoint.leaf, checkpoint.wallEnd - 1]) {
      expect(nav.walk(s * x, gate.z)).toBe(false);
    }
    expect(nav.walk(s * checkpoint.leaf, gate.z + checkpoint.reach - 0.05)).toBe(false);
    expect(nav.walk(s * 6.2, nameStone.z)).toBe(true);
    expect(nav.landing(s * checkpoint.house, gate.z, 18)).toBe(false);
  }
  expect(nav.walk(0, nameStone.z)).toBe(false);
  expect(nav.air(0, nameStone.z, 2 - rise)).toBe(true);
});

test("location names match the occupied frontage and each camera stop", () => {
  for (const p of places) expect(nearby(p.spawn)).toBe(p);
  for (const p of promenade) expect(nearby(p).code).toBe("B");
  for (const pier of concertPiers) expect(nearby(pier).code).toBe("concert");
  for (const x of [8.34, 13.14, 17.94])
    for (const z of [3.98, 4.88, 7.55]) {
      expect(nearby(local(poolEntrance, x, z)).code).toBe("activity");
    }
});

test("walking under a Lingyun canopy keeps the number on the nearest wing", () => {
  // The camera for the opposite residence is behind the visitor, in
  // this courtyard. Its view should not act as a second building.
  for (const [code, points] of [
    [
      "LY8",
      [
        [75.22, -361.82],
        [68.29, -361.82],
        [62.61, -361.82],
      ],
    ],
    [
      "LY9",
      [
        [95.33, -357.1],
        [102.22, -356.01],
        [107.45, -355.19],
      ],
    ],
  ] as const) {
    for (const [x, z] of points) {
      expect(nav.walk(x, z)).toBe(true);
      expect(nearby({ x, z }).code).toBe(code);
    }
  }
  for (const place of places) {
    if (place.code.startsWith("LY") || /^D[1-5]$/.test(place.code)) {
      const { x, z } = place.spawn;
      expect(nearby({ x: x + 0.5, z: z + 0.25 })).toBe(place);
    }
  }
});

test("every map destination has a clear takeoff and landing at the arrival point", () => {
  const input = idle();
  const blocked: string[] = [];
  for (const { code, spawn } of places) {
    const player = new Explorer(nav, true);
    player.travel(spawn);
    const ground = player.feet;
    player.flight();
    if (player.ride !== "fly") {
      blocked.push(code);
      continue;
    }
    for (let frame = 0; frame < 180; frame++) player.update(input, 1 / 60);
    expect(player.feet - ground).toBeCloseTo(22, 1);
    player.flight();
    for (let frame = 0; frame < 180; frame++) player.update(input, 1 / 60);
    expect(player.snapshot()).toMatchObject({ ride: "walk", x: spawn.x, z: spawn.z });
    expect(player.feet).toBe(ground);
    expect(player.moved).toBe(0);
  }
  expect(blocked).toEqual([]);
});

test("the first stride cannot skip the end of a court fence", () => {
  const court = courts[0]!;
  // Place the wheel at the original clearance from the eastern gate tip.
  const start = local(court, court.width / 2 - 0.316917947714342, 0.899165911300831);
  expect(nav.walk(start.x, start.z, 0.46)).toBe(true);
  expect(canFollow(nav, start, findPlace("courts")!.spawn, 0.46)).toBe(false);
});

test("bikes follow the near gate between futsal and volleyball in both directions", async () => {
  for (const interval of [3, 5, 6, 8]) {
    for (const [from, to] of [
      ["futsal", "volley"],
      ["volley", "futsal"],
    ] as const) {
      const arrival = await trip(nav, findPlace(from)!, findPlace(to)!, true, interval);
      expect(arrival.distance).toBeGreaterThan(5);
    }
  }
}, 30000);

test("the live guide recovers at the court and avoids both high edges of the LY3 stairs", async () => {
  for (const [from, to, bike] of [
    ["activity", "courts", true],
    ["LY8", "LY6", false],
    ["LY2", "LY9", false],
  ] as const) {
    for (const interval of [3, 5, 6, 8]) {
      const route = await trip(nav, findPlace(from)!, findPlace(to)!, bike, interval);
      expect(route.distance).toBeGreaterThan(5);
    }
  }
}, 30000);

test("the promenade, pool and concert hall have solid supports and open passages", () => {
  const scene = navigation();
  const walk = (p: { x: number; z: number }) => scene.walk(p.x, p.z);
  for (const p of promenade.slice(1)) expect(walk(p)).toBe(false);
  const wing = exchange[exchange.length - 1]!;
  expect(walk(local(wing.base, wing.width / 2 + 3.32, 10.98))).toBe(false);
  for (const side of [-1, 1]) {
    expect(walk(local(poolEntrance, 13.14 + side * 4.8, 4.23))).toBe(false);
    const arc = offset(concert, 0, side * 12.26 - 1, side < 0 ? Math.PI : 0);
    expect(walk(local(arc, 0, 2.17))).toBe(true);
    expect(walk(local(arc, 1.36, 2.17))).toBe(false);
    expect(walk(local(ly3, side * 20.8, 30.9))).toBe(false);
  }
  for (const pier of concertPiers) expect(walk(pier)).toBe(false);
  const pool = local(poolEntrance, 13.15, 4.23);
  expect(walk(pool)).toBe(true);
  expect(scene.landing(pool.x, pool.z, 22)).toBe(false);
});
