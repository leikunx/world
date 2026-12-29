import { expect, test } from "bun:test";
import { CheckpointRun } from "../src/checkpoints";

const first = { x: -5, z: 2 };
const last = { x: 3, z: 10 };
const course = { gates: Object.freeze([first, last]), seconds: 12, radius: 2.5 };

test("only the next gate counts, including its boundary", () => {
  const run = new CheckpointRun(20, course);
  expect(run.index).toBe(0);
  expect(run.active).toBe(true);
  expect(run.advance(last, 21)).toBeUndefined();
  expect(run.advance({ x: -3.5, z: 4.001 }, 22)).toBeUndefined();
  expect(run.advance({ x: -3.5, z: 4 }, 23)).toBe("pass");
  expect(run.index).toBe(1);
  expect(run.advance(first, 24)).toBeUndefined();
  expect(run.advance(last, 25)).toBe("finish");
  expect(run.active).toBe(false);
  expect(run.index).toBe(2);
  expect(run.elapsed(800)).toBe(0.005);
  expect(run.advance(last, 15000)).toBeUndefined();
});

test("pause and resume are idempotent and ignore earlier timestamps", () => {
  const run = new CheckpointRun(500, course);
  expect(run.elapsed(470)).toBe(0);
  run.pause(490);
  expect(run.active).toBe(false);
  expect(run.elapsed(1000)).toBe(0);
  run.resume(1200);
  run.resume(1500);
  run.pause(3200);
  run.pause(3900);
  expect(run.elapsed(30000)).toBe(2);
  expect(run.advance(first, 30000)).toBeUndefined();
  expect(run.index).toBe(0);
  run.resume(31000);
  expect(run.elapsed(30800)).toBe(2);
  expect(run.advance(first, 31125)).toBe("pass");
  expect(run.elapsed(31125)).toBe(2.125);
});

test("the deadline beats arrival and freezes the actual elapsed time", () => {
  const run = new CheckpointRun(1000, course);
  expect(run.advance(first, 12999.5)).toBe("pass");
  expect(run.advance(last, 13000)).toBe("expired");
  expect(run.index).toBe(1);
  expect(run.active).toBe(false);
  expect(run.advance(last, 14000)).toBeUndefined();
  expect(run.elapsed(14000)).toBe(12);
  const late = new CheckpointRun(0, course);
  expect(late.advance(last, 13250)).toBe("expired");
  expect(late.elapsed(40000)).toBe(13.25);
});

test("each attempt uses its own route, radius, limit and clock", () => {
  const other = { gates: [last], seconds: 3, radius: 0 };
  const race = new CheckpointRun(0, course);
  const retry = new CheckpointRun(0, other);
  race.pause(200);
  expect(retry.advance({ ...last, x: 3.01 }, 1500)).toBeUndefined();
  expect(retry.advance(last, 2999)).toBe("finish");
  retry.resume(3000);
  expect(retry.advance(last, 4000)).toBeUndefined();
  expect(retry.index).toBe(1);
  expect(new CheckpointRun(0, other).advance(last, 3000)).toBe("expired");
  expect(race.index).toBe(0);
  expect(race.active).toBe(false);
  expect(race.elapsed(6000)).toBe(0.2);
});

test("the countdown rounds up and schedules the next second from the current clock", () => {
  const run = new CheckpointRun(500, course);
  expect(run.countdown(500)).toEqual({ seconds: 12, delayMs: 1000 });
  expect(run.countdown(515.625)).toEqual({ seconds: 12, delayMs: 987.375 });
  expect(run.countdown(750)).toEqual({ seconds: 12, delayMs: 753 });
  expect(run.countdown(1499.5)).toEqual({ seconds: 12, delayMs: 16 });
  expect(run.countdown(1500)).toEqual({ seconds: 11, delayMs: 1000 });
  expect(run.countdown(1501)).toEqual({ seconds: 11, delayMs: 1000 });
  expect(run.countdown(1625)).toEqual({ seconds: 11, delayMs: 878 });
  expect(run.countdown(12375)).toEqual({ seconds: 1, delayMs: 128 });
});

test("a paused display stays fixed until active time advances again", () => {
  const run = new CheckpointRun(0, { ...course, seconds: 3.5 });
  run.pause(250);
  expect(run.countdown(9000)).toEqual({ seconds: 4, delayMs: 253 });
  run.resume(9000);
  expect(run.countdown(9000)).toEqual({ seconds: 4, delayMs: 253 });
  expect(run.advance(first, 9250)).toBe("pass");
  expect(run.countdown(9250)).toEqual({ seconds: 3, delayMs: 1000 });
});

test("reading an expired countdown leaves the deadline decision to the run", () => {
  const run = new CheckpointRun(100, course);
  expect(run.countdown(12099.5)).toEqual({ seconds: 1, delayMs: 16 });
  expect(run.countdown(12100)).toBeUndefined();
  expect(run.countdown(12400)).toBeUndefined();
  expect(run.active).toBe(true);
  expect(run.advance(first, 12400)).toBe("expired");
  expect(run.index).toBe(0);
  expect(run.elapsed(12500)).toBe(12.3);
});
