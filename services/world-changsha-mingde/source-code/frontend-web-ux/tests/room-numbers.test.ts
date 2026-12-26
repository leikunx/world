import { test, expect } from "bun:test";
import { laterBend } from "../src/edition";
import { schools, levelY } from "../src/school-plan";
import { roomNumber } from "../src/room-numbers";

test("031 and 039 use the posted room ranges, excluding open bays and unverified suites", () => {
  const titles = new Set<string>();
  function floor(name: string, n: number) {
    const p = schools.find((s) => s.name === name)!;
    return p.rooms.filter((r) => r.y === levelY(n - 1)).map((_, i) => roomNumber(p, n, i));
  }
  for (const wing of schools)
    for (let k = 1; k <= wing.n; k++) {
      for (const id of floor(wing.name, k)) {
        if (!id) continue;
        expect(id[1]).toBe(String(k));
        expect(titles.has(id)).toBeFalse();
        titles.add(id);
      }
    }
  if (!laterBend) {
    expect(titles.size).toBe(0);
    return;
  }
  expect(floor("乐诚堂中翼", 2)).toEqual(["E206", "E207", "E208", "E209"]);
  expect(floor("乐诚堂中翼", 4)).toEqual(["E406", "E407", "E408", undefined]);
  expect(floor("乐诚堂南翼", 1).filter(Boolean)).toHaveLength(0);
  expect(floor("乐诚堂南翼", 2)).toEqual(["E210", "E211", "E212", "E213", "E214"]);
  expect(titles.size).toBe(65);
  expect(titles.has("C602")).toBeFalse();
  expect(titles.has("C603")).toBeFalse();
});
