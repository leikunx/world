import { expect, test } from "bun:test";
import { motion, validMotion } from "@libraries/xmu-multiplayer/protocol";
import { carEditions, isSaveData } from "../../backend-service/save";
import { locationOf } from "../src/pages/home/campus-link";
import { cars, nearbyCar, peerCar } from "../src/pages/home/cars";
import { Game } from "../src/pages/home/game";

// These numbers travel over the wire. Sorting the catalogue must never renumber them.
const editions = [
  "astrag",
  "orielle",
  "lyric",
  "kestrel",
  "coralle",
  "auric",
  "gale",
  "rift",
  "zenit",
  "tidal",
  "firecrest",
  "pulsar",
  "alba",
  "sunbay",
  "cove",
  "siren",
  "swift",
  "mist",
  "meridian",
  "nacre",
  "celadon",
  "cedar",
  "arcadia",
  "solis",
] as const;

test("direct selection adds 24 unique editions without changing the two original shortcuts", () => {
  expect(carEditions).toEqual(editions);
  expect(new Set(Object.values(cars).map(({ label }) => label)).size).toBe(26);
  expect(Object.keys(cars).sort()).toEqual(["gt3", "electric", ...editions].sort());
  expect(cars.gt3.next).toBe("electric");
  expect(cars.electric.next).toBe("gt3");
  for (const car of Object.values(cars)) expect(cars[car.next]).toBeDefined();
});

test("all editions survive v1, a real drive, hood view, a second reload and a safe exit", () => {
  const start = new Game().snapshot();
  for (const carModel of ["gt3", "electric", ...editions] as const) {
    const g = new Game();
    const parked = { ...start, carModel, visited: [0, 2] };
    expect(isSaveData(parked)).toBe(true);
    g.restore(parked);
    expect(nearbyCar(g)).toBe(carModel);
    expect(g.car).toEqual(start.car);
    expect(g.interact()).toBe("");
    expect(g.driving).toBe(true);
    const tick = (frames: number, steer: number, throttle: number, brake = false) => {
      for (let i = 0; i < frames; i++) g.tick(1 / 60, steer, throttle, false, brake);
    };
    tick(60, 0, 1);
    expect(g.speed).toBeGreaterThan(1);
    expect(g.interact()).toBe("请先刹车停稳");
    expect(Math.hypot(g.car.x - start.car.x, g.car.z - start.car.z)).toBeGreaterThan(2);
    const before = g.car.yaw;
    tick(10, 1, 1);
    const bend = g.car.yaw - before;
    tick(22, -1, 0);
    expect((g.car.yaw - before - bend) * bend).toBeLessThan(0);
    tick(60, 0, 0, true);
    expect(g.speed).toBe(0);
    tick(30, 0, -1);
    expect(g.speed).toBeLessThan(-1);
    tick(60, 0, 0, true);
    g.hoodView = true;
    const driving = g.snapshot();
    expect(isSaveData(driving)).toBe(true);
    const loaded = new Game();
    loaded.restore(driving);
    expect(loaded.carModel).toBe(carModel);
    expect(loaded.driving && loaded.hoodView).toBe(true);
    expect(loaded.car).toEqual(driving.car);
    expect(loaded.speed).toBe(0);
    expect(loaded.snapshot().visited).toEqual(parked.visited);
    expect(loaded.interact()).toBe("");
    expect(loaded.driving).toBe(false);
    expect(loaded.canEnter).toBe(true);
  }
  for (const carModel of ["__proto__", "constructor", "", -1, 24, ["rift"], null])
    expect(isSaveData({ ...start, carModel })).toBe(false);
});

test("only driving broadcasts a validated edition, old peers keep their original boolean", () => {
  const g = new Game();
  for (const id of ["gt3", "electric", ...editions] as const) {
    g.carModel = id;
    expect(locationOf(g).edition).toBeUndefined();
    g.interact();
    const pose = locationOf(g);
    expect(validMotion(pose)).toBe(true);
    expect(pose.electric).toBe(id === "electric");
    const legacy = id === "gt3" || id === "electric";
    expect(pose.edition).toBe(legacy ? undefined : editions.indexOf(id) + 1);
    expect(peerCar(motion(pose))).toBe(id);
    g.interact();
  }
  const walk = locationOf(g);
  expect(validMotion({ ...walk, edition: 1 })).toBe(false);
  const car = { ...walk, mode: "car" as const };
  expect(validMotion({ ...car, edition: 1, electric: true })).toBe(false);
  for (const edition of [0, -1, 25, 1.1, NaN, Infinity, "1", null])
    expect(validMotion({ ...car, edition: edition as number })).toBe(false);
  expect(peerCar({ ...car, edition: 256 })).toBe("gt3");
});
