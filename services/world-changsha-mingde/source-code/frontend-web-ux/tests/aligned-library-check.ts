import { expect, test } from "bun:test";
import { MeshLambertMaterial } from "three";
import { classroom } from "../src/architecture";
import { localStops } from "../src/atlas/local-stops";
import { sideDoors } from "../src/covered-plan";
import {
  editionQuery,
  landscapeRevision,
  libraryEntryRevision,
  returnToCampus,
  revisedGround,
} from "../src/edition";
import { facadePlan, porchPlan } from "../src/gallery-plan";
import { guided } from "../src/guided";
import { hallEntrances } from "../src/hall-directory";
import { nearbyHall } from "../src/hall-plan";
import type { Builder } from "../src/kit";
import {
  libraryAisleHalf,
  libraryBrickBand,
  libraryEntrance,
  libraryPorchColumns,
  librarySouth,
  previousLibrarySouth,
} from "../src/library-entrance-plan";
import {
  airBase,
  allowed,
  cameraBlocked,
  faceLibraryApproach,
  footstep,
  initial,
  landOrFly,
  readSave,
  savedWalk,
  saveKey,
  surface,
  type State,
} from "../src/navigation";
import { clear } from "../src/path";
import { progress } from "../src/progress";
import { rad, wings } from "../src/site";
import { routesFor, trailTrip, trails } from "../src/trails";

const index = wings.findIndex(([name]) => name === "图书馆");
const wing = wings[index]!;
const { x, face, approach, interior } = librarySouth;
const oldX = previousLibrarySouth.x;

for (const low of [true, false]) {
  test(
    "brick band, signs, canopy columns, steps and both openings share the axis, low=" + low,
    () => {
      expect(libraryEntryRevision).toBe("south-entry-1");
      const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
      Object.defineProperty(globalThis, "document", {
        configurable: true,
        value: { createElement: () => ({}) },
      });
      type Part = Parameters<Builder["add"]>;
      const parts: Part[] = [];
      try {
        classroom(
          { low, add: (...p: Part) => parts.push(p), box() {}, beam() {} } as unknown as Builder,
          wing,
          index,
        );
      } finally {
        if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
        else Reflect.deleteProperty(globalThis, "document");
      }

      const brick = parts.filter((part) => part[1] === 0xaf533d).sort((a, b) => a[2] - b[2]);
      // The legacy two bays have become one band with three continuous
      // pieces and six piers around the five narrow windows.
      expect(brick).toHaveLength(revisedGround ? 9 : 2);
      const west = Math.min(...brick.map((p) => p[2] - p[5] / 2));
      const east = Math.max(...brick.map((p) => p[2] + p[5] / 2));
      expect(west).toBeCloseTo(libraryBrickBand.west);
      expect(east).toBeCloseTo(libraryBrickBand.east);
      expect(x).toBeCloseTo((west + east) / 2);
      if (revisedGround)
        expect(brick.filter((p) => Math.abs(p[5] - (east - west)) < 1e-7)).toHaveLength(3);
      else expect(x).toBeCloseTo((brick[0]![2] + brick[1]![2]) / 2);
      expect(x).toBeGreaterThan(oldX);

      const plaques = parts.filter((part) => part[9] instanceof MeshLambertMaterial);
      const south = plaques.filter((part) => part[4] > face);
      expect(south).toHaveLength(5);
      expect(south.reduce((sum, p) => sum + p[2], 0) / 5).toBeCloseTo(x);
      expect(plaques.filter((part) => part[2] < sideDoors.library.x)).toHaveLength(1);

      const columns = parts.filter(
        ([shape, , , y, z]) => shape === "pillar" && y === 0.12 && z > face,
      );
      expect(columns).toHaveLength(revisedGround ? 0 : 4);
      expect(columns.map((part) => part[2] - x).sort((a, b) => a - b)).toEqual(
        (revisedGround ? [] : [-6.4, -3.5, 3.5, 6.4]).map((offset) => expect.closeTo(offset)),
      );
      const steps = parts.filter((part) => part[1] === 0xd1c8ba && part[4] > face);
      expect(steps).toHaveLength(3);
      for (const part of steps) expect(part[2]).toBeCloseTo(x);
      const inner = parts.filter(
        (part) => part[1] === 0x8ba5aa && part[4] > face - 4 && part[4] < face,
      );
      const outer = parts.filter((part) => part[1] === 0x89a1a5 && part[4] > face);
      for (const doorway of [inner, outer]) {
        expect(doorway).toHaveLength(1);
        expect(doorway[0]![2]).toBeCloseTo(x);
      }
      expect(
        parts.some(
          (part) =>
            part[1] === 0xc87855 &&
            part[3] < 1 &&
            part[4] > face - 1 &&
            part[4] <= face &&
            Math.abs(part[2] - oldX) < part[5] / 2 + 1e-8,
        ),
      ).toBeTrue();
    },
  );
}

