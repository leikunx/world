import { revisedGround } from "../src/edition";
import { librarySouth } from "../src/library-entrance-plan";
import { test, expect } from "bun:test";
import { clear } from "../src/path";
import { allowed, initial, landOrFly, move, readSave, surface } from "../src/navigation";
import { departure, lunch } from "../src/covered-tour";
import { sideDoors, linkPiers } from "../src/covered-plan";
import { guided } from "../src/guided";
import { line, type Point } from "../src/site";
import { interior } from "../src/school-walk";

const main: Point[] = [[departure.x, departure.z], ...lunch.trail!, [lunch.x, lunch.z]];
const branches: Record<string, Point[]> = {
  成德楼南翼: [
    [78, -136.5],
    [78, -127.5],
    [85.02643, -127.5],
    [85.02643, -124.8],
  ],
  达材楼: [
    [68.8, -136.36],
    [68.8, -140],
    [60, -140],
    [60, -147.8],
    [52.50269, -147.8],
    [52.50269, -145.1],
  ],
  乐诚堂北翼: [
    [68.8, -69.45],
    [60, -69.45],
    [60, -80.5],
    [55.47577, -80.5],
    [55.47577, -78.2],
  ],
  乐诚堂中翼: [
    [65.86, -34],
    [60.5, -34],
    [60.5, -38],
    [54.22227, -38],
    [54.22227, -35.3],
  ],
  乐诚堂南翼: [
    [63, 0.67],
    [54.46038, 0.67],
    [54.46038, 3.2],
  ],
  长廊转角: [
    [63, 13.9],
    [68.5, 13.9],
    [68.5, 16.25],
    [68.34, 19.98],
    [62, 20],
    [58, 20],
  ],
  宿舍北楼: [
    [57.45, 51.18],
    [61, 51.18],
    [61, 48.8],
  ],
  宿舍中楼: [
    [58, 71.8],
    [60.5, 71.8],
    [60.5, 76.1],
    [85.61, 76.1],
    [85.61, 85],
  ],
  宿舍南楼: [
    [85.61, 85],
    [124, 85],
    [124, 117],
    [83.99, 117],
    [83.99, 120],
  ],
  图书馆: [
    [68.8, -84.2],
    [82.7, -84.2],
    [82.7, -80],
    [librarySouth.x, -80],
    [librarySouth.x, -72],
  ],
  四箴堂: [
    [68.5, 16.25],
    [82, 16.25],
    [82, 11.4],
    [110, 11.4],
    [110, 0.4],
  ],
};

test("the west portal clears the paved width but keeps both supports and the east pier solid", () => {
  // The crossing joins the north arcade on a slant. Check the whole usable
  // width at the mouth, including the previous failed approach at Z = -119.
  const a = line(470178252).at(-2)!;
  const b = line(470178252).at(-1)!;
  const slope = (b[1] - a[1]) / (b[0] - a[0]);
  for (let i = 0; i <= 40; i++) {
    const x = b[0] - i * 0.1;
    const z = b[1] - i * 0.1 * slope;
    for (const dz of [-1.2, -0.6, 0, 0.6, 1.2]) {
      expect(allowed(x, z + dz), String([x, z + dz])).toBeTrue();
    }
  }
  for (const [x, z] of [
    [67, -113.5],
    [67, -124.3],
    [70.6, -118.9],
  ] as const)
    expect(allowed(x, z)).toBeFalse();
  expect(allowed(67, -118.9, 3)).toBeFalse();
  expect(allowed(67, -118.9, 1.5)).toBeTrue();
});

test("the open paths across the north grove lead into the covered walk in either direction", () => {
  walkLegs(
    {
      教学北路与长廊交点: [
        [-4, -119],
        [5, -119],
        [32, -119],
        [47, -119],
        [68.78, -119],
        [68.78, -111],
      ],
      教学北路折线: line(470178252),
      达材楼前小路: line(470178253),
    },
    false,
  );
});

function walkLegs(routes: Record<string, Point[]>, sheltered: boolean) {
  for (const [name, route] of Object.entries(routes)) {
    const st = { ...initial(), x: route[0]![0], z: route[0]![1] };
    for (const [x, z] of [...route.slice(1), ...route.slice(0, -1).reverse()]) {
      const from: Point = [st.x, st.z];
      expect(clear(from, [x, z]), name).toBeTrue();
      const d = Math.hypot(x - st.x, z - st.z);
      const n = Math.ceil(d / 0.1);
      st.yaw = Math.atan2(x - st.x, st.z - z);
      for (let i = 0; i < n; i++) {
        const y = surface(st.x, st.z);
        move(st, d / (5.2 * n), 1, 0, 0);
        // The exposed part of the library steps is past the stone drip
        // edge plus the player's 31 cm clearance. Check both sides of it.
        const onOpenStep =
          revisedGround && name === "图书馆" && st.z >= librarySouth.face + 0.446 + 0.31;
        if (
          Math.abs(surface(st.x, st.z) - y) > 0.22 ||
          (sheltered && landOrFly({ ...st }) !== onOpenStep)
        )
          throw new Error(name + " step or roof at " + [st.x, st.z]);
      }
      expect(st.x, name).toBeCloseTo(x, 4);
      expect(st.z, name).toBeCloseTo(z, 4);
      expect(readSave(JSON.stringify({ v: 1, layout: 3, ...st }))).toEqual(st);
    }
  }
}

