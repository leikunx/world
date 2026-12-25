import { expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { runInNewContext } from "node:vm";
import type { PlaySnapshot } from "../src/shared/telemetry";
import type { playtime } from "../src/pages/home/playtime";

const source = new Bun.Transpiler({ loader: "ts" }).transformSync(
  (await Bun.file(new URL("../src/pages/home/playtime.ts", import.meta.url)).text()).replace(
    "export function",
    "function",
  ),
);

function simulation(jitter = 0, denied = false) {
  let now = 0;
  let riding = false;
  let stored = "";
  const events: PlaySnapshot[] = [];
  let task: { at: number; run: () => void } | undefined;
  function open() {
    task = undefined;
    const create: typeof playtime = runInNewContext(source + "\nplaytime", {
      performance: { now: () => now },
      crypto: { randomUUID },
      Date: { now: () => now + 1_700_000_000_000 },
      Math: Object.assign(Object.create(Math), { random: () => jitter }),
      sessionStorage: {
        getItem: () => {
          if (denied) throw Error();
          return stored || null;
        },
        setItem: (_key: string, value: string) => {
          if (denied) throw Error();
          stored = value;
        },
      },
      setTimeout: (run: () => void, ms: number) => {
        expect(task).toBeUndefined();
        task = { at: now + ms, run };
        return 1;
      },
      clearTimeout: () => {
        task = undefined;
      },
    });
    return create(
      (event) => events.push(event),
      () => riding,
      now,
    );
  }
  function advance(seconds: number, late = false) {
    const target = now + seconds * 1000;
    while (task && task.at <= target) {
      now = late ? target : task.at;
      const run = task.run;
      task = undefined;
      run();
    }
    now = target;
  }
  return {
    events,
    open,
    advance,
    ride(value: boolean) {
      riding = value;
    },
    saved: () => stored,
  };
}

test("continuous travel needs exactly 13 timed checkpoints in hour one and six in hour two", () => {
  for (const jitter of [0, 0.95]) {
    const sim = simulation(jitter);
    sim.advance(50); // loading is outside the playable clock
    sim.ride(true);
    const clock = sim.open();
    clock.sync(true, false);
    sim.advance(3600);
    const targets = [0, 10, 30, 60, 120, 300, 600, 900, 1200, 1500, 1800, 2400, 3000, 3600];
    expect(sim.events).toHaveLength(14);
    expect(sim.events[0]?.state).toBe("start");
    expect(sim.events.map((e) => e.seconds)).toEqual(
      targets.map((t) => (t > 120 && t < 3600 ? t + Math.floor(jitter * 3) : t)),
    );
    sim.advance(3600);
    expect(sim.events).toHaveLength(20);
    expect(sim.events.at(-1)?.seconds).toBe(7200);
    expect(new Set(sim.events.map((e) => e.session)).size).toBe(1);
  }
});

test("inactive tabs, dialogs and WebGL pauses cannot accumulate time or double-flush", () => {
  const sim = simulation();
  const clock = sim.open();
  clock.sync(false, true);
  sim.advance(70);
  expect(sim.events).toHaveLength(0);
  clock.sync(true, false);
  sim.advance(7);
  clock.sync(false, true);
  clock.sync(false, true);
  sim.advance(200);
  clock.input();
  clock.sync(true, false);
  sim.advance(8);
  clock.sync(false, false);
  sim.advance(50);
  clock.sync(true, false);
  sim.advance(15);
  expect(sim.events.map((e) => [e.state, e.seconds])).toEqual([
    ["start", 0],
    ["hidden", 7],
    ["playing", 10],
    ["paused", 15],
    ["playing", 30],
  ]);
});

test("idle time is capped, resumes on input and expires after 30 minutes away", () => {
  const sim = simulation();
  const clock = sim.open();
  clock.sync(true, false);
  sim.advance(20);
  clock.input();
  sim.advance(500);
  expect(sim.events.at(-1)).toMatchObject({ state: "idle", seconds: 140 });
  clock.sync(false, true);
  clock.sync(true, false);
  sim.advance(200);
  expect(sim.events).toHaveLength(6);
  clock.input();
  sim.advance(12);
  clock.sync(false, true);
  expect(sim.events.at(-1)).toMatchObject({
    state: "hidden",
    seconds: 152,
    session: sim.events[0]?.session,
  });
  sim.advance(1800);
  clock.sync(true, false);
  expect(sim.events.at(-1)).toMatchObject({ state: "start", seconds: 0 });
  expect(sim.events.at(-1)?.session).not.toBe(sim.events[0]?.session);
});

test("reload preserves only the anonymous session and cumulative time, including fractions", () => {
  const sim = simulation();
  const clock = sim.open();
  clock.sync(true, false);
  sim.advance(23.5);
  clock.sync(false, true);
  expect(Object.keys(JSON.parse(sim.saved())).sort()).toEqual(["elapsed", "seen", "session"]);
  sim.advance(80);
  sim.open().sync(true, false);
  sim.advance(6.5);
  expect(sim.events.at(-1)).toMatchObject({
    state: "playing",
    seconds: 30,
    session: sim.events[0]?.session,
  });
  sim.advance(1801);
  sim.open().sync(true, false);
  expect(sim.events.at(-1)?.session).not.toBe(sim.events[0]?.session);
});

test("storage failure, throttled timers and rapid hiding never cause catch-up storms", () => {
  const sim = simulation(0, true);
  sim.ride(true);
  const clock = sim.open();
  clock.sync(true, false);
  sim.advance(607, true);
  expect(sim.events.map((e) => e.seconds)).toEqual([0, 607]);
  for (let i = 0; i < 100; i++) {
    sim.advance(0.1);
    clock.sync(false, true);
    clock.sync(true, false);
  }
  expect(sim.events).toHaveLength(3);
  sim.advance(283);
  expect(sim.events.at(-1)?.seconds).toBe(900);
});

test("a final hide after closing a dialog confirms recent play once", () => {
  const sim = simulation();
  const clock = sim.open();
  clock.sync(true, false);
  sim.advance(2);
  clock.sync(false, false);
  sim.advance(2);
  clock.sync(true, false);
  sim.advance(2);
  clock.sync(false, true);
  clock.sync(false, true);
  expect(sim.events.map((e) => [e.state, e.seconds])).toEqual([
    ["start", 0],
    ["paused", 2],
    ["hidden", 4],
  ]);
});

test("a tab restored while unavailable rechecks the session timeout when it actually opens", () => {
  const sim = simulation();
  const clock = sim.open();
  clock.sync(true, false);
  sim.advance(15);
  clock.sync(false, true);
  const restored = sim.open();
  restored.sync(false, true);
  sim.advance(1800);
  restored.sync(true, false);
  expect(sim.events.at(-1)?.seconds).toBe(0);
  expect(sim.events.at(-1)?.session).not.toBe(sim.events[0]?.session);
});

test("an automatic journey ending between checkpoints resets the idle deadline", () => {
  const sim = simulation();
  const clock = sim.open();
  clock.sync(true, false);
  sim.ride(true);
  sim.advance(410);
  sim.ride(false);
  clock.input();
  sim.advance(130);
  expect(sim.events.at(-1)).toMatchObject({ state: "idle", seconds: 530 });
});