test("walking clears the two thresholds and the shelf; masonry, columns and canopy remain solid", () => {
  expect(clear(approach, interior)).toBeTrue();
  expect(clear(interior, approach)).toBeTrue();
  expect(clear(previousLibrarySouth.approach, previousLibrarySouth.interior)).toBeFalse();
  expect(clear([73, -84.2], [82, -84.2])).toBeTrue();
  for (const offset of [-0.9, 0.9])
    expect(clear([x + offset, approach[1]], [x + offset, interior[1]])).toBeTrue();

  const st = { ...initial(), x, z: approach[1] };
  for (let z = st.z - 0.1; z >= interior[1]; z -= 0.1) expect(footstep(st, x, z)).toBeTrue();
  expect(surface(x, face + 3.7)).toBeCloseTo(0.15);
  expect(surface(x, face + 3.5)).toBeCloseTo(0.25);
  expect(surface(x, face + 3.2)).toBeCloseTo(0.35);
  expect(surface(oldX, face + 3.7)).toBeCloseTo(surface(oldX, face + 4));
  expect(porchPlan.floor).toBeCloseTo(surface(...interior));

  for (const off of libraryPorchColumns.offsets)
    for (const sign of [-1, 1]) {
      expect(allowed(x + off * sign, face + libraryPorchColumns.collisionFront)).toBe(
        revisedGround,
      );
      expect(allowed(oldX + off * sign, face + libraryPorchColumns.collisionFront)).toBeTrue();
    }
  expect(cameraBlocked(x, 5.62, face + 3.38)).toBe(!revisedGround);
  expect(cameraBlocked(oldX, 5.62, face + 3.38)).toBeFalse();
  expect(allowed(x, face + 2.5, 5.5)).toBe(revisedGround);
  expect(allowed(x, face + 2.5, libraryEntrance.top - airBase + 0.02)).toBeTrue();
  expect(landOrFly({ ...initial(), x, z: face + 2.3 })).toBe(revisedGround);
  expect(landOrFly({ ...initial(), x, z: face + 0.6 })).toBeFalse();
  expect(allowed(x, face + 0.6, 8)).toBe(!revisedGround);
  expect(allowed(x, face + 0.8, 8)).toBeTrue();

  const plan = facadePlan(wing);
  const shelves = plan.furniture.filter((part) => part.kind === "shelves" && part.v === -3.52);
  if (revisedGround) {
    // The two west generic stacks were replaced by the south reading room.
    expect(shelves).toHaveLength(2);
    expect(shelves.every(({ u }) => u > 0)).toBeTrue();
    const room = plan.southReading!;
    expect(room).toBeDefined();
    expect(allowed(plan.x + room.rack.u, face + room.rack.v)).toBeFalse();
    for (const offset of [-0.94, 0.94]) {
      const z = face + room.center + offset;
      const a = [plan.x + room.east + 1.6, z] as const;
      const b = [plan.x + room.west + 1.05, z] as const;
      expect(clear(a, b)).toBeTrue();
      expect(clear(b, a)).toBeTrue();
    }
  } else {
    expect(plan.southReading).toBeUndefined();
    expect(shelves).toHaveLength(4);
  }
  for (const { u, v } of shelves) expect(allowed(oldX + u, face + v)).toBeFalse();
  const eastern = shelves.reduce((furthest, shelf) => (shelf.u > furthest.u ? shelf : furthest));
  expect(oldX + eastern.u - eastern.w / 2 - x).toBeCloseTo(libraryAisleHalf);
  expect(allowed(oldX + eastern.u, face + eastern.v)).toBeFalse();
});

