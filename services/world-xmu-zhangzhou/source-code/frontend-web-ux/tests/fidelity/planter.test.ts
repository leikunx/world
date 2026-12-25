import { expect, test } from "bun:test";
import { Land, decode } from "../../src/land";
import { Navigation } from "../../src/navigation";
import { plantings } from "../../src/plantings";
import { plantedBeds, islands, lamps, seats } from "../../src/site-plan";
import { diningWalls, refectory } from "../../src/south-refectory";
import { toLocal, wings, type Pose } from "../../src/survey";
import porch from "../../../../data/survey/south-refectory.json";

const land = new Land(
  decode(await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const built = plantedBeds.filter((p) => p.builtIn);
const planter = built[0]!;

// The planter is part of the circular hall. A standalone rectangle for
// either the hall or the planter would duplicate its collision geometry.
test("044: one integrated bed on the coping, clear of seats, lights and detached beds", () => {
  expect(built).toHaveLength(1);
  expect(islands.length + 1).toBe(plantedBeds.length);
  const p = toLocal(refectory, planter);
  const box = porch.parts.aggregate0.find(
    ([x, , z]) => Math.abs(x! - p.x) < 0.001 && Math.abs(z! - p.z) < 0.001,
  )!;
  expect(porch.walls.aggregate0).toContain(porch.parts.aggregate0.indexOf(box));
  expect([box[3], box[5]]).toEqual([planter.w, planter.d]);
  const cap = porch.parts.stone0.find(
    ([x, , z]) => Math.abs(x! - p.x) < 0.001 && Math.abs(z! - p.z) < 0.001,
  )!;
  expect(cap[1]! + cap[4]! / 2).toBeCloseTo(planter.h, 5);
  expect(cap[3]!).toBeGreaterThan(planter.w);
  expect(cap[5]!).toBeGreaterThan(planter.d);
  const surround = { ...planter, w: cap[3]!, d: cap[5]! };
  type Frame = Pose & { w: number; d: number };
  function apart(a: Frame, b: Frame) {
    const q = toLocal(a, b),
      c = Math.abs(Math.cos(a.yaw - b.yaw)),
      s = Math.abs(Math.sin(a.yaw - b.yaw));
    return (
      Math.abs(q.x) * 2 > a.w + c * b.w + s * b.d || Math.abs(q.z) * 2 > a.d + s * b.w + c * b.d
    );
  }
  for (const obj of [
    ...seats.map((x) => ({ ...x, w: 1.9, d: 0.68 })),
    ...lamps.map((x) => ({ ...x, w: 0.32, d: 0.32 })),
    ...islands,
    ...wings.filter((w) => w !== refectory),
  ]) {
    expect(apart(surround, obj) || apart(obj, surround)).toBe(true);
  }
});

test("044: all fourteen plants stand on the bed with no crown inside the stair, posts, tower or core", () => {
  const walls: (Pose & { w: number; d: number; high: number; low: number })[] = [];
  diningWalls((x, z, w, d, high, low = 0, yaw = 0) => walls.push({ x, z, w, d, high, low, yaw }));
  for (const seed of [517, 941, 1321, 9299911]) {
    const flora = plantings(land, seed),
      nav = new Navigation(land, flora);
    const row = flora.filter((t) => {
      const q = toLocal(planter, t);
      return Math.abs(q.x) < planter.w / 2 && Math.abs(q.z) < planter.d / 2;
    });
    expect(row.filter((t) => t.species === "topiary")).toHaveLength(6);
    expect(row.filter((t) => t.species === "shrub")).toHaveLength(8);
    for (const t of row) {
      expect(t.y).toBe(planter.h);
      expect(land.water(t.x, t.z)).toBe(false);
      expect(nav.support(t.x, t.z, 0)).toBeNull();
      for (const m of walls) {
        if (m.low >= t.y + t.height || m.high <= t.y) continue;
        const q = toLocal(m, t);
        expect(
          Math.hypot(Math.max(0, Math.abs(q.x) - m.w / 2), Math.max(0, Math.abs(q.z) - m.d / 2)),
        ).toBeGreaterThan(t.radius);
      }
    }
  }
});
