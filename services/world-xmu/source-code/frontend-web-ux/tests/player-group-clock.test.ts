import { expect, test } from "bun:test";
import { playDelay } from "../src/pages/home/group-prompt";

test("only time actually in play counts once, even across repeated pause notifications", () => {
  let t = 0,
    due = 0,
    fired = 0,
    tick: (() => void) | undefined;
  const timers = {
    now: () => t,
    set: (fn: () => void, ms: number) => {
      tick = fn;
      due = t + ms;
      return 1;
    },
    clear: () => {
      tick = undefined;
    },
  };
  const sync = playDelay(() => {
    fired++;
  }, timers);
  sync(false);
  t = 60000;
  sync(true);
  t += 9000;
  sync(true);
  sync(false);
  t += 30000;
  expect(tick).toBeUndefined();
  sync(true);
  t += 11000;
  expect(fired).toBe(0);
  expect(due).toBeGreaterThan(t);
  t = due;
  tick!();
  expect(fired).toBe(1);
  sync(false);
  sync(true);
  expect(fired).toBe(1);
  expect(due).toBe(t);
});
