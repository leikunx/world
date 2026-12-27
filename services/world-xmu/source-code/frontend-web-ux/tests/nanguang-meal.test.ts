import { expect, test } from "bun:test";
import { Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { nanguangRooms } from "../src/pages/home/nanguang-dining";
import { createNanguangMealSession } from "../src/pages/home/nanguang-meal";
import { canteen } from "../src/pages/home/nanguang-plan";
import { createNanguangSeating, nanguangChairs } from "../src/pages/home/nanguang-seat";
import { nanguangStations } from "../src/pages/home/nanguang-stations";

const candidates = nanguangStations.filter(({ id }) => id === "1-canteen" || id === "2-noodles");

for (const station of candidates) {
  test(`the ${station.name} meal proceeds through the existing floor's window and seat`, () => {
    const session = createNanguangMealSession();
    const { floor, id, order, collect } = station;
    const orderSpot = { ...order, floor };
    const collectSpot = { ...collect, floor };
    const otherFloor = floor === 1 ? 2 : 1;
    const otherStation = nanguangStations.find(
      (entry) => entry.id !== id && entry.floor === floor,
    )!;

    expect(session.order(id, undefined)).toBe(false);
    expect(session.order(id, collectSpot)).toBe(false);
    expect(session.order(id, { ...order, floor: otherFloor })).toBe(false);
    expect(session.order(id, orderSpot)).toBe(true);
    expect(session.order(otherStation.id, orderSpot)).toBe(false);
    expect(session.meal).toEqual({ station, stage: "ordered" });
    expect(session.collect(orderSpot)).toBe(false);
    expect(session.collect({ ...otherStation.collect, floor })).toBe(false);
    expect(session.collect({ ...collect, floor: otherFloor })).toBe(false);
    expect(session.sit(floor)).toBe(false);
    expect(session.collect(collectSpot)).toBe(true);
    expect(session.collect(collectSpot)).toBe(false);
    expect(session.meal?.stage).toBe("carrying");
    expect(session.dine()).toBe(false);
    expect(session.sit(otherFloor)).toBe(false);
    expect(session.sit(floor)).toBe(true);
    expect(session.stand()).toBe(true);
    expect(session.meal?.stage).toBe("carrying");
    expect(session.sit(floor)).toBe(true);
    expect(session.dine()).toBe(true);
    expect(session.dine()).toBe(false);
    expect(session.stand()).toBe(true);
    expect(session.meal?.stage).toBe("finished");
    expect(session.order(otherStation.id, orderSpot)).toBe(true);
    expect(session.meal).toEqual({ station: otherStation, stage: "ordered" });
    session.reset();
    expect(session.meal).toBeUndefined();
    expect(session.collect(collectSpot)).toBe(false);
  });
}

test("the usable menus contain only the six modeled station categories", () => {
  expect(nanguangStations.filter((entry) => entry.floor === 1).map((entry) => entry.name)).toEqual([
    "早点",
    "大众菜",
    "糕点",
  ]);
  expect(nanguangStations.filter((entry) => entry.floor === 2).map((entry) => entry.name)).toEqual([
    "热菜",
    "面食",
    "汤品",
  ]);
});

test("the modeled window and window-side aisle are walkable with the same table collision on each floor", () => {
  const game = new Game();
  const campus = new Campus(new Scene(), game, false);
  campus.place(canteen.x, canteen.z, canteen.yaw);
  campus.base = canteen.base;
  nanguangRooms(campus, 2.1);
  const seats = createNanguangSeating(game);

  for (const station of candidates) {
    const { floor, order, collect } = station;
    const orderPoint = campus.project(order.u, order.v);
    const collectPoint = campus.project(collect.u, collect.v);
    const chair = nanguangChairs.find((entry) => entry.floor === floor)!;
    const route = [orderPoint, collectPoint, campus.project(-7.78, collect.v), chair.approach];
    expect(game.teleport(orderPoint, -canteen.yaw, 0, floor)).toBe(true);
    const blocked: { x: number; z: number }[] = [];
    for (let i = 1; i < route.length; i++) {
      const from = route[i - 1]!;
      const to = route[i]!;
      const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.15);
      for (let step = 0; step <= steps; step++) {
        const x = from.x + ((to.x - from.x) * step) / steps;
        const z = from.z + ((to.z - from.z) * step) / steps;
        if (!game.clearFootstep(x, z)) blocked.push({ x, z });
      }
    }
    expect(blocked).toEqual([]);
    expect(game.clearFootstep(chair.table.x, chair.table.z)).toBe(false);
    expect(game.teleport(chair.approach, 0.5, -0.2, floor)).toBe(true);
    const standing = game.snapshot();
    expect(seats.enter()).toBe(true);
    expect(game.snapshot()).toEqual(standing);
    expect(seats.leave()).toBe(true);
    expect(game.footSupport?.floor).toBe(floor);
  }
});