test("R03 and R20, the map, the hall destination and its loading zone use the selected revision", () => {
  const position = (p: { x: number; z: number }) => [p.x, p.z] as const;
  expect(position(hallEntrances.find((p) => p.id === "hall-library")!)).toEqual(approach);
  expect(position(localStops.find((l) => l.place.id === "hall-library")!.place)).toEqual(interior);
  expect(nearbyHall(...approach)).toBe(wing);
  expect(nearbyHall(...previousLibrarySouth.approach)).toBeUndefined();
  expect(nearbyHall(73, -84.2)).toBe(wing);
  expect(new URL(returnToCampus, "http://localhost").searchParams.get("library")).toBe(
    "south-entry-1",
  );
  expect(new URLSearchParams(editionQuery).get("ground")).toBe(
    landscapeRevision === 8 ? "8" : null,
  );

  for (const id of ["R03", "R20"]) {
    const walk = trails.find((t) => t.id === id)!;
    expect(walk.path).toContain(approach);
    expect(walk.path).not.toContain(previousLibrarySouth.approach);
    const from = trailTrip(id, false)!;
    const back = trailTrip(id, true)!;
    expect(position(from.start)).toEqual(walk.path[0]!);
    expect(back.dest.trail).toEqual([...from.dest.trail!].reverse());
    for (let i = 1; i < walk.path.length; i++) {
      const [a, b] = [walk.path[i - 1]!, walk.path[i]!];
      expect(clear(a, b), `${id} leg ${i}: ${a} to ${b}`).toBeTrue();
      expect(clear(b, a), `${id} leg ${i}: ${b} to ${a}`).toBeTrue();
    }
    for (const trip of [from, back]) {
      for (const fps of [30, 60]) {
        const st = initial(trip.start);
        let arrived = false;
        const guide = guided(
          st,
          trip.dest,
          () => {},
          () => (arrived = true),
        )!;
        for (let frame = 0; frame < fps * 100 && guide.frame(1 / fps); frame++) {
          /* walk */
        }
        expect(arrived, `${id} at ${fps} fps from ${trip.start.name}`).toBeTrue();
        expect(position(st)).toEqual(position(trip.dest));
      }
    }
  }
  const r20 = trails.find((t) => t.id === "R20")!;
  const [viewX, viewZ] = r20.path[1]!;
  expect(r20.stops.find(([at]) => at === 1)![1] * rad).toBeCloseTo(
    Math.atan2(x - viewX, viewZ - face),
  );
  expect(
    routesFor(landscapeRevision === 8 ? "ground8" : "").find((t) => t.id === "R03")!.path[0],
  ).toEqual(approach);
  expect(routesFor("2012").find((t) => t.id === "R03")!.path[0]).toEqual(
    previousLibrarySouth.approach,
  );
});

const raw = (state: State, revision?: string) =>
  JSON.stringify({
    v: 1,
    layout: 6,
    landscape: landscapeRevision,
    libraryEntry: revision,
    ...state,
  });

