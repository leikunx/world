import { expect, test } from "bun:test";
import { flowerBanks, flowerPots, terraces } from "../../src/beds";
import { monumentZ } from "../../src/survey";
import { dataset, service } from "./dataset";
import { engine } from "./replay";

test("the three stone tiers carry separate red pots, leaving an aisle to both banks", () => {
  const all = flowerPots();
  expect(new Set(all.map((p) => [p.x, p.z].join("/"))).size).toBe(all.length);
  const ring = all.filter((p) => Math.abs(p.x) < 2);
  for (const [tier, t] of terraces.entries()) {
    const pots = ring.filter((p) => p.tier === tier);
    expect(pots.length).toBe(4 * t.count - 4);
    for (const p of pots) {
      expect(p.base).toBe(t.top);
      expect(Math.max(Math.abs(p.x), Math.abs(p.z - monumentZ)) + 0.107).toBeLessThan(t.width / 2);
    }
  }
  for (const b of flowerBanks) {
    const row = all.filter((p) => Math.abs(p.x - b.x) < b.w / 2);
    expect(new Set(row.map((p) => p.base)).size).toBe(2);
    expect(Math.abs(b.x) - b.w / 2 - 2).toBeGreaterThan(2);
    for (const p of row) expect(Math.abs(p.z - b.z) + 0.107).toBeLessThan(b.d / 2);
  }
  for (const [i, p] of all.entries()) {
    const gap = Math.min(...all.slice(i + 1).map((q) => Math.hypot(q.x - p.x, q.z - p.z)));
    expect(gap).toBeGreaterThan(0.214);
  }
});
test("axis walk, pool edge and both planter boundaries remain usable in either direction", async () => {
  const data = dataset(),
    run = await engine(service);
  const actions = [...data.cases].filter(([id]) =>
    ["002", "004", "108", "109"].includes(id.slice(0, 3)),
  );
  expect(actions).toHaveLength(8);
  for (const seed of [517, 941, 1321, 9299911])
    for (const [id, action] of actions) {
      const replay = run(action, seed);
      expect(replay.reason, id + " " + seed).toBe("");
      expect(replay.reverse).toBe(true);
    }
}, 30000);
