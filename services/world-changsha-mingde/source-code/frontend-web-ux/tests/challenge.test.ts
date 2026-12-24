import { expect, test } from "bun:test";
import { course, eastRun, limit } from "../src/challenge";
import { allowed, initial, move } from "../src/navigation";

function scores() {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (id: string) => values.get(id) ?? null,
    setItem: (id: string, value: string) => {
      values.set(id, value);
    },
  };
}
function complete(run: ReturnType<typeof eastRun>, duration: number) {
  run.start(0);
  course.forEach(({ x, z }, i) =>
    run.step({ ...initial(), x, z }, true, true, (duration * (i + 1)) / course.length),
  );
}
test("each gate-to-clock leg stays on walkable paving, including the turn around the sculpture", () => {
  for (const sprint of [false, true]) {
    const run = eastRun();
    run.start(0);
    const st = initial();
    let now = 0;
    for (const [index, mark] of course.entries()) {
      const x = st.x,
        z = st.z;
      const distance = Math.hypot(mark.x - x, mark.z - z);
      st.yaw = Math.atan2(mark.x - x, z - mark.z);
      for (let d = 0; d <= distance; d += 0.2) {
        expect(
          allowed(x + ((mark.x - x) * d) / distance, z + ((mark.z - z) * d) / distance),
        ).toBeTrue();
      }
      while (run.passed === index && now < limit) {
        move(st, 0.05, 1, 0, 0, sprint);
        now += 50;
        run.step(st, true, true, now);
      }
      expect(run.passed).toBe(index + 1);
    }
    expect(run.phase).toBe("won");
    expect(run.elapsed).toBeLessThan(limit / 2);
  }
});

test("timing out while still cannot set a best and retry always starts at the first step", () => {
  const store = scores(),
    run = eastRun(store);
  run.start(700);
  const st = Object.freeze({ ...initial(), visited: ["gate"] });
  run.step({ ...st, ...course[2]! }, true, true, 1250);
  expect(run.passed).toBe(0);
  run.step({ ...st, ...course[0]! }, true, true, 3300);
  run.step({ ...st, ...course[0]! }, true, true, 6900);
  expect(run.passed).toBe(1);
  run.step(st, true, true, limit + 700);
  expect(run.phase).toBe("timeout");
  expect(run.elapsed).toBe(limit);
  expect(store.values.size).toBe(0);
  run.start(limit + 1300);
  expect(run.phase).toBe("running");
  expect(run.elapsed).toBe(0);
  expect(run.passed).toBe(0);
  expect(st.visited).toEqual(["gate"]);
});

test("pause and visibility changes freeze the race without awarding checkpoints in the background", () => {
  const run = eastRun(),
    st = initial();
  run.start(10);
  run.step(st, true, true, 410);
  run.step(st, true, false, 910);
  run.step({ ...st, ...course[0]! }, true, false, 120_000);
  expect(run.phase).toBe("paused");
  expect(run.passed).toBe(0);
  expect(run.elapsed).toBe(900);
  run.step(st, true, true, 121_000);
  run.step(st, true, true, 121_140);
  expect(run.elapsed).toBe(1040);
  run.step(st, true, false, 121_160);
  run.step(st, true, true, 173_000);
  expect(run.elapsed).toBe(1060);
});

test("teleport, guided travel, flight and manual cancellation reset the course without saving", () => {
  const store = scores(),
    run = eastRun(store);
  for (const [onFoot, pose] of [
    [false, initial()],
    [true, { ...initial(), altitude: 11, flying: true }],
    [true, { ...initial(), rise: 3.65 }],
  ] as const) {
    run.start(0);
    run.step({ ...initial(), ...course[0]! }, true, true, 3500);
    run.step(pose, onFoot, false, 3600);
    expect(run.phase).toBe("idle");
    expect(run.elapsed).toBe(0);
    expect(run.passed).toBe(0);
  }
  run.start(4);
  run.stop();
  expect(run.phase).toBe("idle");
  expect(store.values.size).toBe(0);
});

test("only a faster complete run replaces the previous personal best across page loads", () => {
  const store = scores(),
    a = eastRun(store);
  complete(a, 18726);
  expect(a.record).toBeTrue();
  expect(a.best).toBe(18730);
  expect(store.values.size).toBe(1);
  const b = eastRun(store);
  complete(b, 20150);
  expect(b.best).toBe(18730);
  expect(b.record).toBeFalse();
  complete(b, 12775);
  expect(b.best).toBe(12780);
  expect(b.record).toBeTrue();
  complete(a, 14000);
  expect(a.best).toBe(12780);
  expect(a.record).toBeFalse();
  complete(b, limit);
  expect(b.phase).toBe("timeout");
  expect(b.best).toBe(12780);
});
test("a malformed or unavailable browser store still supports local play", () => {
  for (const bad of ["not-a-time", "-5", "0", String(limit + 1)]) {
    const run = eastRun({
      getItem: () => bad,
      setItem() {
        throw new Error("read-only");
      },
    });
    complete(run, 19980);
    expect(run.best).toBe(19980);
    complete(run, 21450);
    expect(run.best).toBe(19980);
  }
});
