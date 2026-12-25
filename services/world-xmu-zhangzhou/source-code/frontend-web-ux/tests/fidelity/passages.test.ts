import { expect, test } from "bun:test";
import { dataset, service } from "./dataset";
import { engine } from "./replay";

test("pedestrians return from every arcade, shoreline and bridge approach across planting seeds", async () => {
  const data = dataset(),
    run = await engine(service);
  const actions = [...data.cases].filter(([id]) =>
    ["006", "012", "013", "097", "098", "099"].includes(id.split("/")[0]!),
  );
  const routes = data.routes.filter((t) => t.关键);
  for (const seed of [517, 941, 1321, 9299911]) {
    for (const [id, t] of [...actions, ...routes.map((t) => [t.编号, t] as const)]) {
      const result = run(t, seed);
      expect(result.reason, id + " / " + seed + " at leg " + result.segment).toBe("");
      expect(result.reverse).toBe(true);
      expect(result.maxDeviation).toBeLessThanOrEqual(t.走廊半宽米);
    }
  }
}, 30000);

test("the curved practice hall, hill road, stair and pergola are reachable in both directions", async () => {
  const data = dataset(),
    run = await engine(service);
  const actions = [...data.cases].filter(([id]) =>
    ["033", "065", "066", "111"].includes(id.split("/")[0]!),
  );
  expect(actions.length).toBe(8);
  for (const seed of [517, 941, 1321, 9299911])
    for (const [id, t] of actions) {
      const result = run(t, seed);
      expect(result.reason, id + " / " + seed).toBe("");
      expect(result.reverse).toBe(true);
      if (id.startsWith("066")) expect(result.range[1]! - result.range[0]!).toBeGreaterThan(10);
    }
}, 30000);
