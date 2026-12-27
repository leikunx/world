import { expect, test } from "bun:test";
import { Scene } from "three";
import { isSaveData } from "../../backend-service/save";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { along, schools } from "../src/pages/home/public-places";
import { openWing } from "../src/pages/home/teaching-halls";

const school = schools.find((s) => s.key === "b382462")!;
const aisle = 2 + (school.width / 2 - 2.22) / 4;
const [x, z] = along(school, aisle, -6.3);

function withClassroom() {
  const game = new Game();
  const campus = new Campus(new Scene(), game, false);
  campus.sign = () => {};
  openWing(campus, school);
  return game;
}

test("room 203 keeps the chosen walking camera and pose across a v1 reload", () => {
  const game = withClassroom();
  const yaw = -school.yaw + 0.28;
  expect(game.teleport({ x, z }, yaw, -0.1, 2)).toBe(true);
  game.visited = new Set([0, 2, 11, 18]);
  const legacy = game.snapshot();
  game.changeView();
  const save = JSON.parse(JSON.stringify(game.snapshot()));
  expect(isSaveData(save)).toBe(true);
  expect(save).toEqual({ ...legacy, roomView: true });

  const reloaded = withClassroom();
  reloaded.restore(save);
  expect(reloaded.walks?.roomAt(x, z, reloaded.height)?.code).toBe("203");
  expect(reloaded.footSupport?.floor).toBe(2);
  expect(reloaded.roomView).toBe(true);
  expect(reloaded.snapshot()).toEqual(save);

  reloaded.changeView();
  expect(reloaded.snapshot()).toEqual(legacy);
  reloaded.restore(legacy);
  expect(reloaded.roomView).toBe(false);
  expect(reloaded.footSupport?.floor).toBe(2);

  const withoutFloor = new Game();
  withoutFloor.restore(save);
  expect(withoutFloor.roomView).toBe(false);
  expect(withoutFloor.snapshot().walkLevel).toBeUndefined();
});

test("the optional walking camera flag accepts eye view only in a walking save", () => {
  const save = new Game().snapshot();
  expect(isSaveData(save)).toBe(true);
  expect(isSaveData({ ...save, roomView: true })).toBe(true);
  for (const roomView of [false, "true", 1, null, {}])
    expect(isSaveData({ ...save, roomView })).toBe(false);
  for (const mode of [
    { driving: true, hoodView: true },
    { biking: true, firstPerson: true },
    { boating: true, firstPerson: true },
    { flightY: 40, firstPerson: true },
    { rooftop: true },
    { onOverpass: true, bridgeId: 1 },
  ]) {
    expect(isSaveData({ ...save, ...mode })).toBe(true);
    expect(isSaveData({ ...save, ...mode, roomView: true })).toBe(false);
  }
});

test("temporary camera clearance, seats and outings do not write a walking camera", () => {
  const game = withClassroom();
  expect(game.teleport({ x, z }, -school.yaw, 0, 2)).toBe(true);
  game.closeCamera = true;
  expect(game.snapshot().roomView).toBeUndefined();
  game.changeView();
  expect(game.roomView).toBe(true);

  game.passengerY = game.height + 1;
  expect(game.snapshot().roomView).toBeUndefined();
  game.passengerY = undefined;
  game.occupy({ x, z, y: game.height, yaw: 0 }, 0, 0);
  expect(game.seated).toBe(true);
  expect(game.snapshot().roomView).toBeUndefined();
  game.standUp();

  const resume = game.suspendTrip();
  expect(game.teleport({ x, z }, -school.yaw, 0, 2)).toBe(true);
  game.changeView();
  expect(game.roomView).toBe(true);
  expect(game.snapshot().roomView).toBeUndefined();
  resume();
});

test("returning from a passenger outing restores the walking camera and its save", () => {
  const game = withClassroom();
  expect(game.teleport({ x, z }, -school.yaw, -0.1, 2)).toBe(true);
  game.changeView();
  const before = game.snapshot();
  expect(before.roomView).toBe(true);

  const returnToStart = game.suspendTrip();
  game.passengerY = 4;
  game.view += 0.8;
  expect(game.roomView).toBe(false);
  expect(game.snapshot().roomView).toBeUndefined();

  returnToStart();
  expect(game.passengerY).toBeUndefined();
  expect(game.roomView).toBe(true);
  const after = game.snapshot();
  expect(isSaveData(after)).toBe(true);
  expect(after).toEqual(before);
});
