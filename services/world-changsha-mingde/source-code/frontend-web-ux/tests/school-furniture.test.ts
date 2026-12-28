import { expect, test } from "bun:test";
import { Box3, MeshLambertMaterial, Vector3 } from "three";
import { assembly } from "../../sculta/assemblies";
import { Builder, type Library } from "../src/kit";
import { desk, deskPlan, roomSolids, type Room } from "../src/desk-plan";
import {
  classAt,
  schools,
  schoolDoors,
  schoolSolids,
  clearHeight,
  levelY,
  storey,
} from "../src/school-plan";
import { furnish } from "../src/school-furniture";
import { insideWindows } from "../src/school-windows";
import { canStand, initial, move, readSave } from "../src/navigation";
import { roomNumber } from "../src/room-numbers";
import { floorRooms, interior, visitSchool } from "../src/school-walk";

const rooms = schools.flatMap((s) => s.rooms);
function scene(low: boolean) {
  const materials = Object.fromEntries(
    ["plain", "shadow", "lacquer", "stone"].map((name) => {
      const m = new MeshLambertMaterial();
      m.name = name;
      return [name, m];
    }),
  );
  return new Builder({ materials } as unknown as Library, low);
}

const extent = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
function components(r: Room, low: boolean, detail: boolean, populated = false) {
  const b = scene(low);
  furnish(b, r, detail, populated);
  return [...b.items.values()].flatMap(({ shape, mat, colors, matrices }) =>
    matrices.map((m, i) => ({
      shape,
      finish: mat.name,
      color: colors[i]!.getHexString(),
      matrix: m.toArray(),
      bounds: extent.clone().applyMatrix4(m),
    })),
  );
}

function corridor(x: number, z: number, u: number, v: number, y: number) {
  const route = new Box3().setFromPoints([
    new Vector3(x, y + 0.001, z),
    new Vector3(u, y + 1.8, v),
  ]);
  return route.expandByVector(new Vector3(0.31, 0, 0.31));
}

function walk(r: Room) {
  const [left, right] = schoolDoors(r);
  const x = r.left + 1.94,
    near = r.front + 0.59,
    far = r.back - 0.59,
    mid = (r.front + r.back) / 2;
  return [
    [left, r.front - 0.6],
    [left, near],
    [right, near],
    [right, far],
    [x, far],
    [x, near],
    [x, mid],
    [right, mid],
    [right, r.front - 0.6],
  ] as const;
}

function routes(r: Room) {
  const path = walk(r);
  return path.slice(1).map(([x, z], i) => {
    const [u, v] = path[i]!;
    return corridor(u, v, x, z, r.y);
  });
}

test("enter by the front desk, walk every aisle and return to the same floor through the other door", () => {
  for (const room of rooms) {
    const [[x, z], ...path] = walk(room);
    const rise = room.y - levelY(0);
    const state = { ...initial(), x, z, rise };
    for (const [u, v] of path) {
      const dx = u - state.x,
        dz = v - state.z,
        distance = Math.hypot(dx, dz);
      state.yaw = Math.atan2(dx, -dz);
      const steps = Math.ceil(distance / 0.25);
      for (let i = 0; i < steps; i++) move(state, distance / (steps * 5.2), 1, 0, 0);
      expect(Math.hypot(u - state.x, v - state.z)).toBeLessThan(0.001);
      expect(state.rise).toBeCloseTo(rise, 6);
      expect(readSave(JSON.stringify({ ...state, v: 1 }))).toEqual(state);
    }
  }
});

test("both doorways connect to a full circuit and center aisle throughout each teaching wing", () => {
  for (const school of schools) {
    const walls: Box3[] = [];
    schoolSolids(school, (x, z, w, d, hi, lo = 0) => {
      walls.push(
        new Box3(new Vector3(x - w / 2, lo, z - d / 2), new Vector3(x + w / 2, hi, z + d / 2)),
      );
    });
    for (const r of school.rooms) {
      const p = deskPlan(r);
      const sideAisle = Math.min(...p.banks.map((a) => a.z - a.width / 2 - r.front));
      const centerAisle =
        2 * Math.min(...p.banks.map((a) => Math.abs(a.z - p.center) - a.width / 2));
      expect(Math.min(sideAisle, centerAisle)).toBeGreaterThan(1.12);
      for (const segment of routes(r))
        expect(
          walls.some((w) => w.intersectsBox(segment)),
          school.name + " " + r.variant,
        ).toBeFalse();
      let count = 0;
      roomSolids(r, (_x, _z, _w, _d, hi, lo) => {
        expect(lo).toBeCloseTo(r.y);
        expect(hi).toBeLessThan(r.y + 1.2);
        count++;
      });
      expect(count).toBeLessThanOrEqual(7);
    }
  }
});