test("a legacy walker and flyer recover close to the displaced poses; valid poses stay put", () => {
  const state = { ...initial(), yaw: 0.4, pitch: -0.2, dusk: true, visited: ["library"] };
  const old = { ...state, x: oldX, z: face + 0.05 };
  const flyer = { ...state, x, z: face + 2.5, altitude: 5.5, flying: true };
  if (revisedGround) {
    expect(readSave(raw(flyer))).toEqual(flyer);
    expect(readSave(raw(flyer, libraryEntryRevision))).toEqual(flyer);
  }
  for (const before of revisedGround ? [old] : [old, flyer]) {
    expect(allowed(before.x, before.z, before.altitude)).toBeFalse();
    const after = readSave(raw(before))!;
    expect(after).toBeDefined();
    expect(allowed(after.x, after.z, after.altitude)).toBeTrue();
    expect(
      Math.hypot(after.x - before.x, after.z - before.z, after.altitude - before.altitude),
    ).toBeLessThan(1);
    expect(after).toMatchObject({
      yaw: state.yaw,
      pitch: state.pitch,
      dusk: true,
      visited: ["library"],
      flying: before.flying,
    });
    expect(readSave(raw(after, libraryEntryRevision))).toEqual(after);
    expect(readSave(raw(before, libraryEntryRevision))).toBeUndefined();
  }
  const clearOld = { ...state, x: 73, z: -84.2 };
  expect(readSave(raw(clearOld))).toEqual(clearOld);
  expect(readSave(raw(clearOld, "unknown"))).toBeUndefined();
  const oldPillar = { ...state, x: oldX - 3.5, z: face + 2.1 };
  expect(allowed(oldPillar.x, oldPillar.z)).toBeTrue();
  expect(readSave(raw(oldPillar))).toBeUndefined();
});

test("autosaving a migrated state writes a revision-specific key and preserves the old record", () => {
  const legacyKey = `world-changsha-mingde.${landscapeRevision === 8 ? "ground8." : ""}walk.v1`;
  const previous = raw({ ...initial(), x: oldX, z: face + 0.05, visited: ["library"] });
  const records = new Map([[legacyKey, previous]]);
  const storage = {
    getItem: (key: string) => records.get(key) ?? null,
    setItem: (key: string, value: string) => records.set(key, value),
  };
  expect(saveKey).toBe(legacyKey.replace("walk.v1", "south-entry-1.walk.v1"));
  expect(savedWalk(storage)).toBe(previous);
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { addEventListener() {} },
  });
  try {
    const migrated = readSave(savedWalk(storage))!;
    progress(migrated, true, false, () => {}).flush(1000, true);
    expect(records.get(legacyKey)).toBe(previous);
    expect(JSON.parse(records.get(saveKey)!).libraryEntry).toBe("south-entry-1");
    expect(readSave(savedWalk(storage))).toEqual(migrated);
  } finally {
    if (oldStorage) Object.defineProperty(globalThis, "localStorage", oldStorage);
    else Reflect.deleteProperty(globalThis, "localStorage");
    if (oldWindow) Object.defineProperty(globalThis, "window", oldWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("walkers in the sealed doorway keep a clear view in either direction", () => {
  for (const yaw of [0, 0.4, -0.4, Math.PI, Math.PI - 0.4]) {
    const prior = { ...initial(), x: oldX, z: face + 0.05, yaw };
    const pose = readSave(raw(prior))!;
    expect(pose).toBeDefined();
    expect(pose.yaw).toBe(yaw);
    const turned = faceLibraryApproach(pose, JSON.parse(raw(prior)));
    expect(turned).toBe(Math.cos(yaw) > 0);
    if (turned) expect(Math.sin(pose.yaw)).toBeGreaterThan(0.75);
    else expect(pose.yaw).toBe(yaw);
    expect(Math.hypot(pose.x - prior.x, pose.z - prior.z)).toBeLessThan(1);
    for (let step = 0; step <= 10; step++) {
      const nx = pose.x + (Math.sin(pose.yaw) * step) / 10;
      const nz = pose.z - (Math.cos(pose.yaw) * step) / 10;
      expect(allowed(nx, nz)).toBeTrue();
      expect(cameraBlocked(nx, surface(nx, nz) + 1.6, nz)).toBeFalse();
    }
  }
});

test("no turn for an untouched, flying or current entrance save", () => {
  for (const before of [
    { ...initial(), x: 73, z: -84.2 },
    { ...initial(), x, z: face + 2.5, altitude: 5.5, flying: true },
    { ...initial(), x, z: -67 },
  ]) {
    const pose = readSave(raw(before))!;
    expect(faceLibraryApproach(pose, JSON.parse(raw(before)))).toBeFalse();
    expect(pose.yaw).toBe(before.yaw);
    expect(faceLibraryApproach(pose, JSON.parse(raw(pose, libraryEntryRevision)))).toBeFalse();
  }
});
