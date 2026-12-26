import { test, expect } from "bun:test";
import { Box3, Vector3 } from "three";
import { gym } from "../src/field-plan";
import { laterBend } from "../src/edition";
import { gallery } from "../src/gallery-plan";
import {
  allowed,
  canStand,
  initial,
  jump,
  move,
  readSave,
  landOrFly,
  surface,
  type State,
} from "../src/navigation";
import { interior, visitSchool } from "../src/school-walk";
import {
  schoolBridge,
  schools,
  schoolDoors,
  levelY,
  storey,
  support,
  flight,
  projects,
  type School,
} from "../src/school-plan";
import { clear } from "../src/path";
import { teachingWing } from "../src/school-shell";
import { Builder, type Library } from "../src/kit";
import { east, wings } from "../src/site";

function stand(x: number, z: number, rise = 0) {
  expect(canStand(x, z, rise), [x, z, rise].join(", ")).toBeTrue();
  return { ...initial(), x, z, rise };
}
const saved = (st: State) => readSave(JSON.stringify({ v: 1, ...st }));

function walk(st: State, x: number, z: number, run = false) {
  const start = [st.x, st.z, st.rise].join(", ");
  st.yaw = Math.atan2(x - st.x, st.z - z);
  let n = 0;
  while (Math.hypot(st.x - x, st.z - z) > 1e-5 && ++n < 1300) {
    const { x: a, z: b, rise } = st;
    const dt = Math.min(
      n % 4 === 0 ? 0.069 : 0.026,
      Math.hypot(st.x - x, st.z - z) / (run ? 9.62 : 5.2),
    );
    move(st, dt, 1, 0, 0, run);
    if (a === st.x && b === st.z) break;
    if (
      Math.abs(st.rise - rise) > Math.hypot(a - st.x, b - st.z) * 0.545 + 0.00001 ||
      !canStand(st.x, st.z, st.rise)
    )
      throw Error("discontinuous or blocked step " + [st.x, st.z, st.rise]);
  }
  expect(
    Math.hypot(st.x - x, st.z - z),
    "from " + start + " to " + x + ", " + z + " stopped at " + [st.x, st.z, st.rise],
  ).toBeLessThan(0.00002);
}

test("all stair runs are continuous on foot or sprinting in both directions with restorable intermediate landings", () => {
  for (const p of schools)
    for (const run of [false, true]) {
      const s = p.stair,
        z = p.face + 1.32;
      const st = stand(s.up, z);
      const route = [s.up, s.down];
      for (const direction of [1, -1]) {
        if (direction < 0) route.reverse();
        for (let k = 0; k < p.n - 1; k++) {
          const base = direction > 0 ? k : p.n - 1 - k;
          walk(st, route[0]!, z, run);
          walk(st, route[0]!, s.start + 0.83, run);
          expect(st.rise).toBeCloseTo(
            storey * base + (direction * 0.83 * flight.riser) / flight.tread,
            4,
          );
          expect(saved(st)).toEqual(st);
          expect(landOrFly(st)).toBeFalse();
          walk(st, route[0]!, s.landing, run);
          expect(st.rise).toBeCloseTo((base + 0.5 * direction) * storey);
          expect(interior(st)?.id).toBe("stairs");
          expect(saved(st)).toEqual(st);
          walk(st, route[1]!, s.landing, run);
          expect(st.rise).toBeCloseTo((base + 0.5 * direction) * storey);
          walk(st, route[1]!, z, run);
          expect(st.rise).toBeCloseTo((base + direction) * storey);
          expect(saved(st)).toEqual(st);
        }
      }
      expect(st.rise).toBe(0);
    }
});

