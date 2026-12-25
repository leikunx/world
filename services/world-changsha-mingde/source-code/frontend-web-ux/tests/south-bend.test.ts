import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { allowed, initial, landOrFly, move, readSave, surface } from "../src/navigation";
import { equipment, deckLevel } from "../src/exercise-deck";
import { beforeStand, originalPlan, laterBend } from "../src/edition";
import { singles, parallel, rubberTop } from "../src/exercise-plan";
import { inField } from "../src/field-plan";
import { bars } from "../src/cultural-stops";

test("the south bend keeps its separate historic survey, projection and viewpoints", () => {
  const file = join(import.meta.dir, "../../../test/实景增补/S35-南弯道变迁.json");
  expect(createHash("sha256").update(readFileSync(file)).digest("hex")).toBe(
    "8eecf8d5a6e6d127c8abc08535904049f5904325312e16cade9010ce2a7307ad",
  );
  // The layout is selected once per document. Load it once per clean Bun
  // process, as replacing location after importing the game cannot switch it.
  for (const view of ["photo", "memory", "plan"]) {
    const p = Bun.spawnSync([
      process.execPath,
      join(import.meta.dir, "south-bend-check.mjs"),
      view,
    ]);
    expect(p.exitCode, p.stderr.toString()).toBe(0);
  }
});

if (!originalPlan) {
  test("S31 the mats and steps support their posts, the rails collide and the aisle remains clear", () => {
    expect(singles.heights[0]).toBeGreaterThan(singles.heights[1]);
    const posts = singles.posts.map((x) => [x, singles.z, rubberTop] as const);
    // The Y12 rails run across the raised platform in the film. The
    // later, undated S31 exercise strip carries its original two mats.
    const raised = [
      ...equipment.high.map(([x, z]) => [x, z, deckLevel] as const),
      ...equipment.rails.flatMap((z) => equipment.ends.map((x) => [x, z, deckLevel] as const)),
    ];
    const poles = beforeStand
      ? raised
      : parallel.rails.flatMap((x) =>
          [-1, 1].map((s) => [x, parallel.z + s * parallel.support, rubberTop] as const),
        );
    for (const [x, z, level] of [...posts, ...poles]) {
      expect(inField(x, z)).toBeFalse();
      expect(surface(x, z)).toBeCloseTo(level, 5);
      expect(allowed(x, z)).toBeFalse();
      const saved = readSave(
        JSON.stringify({ v: 1, layout: 6, ...initial(), x, z, dusk: true, visited: ["gate"] }),
      );
      expect(saved).toBeDefined();
      expect(allowed(saved!.x, saved!.z)).toBeTrue();
      expect(saved!.visited).toEqual(["gate"]);
      expect(saved!.dusk).toBeTrue();
      expect(Math.hypot(saved!.x - x, saved!.z - z)).toBeLessThan(2);
    }
    if (beforeStand) {
      for (const z of equipment.rails)
        expect(allowed((equipment.ends[0] + equipment.ends[1]) / 2, z)).toBeFalse();
    } else for (const x of parallel.rails) expect(allowed(x, parallel.z)).toBeFalse();
    const st = initial(bars);
    expect(landOrFly({ ...st })).toBeTrue();
    for (const dir of [1, -1]) {
      st.x = -140;
      // The same aisle terminates at the historic rail or the two low steps seen in 跑25.
      st.z = dir === 1 ? 20 : 30;
      st.yaw = dir === 1 ? Math.PI : 0;
      for (let i = 0; i < 115; i++) {
        move(st, 1 / 60, 1, 0, 0);
        expect(allowed(st.x, st.z)).toBeTrue();
        expect(st.x).toBeCloseTo(-140, 4);
      }
      expect(st.z).toBeCloseTo(dir === 1 ? 29.96667 : 20.03333, 2);
      if (dir < 0) {
        for (let j = 0; j < 60; j++) move(st, 1 / 60, 1, 0, 0);
        if (laterBend) {
          expect(st.z).toBeCloseTo(14.83333, 4);
          expect(surface(st.x, st.z)).toBeCloseTo(-2.845, 5);
        } else {
          expect(st.z).toBeGreaterThan(18.7);
          expect(st.z).toBeLessThan(20.0);
        }
      }
    }
  });
}
