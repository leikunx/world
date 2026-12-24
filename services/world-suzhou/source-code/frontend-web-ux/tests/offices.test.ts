import { expect, test } from "bun:test";
import { Raycaster, Vector3 } from "three";
import { Batch } from "../src/mesh";
import { advance } from "../src/region/navigation";
import { aisle, threshold } from "../src/commute/aisle";
import {
  levels,
  levelAt,
  clearRoom,
  nearSeat,
  chairPoint,
  commonView,
} from "../src/commute/levels";
import { ids, offices, liftDoor, lobby, relative } from "../src/commute/offices";
import { furniturePlan } from "../src/commute/floor-art";
import { assignment } from "../src/commute/jobs";
import type { Point } from "../src/geography";

test("27 distinct common areas have a shared lift, five marked seats and usable content", () => {
  const names = new Set<string>(),
    themes = new Set<string>(),
    signatures = new Set<string>();
  for (const id of ids) {
    const floors = levels(id);
    expect(floors.length).toBe(9);
    expect(floors.map((l) => l.floor)).toEqual(
      id === "ms-25"
        ? [1, 2, 3, 4, 5, 6, 7, 8, 9]
        : id === "ms-26"
          ? [-2, -1, 1, 2, 3, 4, 5, 6, 7]
          : [-1, 1, 2, 3, 4, 5, 6, 7, 8],
    );
    let previous = -Infinity;
    for (const l of floors) {
      expect(l.height).toBeGreaterThan(previous);
      previous = l.height;
      names.add(l.name);
      themes.add(l.bay);
      expect(levelAt(id, l.floor)).toBe(l);
      expect(clearRoom(l, ...liftDoor)).toBe(true);
      expect(l.stations.map((s) => s.id).sort()).toEqual(["A", "B", "C", "D", "E"]);
      if (l.floor !== 1) {
        const batch = new Batch(),
          signs = furniturePlan(batch, l);
        const plaque = signs.find((s) => s.title === l.label + "  " + l.name)!;
        expect(plaque).toBeDefined();
        // The player should see the lettering from the stop, including the
        // sides and the lower line of the sign under a shelf or canopy.
        const { stop } = commonView(l);
        const eye = new Vector3(stop[0], 1.61, stop[1]);
        expect((stop[1] - plaque.at[2]) * Math.cos(plaque.angle)).toBeGreaterThan(0);
        const mesh = batch.finish(l.name);
        for (const u of [-0.43, 0, 0.43])
          for (const v of [-0.31, 0, 0.31]) {
            const ray = new Vector3(...plaque.at)
              .add(new Vector3(u * plaque.w, v * plaque.h, 0))
              .sub(eye);
            const cast = new Raycaster(eye, ray.clone().normalize(), 0, ray.length() - 0.001);
            expect(cast.intersectObject(mesh), l.name).toHaveLength(0);
          }
        mesh.geometry.dispose();
        mesh.material.dispose();
        for (const s of l.stations) expect(signs.some((t) => t.title === s.id)).toBe(true);
        expect(batch.count).toBeGreaterThan(1000);
        expect(batch.count).toBeLessThan(60000);
        signatures.add(JSON.stringify(l.stations));
      }
      const jobs = new Set<string>();
      for (const s of l.stations) {
        expect(nearSeat(l, chairPoint(s))).toBe(s);
        expect(clearRoom(l, s.u, s.seat)).toBe(false);
        expect(clearRoom(l, s.u, s.v)).toBe(false);
        const { job, values } = assignment(l, s);
        expect(job.choices.length).toBe(2);
        expect(job.choices[job.answer]).toBeTruthy();
        expect(job.choices[0]).not.toBe(job.choices[1]);
        if (s.id === "E")
          expect(job.choices[job.answer]).toBe(9 + values.indexOf(Math.max(...values)) + " 时");
        jobs.add(job.title);
      }
      expect(jobs.size).toBe(5);
    }
    expect(levelAt(id, 0)).toBeUndefined();
    expect(levelAt(id, 10)).toBeUndefined();
  }
  expect(names.size).toBe(27);
  expect(themes.size).toBeGreaterThanOrEqual(12);
  expect(signatures.size).toBeGreaterThan(18);
});

test("Zhongmeng B1 faces its courtyard through a clear opening beyond the tables", () => {
  const l = levelAt("zhongmeng", -1)!;
  const { stop } = commonView(l);
  const b = new Batch();
  const labels = furniturePlan(b, l).map((sign) => sign.title);
  expect(labels).toContain("自助取餐");
  expect(labels).toContain("下沉庭院");
  expect(l.bay).toBe("dining");
  for (const s of l.stations) expect(s.v).toBeGreaterThan(liftDoor[1]);
  const mesh = b.finish(l.name);
  // A leftover service wall or a misplaced counter would block this sightline.
  const at = new Vector3(stop[0], 1.61, stop[1]);
  const ray = new Raycaster(at, new Vector3(0, 0, -1));
  const hit = ray.intersectObject(mesh)[0]!;
  expect(hit.point.z).toBeLessThan(-20);
  expect(hit.point.z).toBeGreaterThan(-22);
  mesh.geometry.dispose();
  mesh.material.dispose();
});

for (const id of ids)
  test(
    id + " walks every ordered pair of seats, lift, common area and main aisle on each floor",
    () => {
      const office = offices[id];
      for (const level of levels(id)) {
        const { stop } = commonView(level);
        expect(nearSeat(level, stop)).toBeUndefined();
        const points = [threshold, liftDoor, stop, ...level.stations.map(chairPoint)];
        const floor = {
          grade: () => level.height,
          walkable: (x: number, z: number) => clearRoom(level, ...relative({ x, z }, office)),
        };
        for (const start of points)
          for (const end of points) {
            if (start === end) continue;
            const path = aisle(level, start, end);
            expect(path.at(-1)).toEqual(end);
            const [x, z] = lobby(office, ...start);
            const pose = { x, z, yaw: 0, pitch: 0 };
            for (const q of path) {
              const [a, b]: Point = lobby(office, ...q);
              pose.yaw = Math.atan2(a - pose.x, pose.z - b);
              advance(floor, pose, 1, 0, Math.hypot(a - pose.x, b - pose.z));
              const actual = relative(pose, office);
              expect(
                Math.hypot(q[0] - actual[0], q[1] - actual[1]),
                level.label + " → " + q.join(","),
              ).toBeLessThan(0.01);
            }
          }
      }
    },
    20000,
  );
