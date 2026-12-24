import { test, expect } from "bun:test";
import { guided } from "../src/guided";
import { initial, canStand, type State } from "../src/navigation";
import { visitSchool, wingIds, floorRooms } from "../src/school-walk";
import { classAt, schools, storey } from "../src/school-plan";
import { hallEntrances, indoorCourt } from "../src/hall-directory";
import { courtside, platform } from "../src/field-plan";
import { studentHall, facultyHall } from "../src/dining-places";
import type { Place } from "../src/site";

function reach(st: State, goal: Place, floor = 1) {
  const messages: string[] = [],
    visits: Place[] = [];
  const label = goal.name + " at " + [goal.x, goal.z, goal.rise || 0].join(", ");
  const route = guided(
    st,
    goal,
    (m) => messages.push(m),
    (p) => visits.push(p),
  );
  expect(route, label).toBeDefined();
  const minimum = (floor - 1) * storey;
  const landings = new Set<number>();
  const rise = st.rise;
  let metres = 0;
  let x = st.x,
    z = st.z;
  for (let n = 0; n < 3900 && route!.frame(n % 3 === 0 ? 0.09 : 0.05); n++) {
    metres += Math.hypot(st.x - x, st.z - z);
    x = st.x;
    z = st.z;
    if (st.rise < minimum - 1e-6 || !canStand(st.x, st.z, st.rise))
      throw Error(label + " invalid step at " + [st.x, st.z, st.rise]);
    if (Math.abs(((st.rise / storey) % 1) - 0.5) < 1e-6) landings.add(Math.floor(st.rise / storey));
  }
  expect(visits, label + " " + messages.at(-1)).toEqual([goal]);
  expect([st.x, st.z], label).toEqual([goal.x, goal.z]);
  expect(st.rise, label).toBeCloseTo(goal.rise || 0, 5);
  expect(landings.size, label).toBeGreaterThanOrEqual(
    Math.round(Math.abs(st.rise - rise) / storey),
  );
  return metres;
}

test("the building guide walks to all fourteen hall, dining and sports destinations", () => {
  for (const p of [...hallEntrances, studentHall, facultyHall, courtside, indoorCourt, platform])
    reach(initial(), p);
}, 15000);

for (const wing of wingIds) {
  test(
    "the guide takes both flights to each floor and stays upstairs between rooms in " + wing,
    () => {
      for (let floor = 1; floor <= 5; floor++) {
        for (const key of ["stairs", "classroom"]) {
          const goal = visitSchool(key, floor, wing)!;
          reach(initial(), goal);
          reach(initial(visitSchool("classroom", 4, wing)), goal, Math.min(4, floor));
        }
      }
    },
    15000,
  );
}

test("every course link and walking guide end inside the assigned classroom on its own floor", () => {
  const seen = new Set<string>();
  for (const [i, wing] of schools.entries()) {
    const id = wingIds[i]!;
    for (let level = 1; level <= wing.n; level++) {
      const rooms = floorRooms(wing, level);
      const base = visitSchool("classroom", level, id)!;
      const east = wing.sections.find((s) => s.a > wing.stair.x && s.type === "room")!;
      expect(base.x).toBeCloseTo(east.rooms[level - 1]!.right - 1.05, 6);
      for (const invalid of [0, -1, 1.5, NaN, rooms.length + 1]) {
        expect(visitSchool("classroom", level, id, invalid)).toEqual(base);
      }
      const landing = visitSchool("stairs", level, id)!;
      for (const [n, room] of rooms.entries()) {
        const goal = visitSchool("classroom", level, id, n + 1)!;
        const start = initial(goal);
        expect(classAt(wing, start.x, start.z, start.rise)).toBe(room);
        expect(canStand(start.x, start.z, start.rise)).toBeTrue();
        expect(visitSchool("stairs", level, id, n + 1)).toEqual(landing);
        seen.add([start.x, start.z, start.rise].join(","));
        reach(initial(), goal);
        reach(initial(landing), goal, level);
        reach(
          initial(visitSchool("classroom", level, id, 1 + ((n + 1) % rooms.length))),
          goal,
          level,
        );
      }
    }
  }
  expect(seen.size).toBe(137);
}, 90000);

test("next-door lessons use the gallery between the doors without a detour to the stairs", () => {
  for (const [a, b] of [
    [5, 4],
    [4, 5],
  ] as const) {
    const room = (n: number) => visitSchool("classroom", 5, "lecheng-north", n)!;
    const distance = reach(initial(room(a)), room(b), 5);
    expect(distance).toBeGreaterThan(18);
    expect(distance).toBeLessThan(23);
  }
});
