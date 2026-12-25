import { test, expect } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { originalPlan } from "../../src/edition";
import { trees } from "../../src/plantings";
import { allowed, initial, readSave, surface } from "../../src/navigation";
import { survey, gap, inside, pathWidth } from "../../src/site";
import belt from "../../../../test/实景增补/S33-达材楼前树带.json";

const evidence = resolve(import.meta.dir, "../../../../test/实景增补");
const camera = JSON.parse(readFileSync(resolve(evidence, belt.机位), "utf8"));
test("Dacai retains its approach through the grove from the original 012-06 viewpoint", () => {
  expect(
    createHash("sha256")
      .update(readFileSync(resolve(evidence, "S33-达材楼前树带.json")))
      .digest("hex"),
  ).toBe("db5a698236be3368a3a61bc476e79c9c1dc124f3ba1d83687af68466e76a9190");
  const [x, y, z] = camera.位置;
  const [tx, , tz] = camera.目标;
  expect(allowed(x, z)).toBeTrue();
  expect(surface(x, z) + camera.眼高).toBeCloseTo(y, 4);
  const heading = Math.atan2(tx - x, tz - z);
  const near = trees.filter((t) => {
    const distance = Math.hypot(t.x - x, t.z - z);
    const angle = Math.atan2(t.x - x, t.z - z);
    return distance < 6 && Math.cos(heading - angle) > Math.cos(Math.PI / 6);
  });
  expect(near).toHaveLength(0);
});

if (!originalPlan) {
  const tree = trees.find((t) => t.plot === "A" && t.number === 9)!;
  test("the inferred crown east of the gap stays inside the grove and off the footpath", () => {
    const { x, z, r, h } = tree;
    expect(x).toBeWithin(36, 43);
    expect(z).toBeWithin(-118, -110);
    for (const neighbour of trees)
      if (neighbour !== tree)
        expect(Math.hypot(neighbour.x - x, neighbour.z - z)).toBeGreaterThanOrEqual(5.9);
    for (const { p, kind } of survey) {
      const wall = kind === "building";
      if (!wall && !pathWidth(kind)) continue;
      if (wall) expect(inside(x, z, p)).toBeFalse();
      for (let i = 1; i < p.length; i++)
        expect(gap(x, z, p[i - 1]!, p[i]!)).toBeGreaterThan(
          wall ? r + 0.1 : pathWidth(kind) / 2 + h * 0.045,
        );
    }
  });
  test("restore an earlier pose at the new Dacai trunk without moving nearby saves", () => {
    const { x, z } = tree;
    for (const altitude of [0, 1.5]) {
      const pose = {
        ...initial(),
        v: 1,
        layout: 6,
        x,
        z,
        yaw: 1.41,
        dusk: true,
        visited: ["gate", "lake"],
        altitude,
        flying: altitude > 0,
      };
      expect(allowed(x, z, altitude)).toBeFalse();
      for (const landscape of [undefined, 1, 2]) {
        const stored = readSave(JSON.stringify({ ...pose, landscape }))!;
        expect(stored).toBeDefined();
        expect(stored).toMatchObject({
          yaw: pose.yaw,
          dusk: pose.dusk,
          visited: pose.visited,
          flying: pose.flying,
          altitude,
        });
        expect(allowed(stored.x, stored.z, altitude)).toBeTrue();
        expect(Math.hypot(stored.x - x, stored.z - z)).toBeLessThan(1);
        const before = { ...pose, x: 28.9, z: -114.2, landscape };
        expect(readSave(JSON.stringify(before))).toMatchObject({ x: before.x, z: before.z });
      }
      expect(readSave(JSON.stringify({ ...pose, landscape: 3 }))).toBeUndefined();
    }
  });
}
