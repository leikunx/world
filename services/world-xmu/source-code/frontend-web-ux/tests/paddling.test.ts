import { expect, test } from "bun:test";
import { waterCentre } from "@libraries/xmu-multiplayer/protocol";
import { around } from "../../backend-service/social-sites";
import { Game } from "../src/pages/home/game";
import { locationOf } from "../src/pages/home/campus-link";
import { StampBook } from "../src/pages/home/stamp-book";
import { needsDockModel, viewpointName } from "../src/pages/home/opening-route";
import { map, span } from "../src/pages/home/geography";
import { trainingTour } from "../src/pages/home/training-tour";
import { walkFromScene } from "../src/pages/home/scene-guide";
import { paddleLaunch } from "../src/pages/home/training-dock";

function passport(check: (read: () => StampBook) => void) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  let stored = JSON.stringify({ paddle: "kayak", marks: [{ site: waterCentre, at: "invalid" }] });
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: () => stored,
      setItem: (_: string, saved: string) => (stored = saved),
    },
  });
  try {
    check(() => new StampBook());
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
}

function world(book: StampBook) {
  const game = new Game();
  game.waterPass = book;
  for (const [, outline] of map.water)
    game.obstacles.push({ ...span(outline), height: 0.01, outline });
  return game;
}
function move(game: Game, count: number, forward: number, sprint = false) {
  for (let i = 0; i < count; i++) game.tick(1 / 60, 0, forward, sprint, false);
}

test("a visit, malformed passport and saved boat position do not award a training stamp", () => {
  passport((read) => {
    const book = read();
    const game = world(book);
    expect(book.paddle).toBeUndefined();
    expect(game.walkTo(paddleLaunch, paddleLaunch.yaw)).toBe(true);
    expect(
      around({ ...game.player, y: game.height }).some(({ site }) => site.key === waterCentre),
    ).toBe(true);
    expect(book.selectPaddle("kayak")).toBe(false);
    move(game, 90, 1);
    expect(game.boating).toBe(true);
    const saved = game.snapshot();
    book.add({ site: waterCentre, at: 10, together: false });
    expect(book.selectPaddle("kayak")).toBe(true);
    expect(locationOf(game)).toMatchObject({ mode: "boat", paddle: "kayak" });
    expect(game.snapshot()).toEqual(saved);
    const visitor = world(new StampBook());
    visitor.waterPass = undefined;
    visitor.restore(saved);
    expect(visitor.boating).toBe(true);
    expect(visitor.paddle).toBeUndefined();
    expect(locationOf(visitor)).not.toHaveProperty("paddle");
  });
});

test("training tour keeps the old photo route and starts the final walk at the open lane", () => {
  for (const scene of [trainingTour.id, trainingTour.name])
    expect(needsDockModel(new URLSearchParams({ scene }))).toBe(true);
  expect(needsDockModel(new URLSearchParams({ scene: "swans" }))).toBe(false);
  expect(viewpointName(new URLSearchParams({ place: "水上运动中心" }))).toBe("情人谷水上训练基地");
  const [point, yaw] = walkFromScene(trainingTour, 2);
  expect(point).toMatchObject({ x: paddleLaunch.x, z: paddleLaunch.z });
  expect(yaw).toBeCloseTo(paddleLaunch.yaw, 6);
});

for (const [id, speed, sprint] of [
  ["kayak", 3.45, 5.9],
  ["sup", 2.15, 3.8],
] as const) {
  test(id + " boards, accelerates, restores, borrows equal trial equipment and disembarks", () => {
    passport((read) => {
      const book = read();
      book.merge([{ site: waterCentre, at: 10, together: true }]);
      expect(book.selectPaddle(id)).toBe(true);
      const game = world(read());
      expect(game.walkTo(paddleLaunch, paddleLaunch.yaw)).toBe(true);
      expect(game.paddle).toBeUndefined();
      move(game, 90, 1);
      expect(game.paddle).toBe(id);
      expect(game.speed).toBeCloseTo(speed, 5);
      move(game, 60, 1, true);
      expect(game.speed).toBeCloseTo(sprint, 5);
      expect(
        Math.hypot(game.player.x - paddleLaunch.x, game.player.z - paddleLaunch.z),
      ).toBeGreaterThan(7);
      game.changeView();
      const state = game.snapshot();
      const stored = read();
      const copy = world(stored);
      copy.restore(state);
      expect(copy.snapshot()).toEqual(state);
      expect(copy.paddle).toBe(id);
      const resume = copy.suspendTrip();
      copy.restore(state);
      expect(copy.boating).toBe(true);
      expect(copy.paddle).toBeUndefined();
      move(copy, 45, 1, true);
      expect(copy.speed).toBeCloseTo(15, 5);
      resume();
      expect(copy.paddle).toBe(id);
      expect(copy.snapshot()).toEqual(state);
      const other = id === "sup" ? "kayak" : "sup";
      expect(stored.selectPaddle(other)).toBe(true);
      expect(locationOf(copy).paddle).toBe(other);
      expect(stored.selectPaddle()).toBe(true);
      expect(locationOf(copy)).not.toHaveProperty("paddle");
      expect(read().paddle).toBeUndefined();
      stored.selectPaddle(id);
      copy.changeView();
      for (let i = 0; i < 360 && copy.boating; i++) move(copy, 1, -1, true);
      expect(copy.walkingOnGround).toBe(true);
      expect(copy.paddle).toBeUndefined();
      expect(locationOf(copy).mode).toBe("foot");
      expect(read().paddle).toBe(id);
    });
  });
}