test("Sculta seat pairs fit both device profiles, including aisle, floor and ceiling clearances", () => {
  for (const school of schools)
    for (const variant of [1, 2])
      for (const low of [true, false]) {
        const r = { ...school.rooms.at(-1)!, variant };
        const plan = deskPlan(r);
        const envelope = new Box3(
          new Vector3(r.left, r.y, r.front),
          new Vector3(r.right, r.y + clearHeight, r.back),
        ).expandByScalar(0.0001);
        const parts = components(r, low, true);
        const solids = parts.filter((p) => p.finish !== "shadow");
        expect(
          solids.every((p) => envelope.containsBox(p.bounds)),
          school.name,
        ).toBeTrue();
        for (const walk of routes(r))
          expect(solids.some((p) => p.bounds.intersectsBox(walk))).toBeFalse();
        const tops = parts.filter(
          (p) => p.shape === "pillar" && Math.abs(p.bounds.max.y - r.y - desk.top) < 0.0001,
        );
        const seats = parts.filter(
          (p) => p.shape === "pillar" && Math.abs(p.bounds.max.y - r.y - desk.seat) < 0.0001,
        );
        const expected = plan.xs.length * plan.banks.flatMap((b) => b.zs).length;
        expect(tops).toHaveLength(expected);
        expect(seats).toHaveLength(expected);
        const boxes: Box3[] = [];
        roomSolids(r, (x, z, w, d, hi, lo = 0) =>
          boxes.push(
            new Box3(
              new Vector3(x - w / 2, lo, z - d / 2),
              new Vector3(x + w / 2, hi, z + d / 2),
            ).expandByScalar(0.0001),
          ),
        );
        for (const p of [...tops, ...seats])
          expect(boxes.some((b) => b.containsBox(p.bounds))).toBeTrue();
        expect(parts.length).toBeLessThan(low ? 1470 : 2400);
      }
});

test("adjacent classrooms keep the same aisles while sharing two instancing batches", () => {
  const b = scene(false);
  for (const r of rooms) {
    const parts = components(r, false, false);
    expect(parts.length).toBeLessThan(200);
    for (const path of routes(r))
      expect(parts.some((p) => p.bounds.intersectsBox(path))).toBeFalse();
    furnish(b, r, false);
  }
  expect(b.items.size).toBe(2);
});

test("the E206 furniture follows its numbered second-floor room and keeps the existing doors", () => {
  const middle = schools.find(({ name }) => name === "乐诚堂中翼")!;
  const second = floorRooms(middle, 2);
  const index = second.findIndex((_, i) => roomNumber(middle, 2, i) === "E206");
  const room = second[index]!;
  expect(rooms.filter((r) => r.fitOut === "E206")).toEqual([room]);

  const state = initial(visitSchool("classroom", 2, "lecheng-middle", index + 1));
  expect(state.rise).toBe(storey);
  expect(interior(state)).toMatchObject({ id: "classroom", level: 2, area: middle.name });
  expect(classAt(middle, state.x, state.z, state.rise)).toBe(room);
  for (const x of schoolDoors(room)) {
    for (const z of [room.front - 0.6, room.front - 0.105, room.front + 0.6])
      expect(canStand(x, z, storey)).toBeTrue();
  }
  const cabinet = deskPlan(room).equipment!;
  expect(canStand(cabinet.x, cabinet.z, storey)).toBeFalse();
  const { platform } = deskPlan({ ...room, fitOut: undefined });
  expect(Math.abs(cabinet.x - platform.x) + cabinet.w / 2).toBeLessThanOrEqual(platform.w / 2);
  expect(Math.abs(cabinet.z - platform.z) + cabinet.d / 2).toBeLessThanOrEqual(platform.d / 2);
});

test("E206 retains its recessed equipment panel and curtains in both classroom tiers", () => {
  const room = rooms.find(({ fitOut }) => fitOut === "E206")!;
  const cabinet = deskPlan(room).equipment!;
  const face = cabinet.x + cabinet.w / 2;
  for (const low of [true, false])
    for (const detail of [true, false]) {
      const parts = components(room, low, detail);
      const panel = parts.find(({ color }) => color === "999c93")!;
      const slots = parts.filter(({ color }) => color === "666d65");
      const insets = slots.map(({ bounds }) => bounds.getCenter(new Vector3()));
      expect(slots).toHaveLength(16);
      expect(new Set(insets.map(({ z }) => z))).toEqual(
        new Set([cabinet.z - 0.255, cabinet.z + 0.255]),
      );
      expect(new Set(insets.map(({ y }) => y)).size).toBe(8);
      expect(panel.bounds.max.x).toBeLessThan(face - 0.03);
      expect(insets.every(({ x }) => x > panel.bounds.max.x && x < face)).toBeTrue();
      expect(parts.some(({ color }) => color === "293d34")).toBeTrue();

      const windows = scene(low);
      insideWindows(windows, room, detail);
      const folds = [...windows.items.values()].flatMap(({ colors, matrices }) =>
        matrices.filter((_, i) => colors[i]!.getHexString() === "805f43"),
      );
      expect(folds.some((m) => m.elements[14]! < cabinet.z)).toBeTrue();
      expect(folds.some((m) => m.elements[14]! > cabinet.z)).toBeTrue();
    }
});

test("both classroom styles reconstruct their transforms in strict Sculta", async () => {
  for (const variant of [1, 2]) {
    const r = { ...rooms[0]!, variant };
    const model = components(r, false, true);
    const { maxError } = await assembly("classroom" + variant, model);
    expect(maxError).toBeLessThan(0.00001);
  }
}, 20000);

test("reserving a student's notebook clears the desk without changing later chairs or desk tops", () => {
  for (const low of [true, false])
    for (const variant of [1, 2]) {
      const room = { ...rooms[0]!, variant };
      const plain = components(room, low, true),
        used = components(room, low, true, true);
      const frames = (model: typeof plain) => model.filter((p) => p.shape === "pillar");
      expect(frames(used)).toEqual(frames(plain));
      const b = scene(low);
      const seats = furnish(b, room, true, true);
      for (const seat of seats) {
        const work = new Box3(
          new Vector3(seat.x - 0.19, room.y + desk.top + 0.002, seat.z - 0.29),
          new Vector3(seat.x + 0.19, room.y + 1.01, seat.z + 0.29),
        );
        expect(used.some((p) => p.bounds.intersectsBox(work))).toBeFalse();
      }
    }
});