test("railings and the missing runs at the top and bottom cannot be bypassed or mistaken for flight", () => {
  for (const p of schools) {
    const s = p.stair;
    const middle = (s.turn + s.start) / 2;
    for (const side of [-1, 1]) {
      const state = stand(side < 0 ? s.up : s.down, middle, storey * (side < 0 ? 0.25 : 0.75));
      state.yaw = (-side * Math.PI) / 2;
      for (let i = 0; i < 12; i++) move(state, 0.1, 1, 0, 0, true);
      expect((state.x - s.x) * side).toBeGreaterThan(0.35);
    }
    expect(support(s.up, s.start + 0.2, (p.n - 1) * storey)).toBeUndefined();
    expect(support(s.down, s.start + 0.2, 0)).toBeUndefined();
    expect(allowed(s.up, s.start + 0.8)).toBeFalse();
    for (let k = 1; k < p.n; k++) {
      const st = stand(p.left + p.pitch / 2, p.face + 1, k * storey);
      for (let i = 0; i < 8; i++) move(st, 0.09, 1, 0, 0, true);
      expect(st.z).toBeGreaterThan(p.face + 0.38);
      expect(st.rise).toBeCloseTo(k * storey);
      expect(landOrFly(st)).toBeFalse();
      expect(saved({ ...st, rise: st.rise + 0.11 })).toBeUndefined();
      expect(saved({ ...st, x: east.x, z: east.z })).toBeUndefined();
      expect(saved({ ...st, altitude: 22, flying: true })).toBeUndefined();
      jump(st, east);
      expect(st.rise).toBe(0);
    }
  }
});
test("gallery runs connect every classroom door to its own stairwell on all five levels", () => {
  for (const p of schools) {
    for (let k = 0; k < p.n; k++) {
      const lane = p.face + 1.25;
      const st = stand(p.left + 0.86, lane, k * storey);
      for (const r of p.rooms.filter((r) => r.y === levelY(k))) {
        for (const x of schoolDoors(r)) {
          walk(st, x, lane, true);
          walk(st, x, r.front + 0.65, true);
          expect(interior(st)?.id).toBe("classroom");
          expect(saved(st)).toEqual(st);
          walk(st, x, lane, true);
        }
        expect(canStand((r.left + r.right) / 2, r.front - 0.06, k * storey)).toBeFalse();
        expect(canStand(r.right - 1.05, r.back + 0.03, k * storey)).toBeFalse();
      }
      walk(st, p.right - 0.92, lane, true);
      walk(st, p.stair.up, lane, true);
    }
  }
});
test("covered ground passages open across wings while low sills and clock piers remain solid", () => {
  for (const p of schools)
    for (const link of p.passages) {
      const x = link.a + 0.5 * p.pitch;
      expect(clear([x, p.face - 0.72], [x, p.rear + 0.72]), p.name + " " + x).toBeTrue();
      const st = stand(x, p.face - 0.72);
      walk(st, x, p.rear + 0.72, true);
      walk(st, x, p.face - 0.72);
    }
  for (const dir of [-1, 1]) {
    expect(clear([71, -34 + dir * 13.1], [71, -34 + dir * 37.1])).toBeTrue();
    for (let i = 0; i < 5; i++) {
      const z = -34 + dir * (14.8 + i * 5.2);
      expect(clear([65.52, z], [77.6, z])).toBe(i % 2 === 1);
      expect(allowed(67.15, z + 2.6 * dir)).toBeFalse();
    }
  }
});
test("both directions across Chengde's return and through the projected northern balconies", () => {
  const { north, south, left } = schoolBridge;
  for (let k = 0; k < schoolBridge.n; k++) {
    const st = stand(left + 2.26, north - 1, k * storey);
    walk(st, left + 2.26, south + 1.22);
    walk(st, left + 2.26, north - 1);
    expect(st.rise).toBeCloseTo(k * storey);
    if (k > 0) expect(canStand(left, (north + south) / 2 + 1, k * storey)).toBeFalse();
  }
  const p = schools[0]!;
  for (let i = 0; i < p.bays; i++) {
    const x = p.left + (i + 0.5) * p.pitch;
    expect(canStand(x, p.rear + 0.58, storey)).toBe(projects(p, 1, i));
  }
});
test("direct classroom and stair links resolve on the requested floor, with invalid levels returning to ground", () => {
  for (let k = -1; k < 7; k++)
    for (const key of ["classroom", "stairs", "passage"]) {
      const st = initial(visitSchool(key, k));
      const level = k < 1 || k > 5 || key === "passage" ? 1 : k;
      expect(interior(st)?.id).toBe(key);
      expect(interior(st)?.level).toBe(level);
      expect(saved(st)).toEqual(st);
      expect(surface(st.x, st.z)).toBeCloseTo(gallery.floor);
    }
});

function assembly(p: School, low: boolean) {
  const materials = Object.fromEntries(
    ["plain", "stone", "gallery", "floor", "lantern", "brick", "clear", "glass"].map((name, id) => [
      name,
      { name, id },
    ]),
  );
  const b = new Builder({ materials } as unknown as Library, low);
  teachingWing(b, wings.find((w) => w[0] === p.name)!);
  const bounds = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
  const stair = { a: p.stair.a, b: p.stair.b };
  return [...b.items.values()]
    .flatMap((part) => part.matrices.map((m) => bounds.clone().applyMatrix4(m)))
    .filter((box) => box.max.x >= stair.a && box.min.x <= stair.b);
}
test("Sculta stair landings and treads have real support and headroom without a leftover slab", () => {
  for (const p of schools) {
    const s = p.stair;
    for (const low of [false, true]) {
      const parts = assembly(p, low);
      for (let k = 0; k < p.n - 1; k++) {
        for (const x of [s.up, s.down]) {
          for (let i = 0; i <= flight.count; i++) {
            const z = i < flight.count ? s.start + (i + 0.5) * flight.tread : s.landing;
            const y = gallery.floor + support(x, z, (k + (x < s.x ? 0.25 : 0.75)) * storey)!;
            const column = parts.filter(
              (b) => b.min.x <= x && b.max.x >= x && b.min.z <= z && b.max.z >= z,
            );
            // Tilted soffits project into the stairwell's AABB. Check their
            // actual plane separately from the horizontal slab test.
            const level = column.filter((b) => b.max.y - b.min.y < 0.4);
            expect(
              level.some((b) => Math.abs(b.max.y - y) < flight.riser * 0.55),
              p.name + " " + [x, y, z],
            ).toBeTrue();
            expect(level.some((b) => b.min.y < y + 1.96 && b.max.y > y + 0.125)).toBeFalse();
          }
        }
      }
    }
  }
});

