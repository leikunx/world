import { expect, test } from "bun:test";
import { revisedGround } from "../src/edition";
import { guided } from "../src/guided";
import { canStand, initial } from "../src/navigation";
import { chengdeEntry } from "../src/school-plan";
import { exitRoute } from "../src/school-route";
import { findPlace, type Place } from "../src/site";

const lake = findPlace("lake")!;
const { divider, east, foot, summit, landing, upperFoot } = chengdeEntry;
const center = (divider + east) / 2;
const ramp = (x: number, z: number): Place => ({
  ...lake,
  id: "ramp",
  name: "成德楼坡道",
  x,
  z,
  rise: 0,
});
const porch = ramp(center, landing);

function walk(start: Place, goal: Place, rate: number) {
  const st = initial(start);
  const messages: string[] = [];
  const arrivals: Place[] = [];
  const detail = `${start.x}, ${start.z} to ${goal.x}, ${goal.z} at ${rate} Hz`;
  expect(canStand(st.x, st.z, st.rise), detail).toBeTrue();
  const tour = guided(
    st,
    goal,
    (message) => messages.push(message),
    (place) => arrivals.push(place),
  );
  expect(tour, detail).toBeDefined();
  for (let i = 0; i < 35 * rate && tour!.frame(1 / rate); i++) {
    expect(canStand(st.x, st.z, st.rise), detail).toBeTrue();
  }
  expect(arrivals, `${detail} · ${messages.at(-1)} at ${st.x}, ${st.z}`).toEqual([goal]);
  expect([st.x, st.z, st.rise], detail).toEqual([goal.x, goal.z, 0]);
}

test.skipIf(!revisedGround)(
  "guides leave and reach the reported ramp position across the porch",
  () => {
    const start = ramp(109.1, -122.8);
    for (const rate of [10, 30, 60, 120]) {
      walk(start, porch, rate);
      walk(porch, start, rate);
    }
    walk(start, lake, 60);
    walk(lake, start, 60);
  },
);

test.skipIf(!revisedGround)(
  "the porch stays reachable from the ramp center and both rail edges",
  () => {
    for (const x of [divider + 0.35, center, east - 0.35]) {
      for (const z of [upperFoot + 0.28, summit + 0.28, summit - 0.78]) {
        const start = ramp(x, z);
        walk(start, porch, 60);
        walk(porch, start, 60);
      }
    }
  },
);

test.skipIf(revisedGround)(
  "historical grounds still use the original straight ramp approach",
  () => {
    const x = center + 0.1;
    const start = ramp(x, (summit + foot) / 2);
    expect(exitRoute(initial(start))).toEqual([[x, landing]]);
    walk(start, porch, 60);
    walk(porch, start, 60);
  },
);
