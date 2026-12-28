import { expect, test } from "bun:test";
import { createHaiyunLap } from "../src/pages/home/haiyun-lap";
import { sportsPoint } from "../src/pages/home/haiyun-sports-grade";

type Point = { x: number; z: number };

function point(u: number, v: number) {
  const [x, z] = sportsPoint(u, v);
  return { x, z };
}

const reviewerStart = { x: 1307.47, z: -602.84 };
const farBend = Array.from({ length: 7 }, (_, step) => {
  const angle = (Math.PI * step) / 6;
  return point(42.23 - 29.1 * Math.cos(angle), 284.35 + 29.1 * Math.sin(angle));
});
const nearBend = Array.from({ length: 7 }, (_, step) => {
  const angle = (Math.PI * step) / 6;
  return point(42.23 + 29.1 * Math.cos(angle), 214.45 - 29.1 * Math.sin(angle));
});

function walker(start = reviewerStart) {
  const player = { ...start, yaw: 0 };
  const game = {
    player,
    walkingOnGround: true,
    falling: false,
    underground: false,
    onOverpass: false,
    relocations: 0,
  };
  const lap = createHaiyunLap(game);
  let now = 1000;

  function wait(ms: number) {
    now += ms;
    lap.update(now);
  }

  function move({ x, z }: Point, msPerMetre = 125) {
    const startX = player.x;
    const startZ = player.z;
    const metres = Math.hypot(x - startX, z - startZ);
    const steps = Math.ceil(metres / 0.5);
    for (let step = 1; step <= steps; step++) {
      player.x = startX + ((x - startX) * step) / steps;
      player.z = startZ + ((z - startZ) * step) / steps;
      wait((metres * msPerMetre) / steps);
    }
  }

  return { game, lap, move, wait, start: () => lap.start(now) };
}

test("both bends and a forward crossing of the selected line complete a lap", () => {
  const { lap, move, wait, start } = walker();
  expect(lap.canStart()).toBe(true);
  expect(start()).toBe(true);
  expect(start()).toBe(false);
  wait(2000);
  expect(lap.elapsedMs).toBe(2000);
  for (const target of [...farBend, ...nearBend, point(14.5, 221)]) move(target);
  expect(lap.phase).toBe("running");
  expect(lap.progress).toBeGreaterThan(0.99);
  const before = lap.elapsedMs;
  move(point(14.5, 222.7));
  expect(lap.phase).toBe("complete");
  expect(lap.progress).toBe(1);
  expect(lap.result?.deltaMs).toBeUndefined();
  expect(lap.result?.elapsedMs).toBeGreaterThan(before);
  expect(lap.result?.elapsedMs).toBeLessThan(before + 1.7 * 125);
});

test("another line and either direction work, with a delta from the previous valid time", () => {
  const chosenLine = point(71.33, 250);
  const { lap, move, start } = walker(chosenLine);
  expect(start()).toBe(true);
  for (const target of [...nearBend, ...farBend, point(71.33, 249)]) move(target, 200);
  expect(lap.phase).toBe("complete");
  const first = lap.result;
  move(chosenLine);
  expect(start()).toBe(true);
  expect(lap.result).toBe(first);
  for (const target of [...farBend].reverse()) move(target);
  for (const target of [...nearBend].reverse()) move(target);
  move(point(71.33, 251));
  expect(lap.phase).toBe("complete");
  const second = lap.result;
  expect(second?.deltaMs).toBeDefined();
  expect(second!.deltaMs).toBeCloseTo(second!.elapsedMs - first!.elapsedMs);
  expect(second!.deltaMs).toBeLessThan(0);
});

test("short oscillations, a partial return and a cancel never record a lap", () => {
  const { lap, move, start } = walker();
  expect(start()).toBe(true);
  for (let i = 0; i < 4; i++) {
    move(point(16.35, 223));
    move(point(16.35, 221));
  }
  expect(lap.phase).toBe("running");
  expect(lap.result).toBeUndefined();
  move(point(16.35, 236));
  move(point(16.35, 234)); // Allow a small change of course.
  expect(lap.phase).toBe("running");
  move(point(16.35, 228));
  expect(lap.reason).toBe("backtrack");
  expect(lap.result).toBeUndefined();
  expect(start()).toBe(true);
  lap.cancel();
  expect(lap.phase).toBe("idle");
  expect(lap.progress).toBe(0);
});

test("grass, pavement outside the ring and vehicle travel cannot count", () => {
  const { lap, game, move, wait, start } = walker();
  expect(start()).toBe(true);
  move(point(42.23, 221.87));
  expect(lap.phase).toBe("invalid");
  expect(lap.reason).toBe("off-track");
  expect(start()).toBe(false);
  Object.assign(game.player, point(82, 222));
  expect(lap.canStart()).toBe(false);

  Object.assign(game.player, reviewerStart);
  game.walkingOnGround = false;
  expect(start()).toBe(false);
  game.walkingOnGround = true;
  expect(start()).toBe(true);
  game.walkingOnGround = false;
  wait(100);
  expect(lap.reason).toBe("vehicle");
  expect(lap.result).toBeUndefined();
});

test("a walk-to relocation or an unsampled jump cannot advance a lap", () => {
  const { lap, game, wait, start } = walker();
  expect(start()).toBe(true);
  game.relocations++;
  wait(17);
  expect(lap.reason).toBe("relocated");
  expect(start()).toBe(true);
  Object.assign(game.player, point(16.35, 232));
  wait(17);
  expect(lap.reason).toBe("relocated");
  expect(lap.result).toBeUndefined();
});