import { guided } from "../src/guided";
import { places } from "../src/site";
test("the guide finds both door reveals and descends from any floor, a half landing or either return", () => {
  const stops = [
    initial(visitSchool("classroom", 5)),
    initial(visitSchool("stairs", 3)),
    stand(schoolBridge.left + 2, schoolBridge.north + 1.8, storey * 2),
  ];
  for (const p of schools) {
    const r = p.rooms.at(-1)!;
    stops.push(stand(r.right - 1.05, (r.front + r.back) / 2, storey * 4));
    stops.push(stand(p.stair.x, p.stair.landing, storey * 1.5));
    stops.push(stand(p.stair.up, (p.stair.start + p.stair.turn) / 2, storey * 0.25));
  }
  const garden = places.find((p) => p.id === "garden")!;
  for (const st of stops) {
    const start = [st.x, st.z, st.rise].join(", ");
    const log: string[] = [];
    const route = guided(st, garden, (msg) => log.push(msg));
    expect(route, start).toBeDefined();
    for (let n = 0; n < 3000 && route!.frame(0.08); n++) {
      if (!canStand(st.x, st.z, st.rise)) throw Error("unreachable step " + start);
    }
    expect(log.at(-1), start + " stopped at " + [st.x, st.z, st.rise]).toBe("已到达 · 教学内院");
    expect(st.rise).toBe(0);
    expect([st.x, st.z]).toEqual([garden.x, garden.z]);
  }
}, 20000);

test("v1 players displaced by new supports keep their stamps and resume nearby", () => {
  const { rise, ...legacy } = initial();
  const saved = { v: 1, ...legacy, visited: ["gate", "clock", "garden"], dusk: true };
  for (const [x, z] of [
    [55, -37],
    [75, -71],
    [76.175, -73.1],
    [-59, gym.start + 0.1],
    [74.5, -135.5],
    [74.5, -132.5],
    [26.5, -26],
  ] as const) {
    const old = { ...saved, x, z };
    expect(allowed(x, z)).toBeFalse();
    const result = readSave(JSON.stringify(old))!;
    expect(result.visited).toEqual(old.visited);
    expect(result.dusk).toBeTrue();
    expect(result.yaw).toBe(old.yaw);
    expect(result.rise).toBe(0);
    expect(canStand(result.x, result.z, 0)).toBeTrue();
    expect(Math.hypot(x - result.x, z - result.z)).toBeLessThanOrEqual(3.001);
    expect(readSave(JSON.stringify({ ...old, rise }))).toBeUndefined();
    expect(readSave(JSON.stringify({ ...old, visited: ["foreign"] }))).toBeUndefined();
    expect(readSave(JSON.stringify({ ...old, altitude: -1 }))).toBeUndefined();
  }
  expect(readSave(JSON.stringify(saved))).toEqual({
    ...initial(),
    dusk: true,
    visited: saved.visited,
  });
  expect(readSave(JSON.stringify({ ...saved, x: 99, z: -34 }))).toBeUndefined();
});

test("the old stair toe is now a walkable street and no longer displaces a visitor", () => {
  if (!laterBend) return;
  const { rise, ...legacy } = initial();
  const pose = {
    ...legacy,
    v: 1,
    visited: ["gate", "clock", "garden"],
    x: -59,
    z: 3.5,
    dusk: true,
  };
  expect(allowed(pose.x, pose.z)).toBeTrue();
  for (const save of [pose, { ...pose, rise }])
    expect(readSave(JSON.stringify(save))).toMatchObject({
      x: pose.x,
      z: pose.z,
      yaw: pose.yaw,
      visited: pose.visited,
      dusk: true,
    });
});

test("a v1 low flight under the old gallery resumes in clear air without a floor jump", () => {
  const { rise, ...legacy } = initial();
  const old = { v: 1, ...legacy, x: 44.75, z: -38, flying: true, altitude: 1 };
  const restored = readSave(JSON.stringify(old))!;
  expect(restored.flying).toBeTrue();
  expect(restored.altitude).toBe(1);
  expect(restored.rise).toBe(rise);
  expect(allowed(restored.x, restored.z, restored.altitude)).toBeTrue();
  expect(Math.hypot(restored.x - old.x, restored.z - old.z)).toBeLessThan(2);
  expect(readSave(JSON.stringify({ ...old, rise }))).toBeUndefined();
});
