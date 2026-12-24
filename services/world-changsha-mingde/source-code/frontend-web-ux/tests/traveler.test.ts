import { expect, test } from "bun:test";
import { walkers, promenades } from "../src/people-paths";
import { feet, fits, hangTime, leapAt, stride } from "../src/footing";
import { cameraBlocked, allowed, initial, surface } from "../src/navigation";
import { visitSchool } from "../src/school-walk";
import { schools, storey } from "../src/school-plan";
import { buildings } from "../src/atlas/catalog";
import { floorGuides } from "../src/atlas/building-section";
import measures from "../../../data/survey/field-measurements.json";

test("each public floor record belongs to a sampled building and lists its playable entrances", () => {
  expect(buildings.length).toBe(12);
  expect(Object.keys(floorGuides).sort()).toEqual(buildings.map((b) => b.place.id).sort());
  for (const b of buildings) {
    const guide = floorGuides[b.place.id]!;
    expect(guide.entries.length).toBeGreaterThan(0);
    expect(guide.opened).toBeGreaterThan(0);
    const record = measures.buildings[b.osm as keyof typeof measures.buildings];
    expect(record.cnCount).toBeGreaterThan(0);
    expect(record.cnQuartiles[0]!).toBeLessThanOrEqual(record.cnQuartiles[1]!);
    expect(record.cnQuartiles[1]!).toBeLessThanOrEqual(record.cnQuartiles[2]!);
  }
});
test("each walking loop clears obstacles, keeps a level stride and yields to the player", () => {
  const { people, step } = walkers();
  expect(people).toHaveLength(promenades.length);
  const last = people.map(() => undefined as number | undefined);
  const duration = Math.max(
    ...promenades.map(([x, z, u, v, , pace]) => (2 * (Math.hypot(x - u, z - v) + 2)) / pace),
  );
  for (let i = 0; i < duration * 20; i++) {
    step(0.05, 190, 190);
    for (const p of people) {
      if (!allowed(p.x, p.z)) throw Error("Blocked walker " + p.id + " at " + [p.x, p.z]);
      const y = surface(p.x, p.z),
        before = last[p.id] ?? y;
      if (Math.abs(y - before) > 0.16) throw Error("Unclimbable step at " + [p.x, p.z]);
      last[p.id] = y;
    }
  }
  const w = walkers();
  w.step(0, 200, 200);
  const p = w.people[0]!,
    x = p.x - 1.13,
    z = p.z;
  for (let i = 0; i < 24; i++) w.step(0.04, x, z);
  expect(p.pace).toBeCloseTo(0);
  expect(Math.hypot(p.x - x, p.z - z)).toBeGreaterThan(0.55);
  for (let i = 0; i < 20; i++) w.step(0.04, 0, 0);
  expect(p.pace).toBeGreaterThan(1);
});

test("running, jumping, riding and steering use time in seconds and cannot cross an obstacle", () => {
  expect(leapAt(0)).toBe(0);
  expect(leapAt(hangTime)).toBe(0);
  expect(leapAt(0.16)).toBeCloseTo(leapAt(hangTime - 0.16), 6);
  expect(leapAt(0.38)).toBeCloseTo(0.708, 2);
  for (const ride of ["bike", "car"] as const) {
    for (const hz of [10, 30, 60, 120]) {
      const st = initial();
      expect(fits(st.x, st.z, st.yaw, ride)).toBeTrue();
      for (let i = 0; i < hz * 8; i++) {
        stride(st, ride, 1 / hz, 1, 0, 0, true, 0);
        expect(fits(st.x, st.z, st.yaw, ride)).toBeTrue();
      }
      expect(st.x).toBeGreaterThan(100);
      expect(st.x).toBeLessThan(104);
      for (let i = 0; i < hz; i++) stride(st, ride, 1 / hz, 0, 1, 0, false, 0);
      expect(fits(st.x, st.z, st.yaw, ride)).toBeTrue();
      const stop = st.x;
      stride(st, ride, 0.07, -1, 0, 0, false, 0);
      expect([st.x, st.z]).not.toEqual([stop, -34]);
    }
    const classroom = initial(visitSchool("classroom"));
    expect(fits(classroom.x, classroom.z, classroom.yaw, ride)).toBeFalse();
    expect(fits(133, -112, 0, ride)).toBeFalse();
  }
});

test("the third person camera samples the real stair profile in every wing", () => {
  for (const school of schools) {
    const { up, down, start, turn } = school.stair;
    for (let floor = 0; floor < school.n - 1; floor++)
      for (let i = 1; i < 10; i++) {
        const t = i / 10;
        const z = start + (turn - start) * t;
        for (const x of [up, down]) {
          const rise = (floor + (x === up ? t / 2 : 1 - t / 2)) * storey;
          const y = feet({ ...initial(), x, z, rise });
          expect(cameraBlocked(x, y + 1.6, z), school.name).toBeFalse();
          expect(cameraBlocked(x, y, z), school.name).toBeTrue();
        }
      }
  }
});
