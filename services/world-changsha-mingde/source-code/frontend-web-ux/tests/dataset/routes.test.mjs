import { test, expect } from "bun:test";
import { routes, simulate } from "./routes.mjs";
import { judge } from "./replay.mjs";
import { trails, trailTrip } from "../../src/trails";
import { edition, editionQuery, previousGround } from "../../src/edition";

test("each advertised walk has exactly the registered sequence and reversible stops", () => {
  expect(trails.map((t) => t.id)).toEqual(routes.map((r) => r.编号));
  expect(trailTrip("R00", false)).toBeUndefined();
  for (const [j, trip] of trails.entries()) {
    const route = routes[j];
    // A caption can split a straight leg (the title stone on R18
    // and R20), but every control must be visited in the same order.
    let next = 0;
    let distance = 0;
    for (const [i, [x, z]] of trip.path.entries()) {
      const q = route.路点[next];
      if (q && x === q[0] && z === q[1]) next++;
      else {
        expect(trip.stops.some(([at]) => at === i)).toBe(true);
        const [u, v] = route.路点[next - 1];
        const [a, b] = q;
        expect(Math.hypot(x - u, z - v) + Math.hypot(x - a, z - b)).toBeCloseTo(
          Math.hypot(u - a, v - b),
          8,
        );
      }
      if (i) distance += Math.hypot(x - trip.path[i - 1][0], z - trip.path[i - 1][1]);
    }
    expect(next).toBe(route.路点.length);
    expect(Math.abs(distance - route.里程米)).toBeLessThan(0.001);
    const forward = trailTrip(trip.id, false),
      back = trailTrip(trip.id, true);
    const stops = trip.stops;
    expect(stops.length).toBeGreaterThan(0);
    expect(forward.dest.looks.size).toBe(stops.length);
    for (const [i, ...look] of stops) {
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(trip.path.length);
      expect(forward.dest.looks.get(i)).toEqual(look);
      expect(back.dest.looks.get(trip.path.length - 1 - i)).toEqual(look);
    }
  }
});

for (const fps of [60, 30, 18, 10])
  test(
    "all trail legs and stops can be taken both ways at " + fps + " fps",
    () => {
      for (const route of routes)
        for (const back of [false, true]) {
          const result = simulate(route, back, 1 / fps);
          expect(result.count).toBeGreaterThan(0);
          expect(result.step).toBeLessThanOrEqual(0.08);
          expect(result.jump).toBeLessThanOrEqual(0.25);
          expect(result.drift).toBeLessThanOrEqual(0.04);
          expect(result.checkpoints.length).toBe(route.路点.length);
          const trip = trailTrip(route.编号, back);
          const captions = [...trip.dest.looks].sort((a, b) => a[0] - b[0]).map(([, s]) => s[2]);
          expect(result.events.slice(0, -2)).toEqual(captions);
          expect(result.events.at(-1)).toBe("已到达 · " + trip.dest.name);
        }
    },
    20000,
  );

test("replay rejects a jump from start to finish, non-walking modes and invalid clocks", () => {
  const r = routes[0];
  const a = [0, ...r.起点, 0, 1, 0, r.标高与楼层偏移米[0][0], "guided", "gate", ""];
  const b = [21000, ...r.终点, 0, 1, 0, r.标高与楼层偏移米.at(-1)[0], "walk", "garden", ""];
  const run = (samples) => judge(r, false, { samples, ms: 30000, visible: true, errors: [] });
  expect(run([a, b]).pass).toBe(false);
  expect(run([]).pass).toBe(false);
  expect(() => run([b, a])).toThrow("time");
  expect(() => run([a.with(7, "fly")])).toThrow("travel");
  expect(() => run([a.with(1, NaN)])).toThrow("telemetry");
});

test("the destination must survive a real reload on the same floor without a launch override", () => {
  const r = routes[1];
  const [x, z] = r.终点;
  const [height, rise] = r.标高与楼层偏移米.at(-1);
  const end = [18000, x, z, 0, 2, rise, height - rise, "walk", "classroom", "west"];
  const check = (resume) =>
    judge(r, false, { samples: [end], ms: 18000, visible: true, errors: [], resume }).restored;
  const here = {
    type: "reload",
    url: "/?view=first&prefetch=0" + editionQuery,
    mode: "walk",
    position: [x, z, 0],
    level: 2,
    rise,
    surface: height - rise,
  };
  expect(check(here)).toBe(true);
  expect(check(undefined)).toBe(false);
  for (const invalid of [
    { type: "navigate" },
    { url: "/?place=031" },
    { url: "/?route=R02" },
    { url: previousGround ? "/?view=first" : "/?view=first&ground=8" },
    { url: "/?ground=8&ground=9" },
    { url: "/?land=1,2,0" },
    { url: "/?edition=" + (edition === "memory" ? "2012" : "memory") },
    { mode: "guided" },
    { position: [x + 2, z, 0] },
    { position: [x, z, 1] },
    { level: 1 },
    { rise: 0 },
    { surface: height - rise + 0.7 },
  ])
    expect(check({ ...here, ...invalid })).toBe(false);
});
