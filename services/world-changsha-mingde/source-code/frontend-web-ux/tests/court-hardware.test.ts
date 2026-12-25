import { expect, test } from "bun:test";
import { basketball, offset } from "../src/fixtures";
import { courtRows, courtColumns } from "../src/field-plan";
import { floodlights, floodHeads, endHardware } from "../src/court-hardware";
import { practice, rim } from "../src/basketball-plan";
import { allowed, initial, readSave, cameraBlocked } from "../src/navigation";
import { landscapeRevision } from "../src/edition";

test("six paired stands branch at the common foot, and four outer baskets face in", () => {
  const feet = new Set<string>(),
    rings = new Set<string>();
  for (const x of courtColumns) {
    const stands = new Map<number, number[]>();
    for (const center of courtRows)
      for (const side of [-1, 1]) {
        const { foot, glass, shared, buildBase, depth, reach } = endHardware(center, side);
        const at = offset(basketball, x, foot);
        if (buildBase) {
          expect(feet.has(at.join())).toBeFalse();
          feet.add(at.join());
        }
        stands.set(foot, [...(stands.get(foot) ?? []), side]);
        const basket = glass - side * 0.375;
        expect(basket).toBeCloseTo(center + side * rim, 9);
        expect(basket * side).toBeLessThan(foot * side);
        expect(reach).toBeCloseTo(shared ? 3.2 : 2.4, 8);
        rings.add([x, Number(basket.toFixed(3))].join());
        expect(allowed(...at)).toBeFalse();
        expect(allowed(...offset(basketball, x, foot - side * (depth / 2 + 0.43)))).toBeTrue();
        expect(allowed(...offset(basketball, x, glass))).toBeTrue();
        const [a, b] = offset(basketball, x, glass);
        expect(cameraBlocked(a, 3.3, b)).toBeTrue();
        expect(allowed(a, b, 4.4)).toBeTrue();
      }
    expect([...stands]).toEqual([
      [-63.2, [-1]],
      [-32, [1, -1]],
      [0, [1, -1]],
      [32, [1, -1]],
      [63.2, [1]],
    ]);
  }
  expect(feet.size).toBe(10);
  expect(rings.size).toBe(16);
  expect(rings.has([practice.x, Number(practice.z.toFixed(3))].join())).toBeTrue();
});

test("four lamps on two cross arms with a free sideline, a solid mast and safe earlier saves", () => {
  expect(floodHeads).toHaveLength(4);
  expect(new Set(floodHeads.map((h) => h[1])).size).toBe(2);
  expect(floodlights.length).toBeGreaterThan(0);
  for (const light of floodlights) {
    const [x, z] = offset(basketball, light.x, light.z);
    expect(allowed(x, z)).toBeFalse();
    expect(allowed(...offset(basketball, 16.5, light.z))).toBeTrue();
    expect(allowed(x, z, light.height + 0.25)).toBeTrue();
    const [u, v] = offset(basketball, light.x, light.z + 0.83);
    expect(allowed(u, v)).toBeTrue();
    expect(allowed(u, v, light.height - 1)).toBeFalse();
    for (const altitude of [0, 3.5]) {
      const old = {
        ...initial(),
        x,
        z,
        visited: ["gate"],
        v: 1,
        layout: 6,
        landscape: 5,
        flying: altitude > 0,
        altitude,
      };
      const restored = readSave(JSON.stringify(old))!;
      expect(restored).toBeDefined();
      expect(restored.visited).toEqual(["gate"]);
      expect(restored.altitude).toEqual(altitude);
      expect(allowed(restored.x, restored.z, restored.altitude)).toBeTrue();
      expect(Math.hypot(restored.x - x, restored.z - z)).toBeLessThan(1);
      expect(readSave(JSON.stringify({ ...old, landscape: landscapeRevision }))).toBeUndefined();
    }
  }
});

test("a pilot who previously cleared two neighboring baskets can resume alongside the new fork", () => {
  for (const [x, z] of [
    [-43, -60],
    [-42, -91.75],
  ] as const)
    for (const altitude of [1.5, 2.17, 3.2]) {
      expect(allowed(x, z, altitude)).toBeFalse();
      const old = {
        ...initial(),
        x,
        z,
        altitude,
        flying: true,
        pitch: 0.31,
        yaw: 1.1,
        visited: ["gate"],
        v: 1,
        layout: 6,
        landscape: 5,
      };
      const pose = readSave(JSON.stringify(old))!;
      expect(pose).toMatchObject({
        flying: true,
        altitude,
        pitch: 0.31,
        yaw: 1.1,
        visited: ["gate"],
      });
      expect(allowed(pose.x, pose.z, altitude)).toBeTrue();
      expect(Math.hypot(pose.x - x, pose.z - z)).toBeLessThan(0.41);
      expect(readSave(JSON.stringify({ ...old, landscape: landscapeRevision }))).toBeUndefined();
    }
});