test("walk every sheltered leg both ways, with continuous steps, roof clearance and reloads", () => {
  walkLegs({ 成德楼至食堂: main, ...branches }, true);
  for (const [x, z] of linkPiers) expect(allowed(x, z)).toBeFalse();
  for (const { x, z } of Object.values(sideDoors)) {
    for (const side of [-1, 1]) {
      expect(clear([x - 2, z + side * 0.65], [x + 1.6, z + side * 0.65])).toBeTrue();
      expect(allowed(x, z + side * 1.32)).toBeFalse();
    }
  }
});

test("lunch always starts in the classroom and finishes in the dining aisle without a jump", () => {
  for (const fps of [24, 60, 90]) {
    const st = initial(departure);
    expect(interior(st)?.id).toBe("classroom");
    const visits: string[] = [];
    const trip = guided(
      st,
      lunch,
      () => {},
      (p) => visits.push(p.id),
    )!;
    const full = trip.waypoint()!.metres;
    expect(full).toBeGreaterThan(290);
    expect(trip.waypoint()).toMatchObject({ x: departure.x, z: -147.5 });
    let steps = 0,
      distance = 0;
    for (; steps < 75 * fps; steps++) {
      const { x, z } = st;
      if (!trip.frame(1 / fps)) break;
      const d = Math.hypot(st.x - x, st.z - z);
      distance += d;
      if (Math.abs(trip.waypoint()!.metres + distance - full) > 1e-5)
        throw new Error("distance does not follow the bends at " + [x, z]);
      if (d > 6.81 / fps || st.rise || st.flying || !allowed(st.x, st.z))
        throw new Error("invalid movement at " + [x, z]);
    }
    expect(distance).toBeGreaterThan(290);
    expect(visits).toEqual(["student-dining"]);
    expect([st.x, st.z]).toEqual([lunch.x, lunch.z]);
  }
});

test("save migration only moves old poses obstructed by a new threshold, support, bench or eaves", () => {
  for (const [x, z, altitude] of [
    [63.67, 18.66, 0],
    [80.4, -85.9, 0],
    [79.4, 14.6, 0],
    [55.9, 42.2, 0],
    [65.9, -136, 2.1],
    [55.1, 19.1, 2.1],
    [40, 83, 3.5],
  ] as const) {
    const st = {
      ...initial(),
      x,
      z,
      altitude,
      flying: altitude > 0,
      dusk: true,
      visited: ["walk", "gate"],
    };
    expect(allowed(x, z, altitude), String([x, z])).toBeFalse();
    const migrated = readSave(JSON.stringify({ ...st, v: 1, layout: 2 }))!;
    expect(migrated).toBeDefined();
    expect(allowed(migrated.x, migrated.z, migrated.altitude)).toBeTrue();
    expect(Math.hypot(migrated.x - x, migrated.z - z, migrated.altitude - altitude)).toBeLessThan(
      4,
    );
    expect(migrated).toMatchObject({
      dusk: true,
      visited: st.visited,
      yaw: st.yaw,
      pitch: st.pitch,
      flying: st.flying,
    });
    expect(readSave(JSON.stringify({ ...st, v: 1, layout: 3 }))).toBeUndefined();
    expect(readSave(JSON.stringify({ ...migrated, v: 1, layout: 3 }))).toEqual(migrated);
  }
});

test("old pillar edges, recessed rear doors and low canopy flights have somewhere to resume", () => {
  for (const [x, z] of [
    [67, -130.315],
    [70.6, -134.485],
  ] as const) {
    const st = { ...initial(), x, z };
    expect(allowed(x, z)).toBeFalse();
    const pose = readSave(JSON.stringify({ v: 1, layout: 2, ...st }))!;
    expect(allowed(pose.x, pose.z)).toBeTrue();
    expect(Math.hypot(x - pose.x, z - pose.z)).toBeLessThan(0.26);
  }
  for (const x of [122.1, 122.48, 125.33, 125.68]) {
    const st = { ...initial(), x, z: 92.93 };
    expect(readSave(JSON.stringify({ v: 1, layout: 2, ...st }))).toEqual(st);
  }
  const hover = { ...initial(), x: 58.28, z: 73.89, flying: true, altitude: 1.42 };
  const saved = readSave(JSON.stringify({ v: 1, layout: 2, ...hover }))!;
  expect(saved).toEqual({ ...hover, altitude: 1.17 });
  expect(allowed(saved.x, saved.z, saved.altitude)).toBeTrue();
});
