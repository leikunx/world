import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { boundary, gap, inside, type Point } from "../src/site";
import { originalPlan } from "../src/edition";
import { plants, blocks, lots, spans, streetMap } from "../src/district/plan";
import { farTrees } from "../src/district/tree-belts";
import { alongAvenue, streetCrown } from "../src/district/street-canopy";
import { setStreets, onSite } from "../src/district/extent";
import { allowed, initial, readSave } from "../src/navigation";
import { sportsPhoto, pixel } from "./sports-photo";
import { trees } from "../src/plantings";
import frame from "../../../test/实景增补/S33-远景林带.json";

test("distant foliage remains separate from resolved crowns and keeps the original evidence", () => {
  const file = join(import.meta.dir, "../../../test/实景增补/S33-远景林带.json");
  expect(createHash("sha256").update(readFileSync(file)).digest("hex")).toBe(
    "18c1f50ce25c69f980b7b2df008230c4dd7377273fb1fa6df8e50423ca510b4a",
  );
  expect(frame.远景).toHaveLength(10);
  if (originalPlan) {
    expect(farTrees).toHaveLength(0);
    return;
  }
  const camera = sportsPhoto();
  for (const [id, label, poly] of frame.远景) {
    if (!Array.isArray(poly)) throw Error("Missing area " + id);
    const ring = poly.map(([x, y]): Point => [x!, y!]);
    const members =
      id === "F4"
        ? trees.filter((t) => inside(t.x, t.z, boundary) && !t.plot)
        : farTrees.filter((t) => t.group === id);
    const hits = members.filter((t) => {
      const [u, v] = pixel(camera, t.x, t.h * 0.655, t.z);
      return (
        inside(u, v, ring) || ring.some((a, i) => gap(u, v, a, ring[(i + 1) % ring.length]!) <= 4)
      );
    });
    expect(hits.length, String(label)).toBeGreaterThan(0);
  }
});
if (!originalPlan)
  test("street and sandbox share the new verges without closing a road or trapping a returning player", () => {
    setStreets(streetMap);
    try {
      const water = lots.filter((o) => o.kind === "water");
      for (const t of farTrees) {
        const { x, z } = t;
        expect(plants.includes(t)).toBeTrue();
        expect(onSite(x, z)).toBeFalse();
        expect(x > 150 && x < 223 && z > -56 && z < -12).toBeFalse();
        expect(blocks.some((b) => inside(x, z, b.ring))).toBeFalse();
        expect(water.some((b) => inside(x, z, b.p))).toBeFalse();
        expect(plants.some((p) => p !== t && Math.hypot(p.x - x, p.z - z) < 3)).toBeFalse();
        expect(
          spans.some(({ a, b, road }) => gap(x, z, a, b) <= road.width / 2 + 0.61),
        ).toBeFalse();
        expect(allowed(x, z)).toBeFalse();
        const old = JSON.stringify({
          ...initial(),
          x,
          z,
          v: 1,
          layout: 6,
          visited: ["gate", "track"],
        });
        const rescued = readSave(old)!;
        expect(rescued).toBeDefined();
        expect(rescued.visited).toEqual(["gate", "track"]);
        expect(allowed(rescued.x, rescued.z)).toBeTrue();
        expect(Math.hypot(rescued.x - x, rescued.z - z)).toBeLessThan(1.5);
      }
    } finally {
      setStreets(undefined);
    }
  });

test("avenue forks and all leaf sprays clear the pavement and surveyed facades", () => {
  if (originalPlan) return;
  const detailed = plants.filter(({ x, z, group }) => group || alongAvenue(x, z));
  const heights = [];
  let shortest = Infinity;
  // Test the lit outer edges, not just the trunk centres. Bound the folded
  // panel in plan and check against every segment, including return walls.
  for (const { x, z, h, group } of detailed) {
    const nearby = blocks.filter(
      (b) => Math.hypot(b.x - x, b.z - z) < Math.hypot(b.w, b.d) / 2 + h * 2,
    );
    const tips = streetCrown(x, z, h, group, blocks);
    expect(tips).toHaveLength(7);
    for (const { cx, cz, y, dy, w, sprays, size, fork } of tips) {
      expect(fork).toBeGreaterThanOrEqual(2.1);
      expect(fork).toBeLessThanOrEqual(h * 0.58);
      expect(fork).toBeLessThan(y + dy * 0.41);
      expect(sprays).toHaveLength(4);
      const broadest = Math.max(...sprays);
      const envelope = Math.hypot(0.5, 0.5 * Math.sin(1.09)) * broadest + w * 0.215;
      heights.push(
        y + 0.52 * dy - broadest * (0.02 + Math.cos(0.46) / 2),
        y + 0.43 * dy - size * 0.603 * (0.02 + 0.48 * Math.cos(0.45)),
      );
      for (const b of nearby) {
        expect(inside(cx, cz, b.ring)).toBeFalse();
        for (const [i, a] of b.ring.entries()) {
          shortest = Math.min(
            shortest,
            gap(cx, cz, a, b.ring[(i + 1) % b.ring.length]!) - envelope,
          );
        }
      }
    }
  }
  expect(Math.min(...heights)).toBeGreaterThan(2.1);
  expect(shortest).toBeGreaterThan(0.1);
  expect(shortest).toBeFinite();
  // Both setbacks looking north from the school and the east street
  // remain visible from the crossing, even in low detail.
  for (const [x, z] of [
    [160, -136],
    [158, -164],
    [156, -214],
    [186, -227],
    [165, -63],
    [386, -36],
  ] as const)
    expect(alongAvenue(x, z)).toBeTrue();
});
