import { test, expect } from "bun:test";
import survey from "../../../data/survey/xmu-map/roofs.json" with { type: "json" };
import { map } from "../src/pages/home/geography";
import { terrainHeight } from "../src/pages/home/relief";
import { rampSections, rampVertex } from "../src/pages/home/baicheng-ramps";

test("replacement roofs refer to distinct buildings in the campus map", () => {
  const ids = Object.values(survey).flat();
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.length).toBeGreaterThanOrEqual(126);
  const buildings = new Set(map.buildings.map(([key]) => key));
  expect(ids.filter((id) => !buildings.has(id))).toEqual([]);
});

test("Baicheng slips descend from the viaduct to the crossfall of both receiving roads", () => {
  for (const south of [true, false]) {
    const sections = rampSections(south);
    expect(sections[0]!.h).toBeCloseTo(14.891, 3);
    expect(sections.at(-1)!.end).toBeCloseTo(0, 4);
    let worst = 0;
    for (const [i, s] of sections.entries()) {
      if (i) {
        const prev = sections[i - 1]!;
        expect(s.h).toBeLessThanOrEqual(prev.h + 0.001);
        worst = Math.max(worst, (prev.h - s.h) / (s.s - prev.s));
      }
      for (const t of [0, 0.5, 1]) {
        const [x, y, z] = rampVertex(s, t);
        const floor = terrainHeight(x, z) - 0.026;
        expect(y).toBeGreaterThanOrEqual(floor - 0.001);
        if (i === sections.length - 1) expect(y).toBeCloseTo(floor, 4);
      }
    }
    expect(worst).toBeLessThan(0.13);
  }
});
