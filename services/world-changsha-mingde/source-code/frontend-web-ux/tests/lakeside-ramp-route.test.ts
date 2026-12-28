import { expect, test } from "bun:test";
import survey from "../../../test/dataset/路线.json";
import { landscapeRevision, libraryEntryRevision, revisedGround } from "../src/edition";
import { guided } from "../src/guided";
import { lakesideWalk } from "../src/lake-tour";
import { canStand, initial, readSave, surface } from "../src/navigation";
import { chengdeEntry, chengdeTerrace } from "../src/school-plan";
import type { Point } from "../src/site";
import { routesFor, trailTrip, trails } from "../src/trails";

const reference = survey
  .find((route) => route.编号 === "R05")!
  .路点.map(([x, z]): Point => [x!, z!]);
const current: Point[] = [
  ...reference.slice(0, 5),
  [111.8, -115.1],
  [111.8, -119.45],
  [108.85, -119.45],
  [108.85, -124.48],
  [108.85, -127.45],
  reference.at(-1)!,
];

test("R05 uses the destination layout in the route selector and the active layout on departure", () => {
  for (const period of ["ground8", "2012", "memory", "plan"])
    expect(routesFor(period).find(({ id }) => id === "R05")?.path).toEqual(reference);
  expect(routesFor("").find(({ id }) => id === "R05")?.path).toEqual(current);
  expect(trails.find(({ id }) => id === "R05")?.path).toEqual(revisedGround ? current : reference);
});

for (const reverse of [false, true])
  test(`R05 ${reverse ? "return" : "outbound"} traverses the selected approach and reloads at arrival`, () => {
    const { start, dest } = trailTrip("R05", reverse, true)!;
    const controls = revisedGround ? current : reference;
    expect([[start.x, start.z], ...dest.trail!, [dest.x, dest.z]]).toEqual(
      reverse ? [...controls].reverse() : controls,
    );
    const st = initial(start);
    const messages: string[] = [];
    let arrived = false;
    const tour = guided(
      st,
      dest,
      (message) => messages.push(message),
      () => (arrived = true),
    )!;
    const { foot, upperFoot, summit, divider, east } = chengdeEntry;
    let lower = 0;
    let upper = 0;
    for (let i = 0; i < 35 * 60 && tour.frame(1 / 60); i++) {
      expect(canStand(st.x, st.z, st.rise)).toBeTrue();
      expect(st.flying).toBeFalse();
      if (!revisedGround) continue;
      if (st.z < foot && st.z > chengdeTerrace.stairsNorth) {
        expect(st.x).toBeGreaterThan(chengdeTerrace.stairsEast + 0.31);
        lower++;
      }
      if (st.z < upperFoot && st.z > summit) {
        expect(st.x).toBeGreaterThan(divider + 0.31);
        expect(st.x).toBeLessThan(east - 0.31);
        const y = surface(st.x, st.z);
        expect(y).toBeGreaterThan(chengdeTerrace.middle);
        expect(y).toBeLessThan(chengdeEntry.top);
        upper++;
      }
    }
    if (revisedGround) {
      expect(lower).toBeGreaterThan(0);
      expect(upper).toBeGreaterThan(0);
      const shore = lakesideWalk(true).trail!;
      expect(shore).toHaveLength(8);
      for (const [i, [x, z]] of shore.entries()) {
        const [u, v] = current[i + 2]!;
        expect(Math.hypot(x - u, z - v)).toBeLessThan(0.00001);
      }
    }
    const captions = ["太白桥", "楚辞亭", "成德楼 · 右侧坡道"];
    expect(messages.slice(0, -2)).toEqual(reverse ? [...captions].reverse() : captions);
    expect(messages.at(-1)).toBe("已到达 · " + dest.name);
    expect(arrived).toBeTrue();
    expect([st.x, st.z, st.rise]).toEqual([dest.x, dest.z, 0]);
    expect(
      readSave(
        JSON.stringify({
          v: 1,
          layout: 6,
          landscape: landscapeRevision,
          libraryEntry: libraryEntryRevision,
          ...st,
        }),
      ),
    ).toEqual(st);
  });
