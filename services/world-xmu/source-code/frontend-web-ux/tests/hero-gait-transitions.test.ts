import { expect, test } from "bun:test";
import { Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { haiyunNeighbors } from "../src/pages/home/haiyun-neighbors";
import { heroGait, strideCadence } from "../src/pages/home/hero-gait";

test("an equal-speed reversal braces and shortens the stride without losing distance or cadence", () => {
  for (const hz of [24, 30, 60, 120]) {
    const dt = 1 / hz;
    const motion = heroGait();
    const speed = 8;
    const player = { x: 0, z: 0, yaw: 0 };
    let frame = motion.sample(player, dt, 20);
    for (let i = 0; i < hz; i++) {
      player.x -= speed * dt;
      frame = motion.sample(player, dt, 20);
    }
    expect(frame.strideScale).toBe(1);
    expect(frame.reversal).toBe(0);

    let reversal = 0,
      brake = 0,
      shortest = 1;
    for (let i = 0; i < hz; i++) {
      player.x += speed * dt;
      frame = motion.sample(player, dt, 20);
      reversal = Math.max(reversal, frame.reversal);
      brake = Math.max(brake, frame.brake);
      shortest = Math.min(shortest, frame.strideScale);
    }
    expect(reversal).toBeGreaterThan(0.95);
    expect(brake).toBeGreaterThan(0.55);
    expect(shortest).toBeLessThan(0.61);
    expect(frame.speed).toBeCloseTo(speed, 5);
    expect(frame.phase).toBeCloseTo(2 * strideCadence(speed), 6);
    expect(frame.turn).toBe(0);
    expect(frame.strideScale).toBeGreaterThan(0.99);

    // Stop during a contact pulse. It should decay instead of repeating as
    // the gait blend returns to idle at the same travel phase.
    for (let i = 0; i < hz / 2 && frame.impact < 0.15; i++) {
      player.x += speed * dt;
      frame = motion.sample(player, dt, 20);
    }
    const phase = frame.phase;
    const impact = frame.impact;
    expect(impact).toBeGreaterThanOrEqual(0.15);
    frame = motion.sample(player, dt, 20);
    expect(frame.impact).toBeLessThan(impact);
    brake = frame.brake;
    for (let i = 0; i < hz; i++) {
      frame = motion.sample(player, dt, 20);
      brake = Math.max(brake, frame.brake);
    }
    expect(brake).toBeGreaterThan(0.67);
    expect(frame.impact).toBeLessThan(0.001);
    expect(frame.phase).toBe(phase);
    expect(frame.weight).toBe(0);
    expect(frame.strideScale).toBeGreaterThan(0.99);
  }
});

test("the W16 walk reports opposite grade and short steps on the real three treads", () => {
  const moves = [
    [0, 0, false, 0.416],
    [0, 1, false, 0.633],
    [0, 0, false, 0.416],
    [0, -1, false, 0.917],
    [0, 0, false, 0.409],
    [-1, 0, true, 1.133],
    [1, 0, true, 1.032],
    [0, 0, false, 0.65],
  ] as const;
  for (const hz of [30, 60]) {
    const game = new Game();
    haiyunNeighbors(new Campus(new Scene(), game, false));
    game.walkTo({ x: 701.95, z: 408.67 }, 7.21);
    game.view = 12.569092653589816;
    game.pitch = -0.039999847412109435;
    const motion = heroGait();
    const dt = 1 / hz;
    const treads = new Set<number>();
    const relocations = game.relocations;
    let frame = motion.sample(game.player, dt, game.footSupport?.y ?? game.height);
    const stages = moves.map(([side, forward, sprint, duration]) => {
      let minGrade = 0,
        maxGrade = 0,
        minStride = 1,
        maxReversal = 0,
        maxBrake = 0;
      for (let i = 0; i < Math.round(duration * hz); i++) {
        game.tick(dt, side, forward, sprint, false);
        const support = game.footSupport;
        if (support?.deck.count) treads.add(support.y);
        frame = motion.sample(game.player, dt, support?.y ?? game.height);
        minGrade = Math.min(minGrade, frame.grade);
        maxGrade = Math.max(maxGrade, frame.grade);
        minStride = Math.min(minStride, frame.strideScale);
        maxReversal = Math.max(maxReversal, frame.reversal);
        maxBrake = Math.max(maxBrake, frame.brake);
      }
      return { minGrade, maxGrade, minStride, maxReversal, maxBrake, end: { ...frame } };
    });
    expect(treads.size).toBe(3);
    expect(game.relocations).toBe(relocations);
    expect(stages[1]!.maxGrade).toBeGreaterThan(0.35);
    expect(stages[1]!.minStride).toBeLessThan(0.91);
    expect(stages[2]!.end.grade).toBeLessThan(0.01);
    expect(stages[3]!.minGrade).toBeLessThan(-0.35);
    expect(stages[3]!.minStride).toBeLessThan(0.92);
    expect(stages[6]!.maxReversal).toBeGreaterThan(0.9);
    expect(stages[6]!.minStride).toBeLessThan(0.63);
    expect(stages[7]!.maxBrake).toBeGreaterThan(0.8);
    expect(stages[7]!.end.speed).toBe(0);
    expect(stages[7]!.end.weight).toBeLessThan(0.01);
    for (let i = 0; i < Math.ceil(hz / 4); i++) {
      game.tick(dt, 0, 0, false, false);
      frame = motion.sample(game.player, dt, game.footSupport?.y ?? game.height);
    }
    expect(frame.phase).toBe(stages[7]!.end.phase);
    expect(frame.weight).toBe(0);
  }
});

test("missing support and discontinuities do not generate stair pulses", () => {
  const motion = heroGait();
  const player = { x: 0, z: 0, yaw: 0 };
  const dt = 1 / 60;
  motion.sample(player, dt, 20);
  player.z -= 0.04;
  expect(motion.sample(player, dt).grade).toBe(0);
  player.z -= 0.04;
  expect(motion.sample(player, dt, 30).grade).toBe(0);
  player.z -= 0.04;
  expect(motion.sample(player, dt, 30.16).grade).toBeGreaterThan(0);
  expect(motion.sample(player, dt, 32)).toMatchObject({ phase: 0, grade: 0, strideScale: 1 });
  player.z -= 0.04;
  expect(motion.sample(player, dt, 32.16).grade).toBeGreaterThan(0);
  expect(motion.sample(player, 0.4, 31)).toMatchObject({ phase: 0, grade: 0, strideScale: 1 });
  expect(motion.sample(player, dt, 31.16).grade).toBe(0);
});
