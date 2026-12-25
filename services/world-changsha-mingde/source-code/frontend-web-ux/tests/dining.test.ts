import { expect, test } from "bun:test";
import { Box3, Vector3 } from "three";
import { classroom } from "../src/architecture";
import { birthdayTable } from "../src/birthday";
import { birthdayView } from "../src/dining-places";
import { birthday, birthdaySeat } from "../src/dining-plan";
import { diningInterior, studentWindow } from "../src/dining-interior";
import { diningDisplays, displayWidth } from "../src/dining-displays";
import { counterFront, diningFloor, diningCeiling, diningRooms } from "../src/dining-plan";
import { offset } from "../src/fixtures";
import { Builder, type Library } from "../src/kit";
import { allowed, initial, landOrFly, move, readSave, surface } from "../src/navigation";
import { clear, path } from "../src/path";
import { wings, type Point } from "../src/site";

// Use the real instancing transforms for both detail levels, with a minimal
// material palette. A stub renderer would miss a leftover full-width plinth.
function builder(low: boolean) {
  const materials = Object.fromEntries(
    [
      "brick",
      "stone",
      "plain",
      "glass",
      "paving",
      "roof",
      "lantern",
      "shadow",
      "lacquer",
      "clear",
    ].map((name, id) => [name, { name, id }]),
  );
  return new Builder({ materials } as unknown as Library, low);
}

const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));

function geometry(low: boolean) {
  const b = builder(low);
  const index = wings.findIndex((w) => w[0] === "膳食堂");
  classroom(b, wings[index]!, index);
  diningInterior(b);
  const parts: Box3[] = [];
  for (const { mat, matrices } of b.items.values()) {
    if (mat.name === "shadow") continue;
    for (const matrix of matrices) parts.push(unit.clone().applyMatrix4(matrix));
  }
  return (x: number, z: number) =>
    parts.filter((p) => x > p.min.x && x < p.max.x && z > p.min.z && z < p.max.z);
}

test("both dining entrances have support, 1.8 m headroom and no solid wall across the threshold", () => {
  for (const low of [false, true]) {
    const column = geometry(low);
    for (const room of diningRooms) {
      const point = (u: number, v: number) => offset(room.frame, u, v);
      for (const v of [4.1, 1.8, 0.24, -0.14, -1.5, -3, -6, -9, counterFront(room) + 0.65]) {
        const [x, z] = point(0, v);
        const parts = column(x, z),
          floor = surface(x, z);
        expect(floor).toBeCloseTo(v > 0 ? 0.12 : diningFloor);
        expect(parts.some((p) => Math.abs(p.max.y - floor) < 0.0001)).toBeTrue();
        expect(parts.some((p) => p.min.y < floor + 1.8 && p.max.y > floor + 0.01)).toBeFalse();
        expect(allowed(x, z)).toBeTrue();
        if (v < 2) {
          expect(landOrFly({ ...initial(), x, z })).toBeFalse();
          expect(parts.some((p) => p.min.y > floor + 1.8 && p.min.y < 4.1)).toBeTrue();
        }
      }
      for (const side of [-1, 1]) {
        for (const [u, v] of [
          [room.opening + 1.47, 1.94],
          [room.opening, -0.85],
          [room.pier, room.beams[0]],
          [0, counterFront(room) - 0.35],
        ] as const) {
          const p = point(side * u, v);
          expect(allowed(...p)).toBeFalse();
          expect(column(...p).some((part) => part.max.y > 0.55 && part.min.y < 1.85)).toBeTrue();
        }
        for (const u of room.columns)
          for (const v of room.rows) {
            // The two round tables have their own fan of chairs. Check
            // the complete group including every foot in the test below.
            if (birthdaySeat(room, side * u, v)) continue;
            const p = point(side * u, v);
            expect(allowed(...p)).toBeFalse();
            expect(
              column(...p).some((part) => Math.abs(part.max.y - diningFloor - 0.757) < 0.0001),
            ).toBeTrue();
            const seat = point(side * u, v + room.tableDepth / 2 - 0.2);
            expect(allowed(...seat)).toBeFalse();
            expect(
              column(...seat).some((part) => part.max.y > 0.65 && part.max.y < 0.71),
            ).toBeTrue();
          }
      }
    }
  }
});

test("both counters and every row can be reached, saved and exited from the dining map positions", () => {
  const origins: Point[] = [
    [12, 88],
    [23.4, 78.5],
    [4.5, 107.7],
  ];
  for (const room of diningRooms) {
    const point = (u: number, v: number) => offset(room.frame, u, v);
    const door = point(0, 9.5),
      end = point(0, counterFront(room) + 0.55);
    expect(clear(door, end)).toBeTrue();
    for (const start of origins) expect(path(start, end)?.at(-1)).toEqual(end);
    for (const v of room.rows) {
      // Stop just short of either row of seats.
      expect(clear(point(-1.5, v), point(1.5, v))).toBeTrue();
    }
    const state = { ...initial(), x: door[0], z: door[1], yaw: -room.frame[2] };
    for (let i = 0; i < 90; i++) move(state, 0.06, 1, 0, 0, true);
    expect(Math.hypot(state.x - end[0], state.z - end[1])).toBeLessThan(0.35);
    expect(readSave(JSON.stringify({ v: 1, ...state }))).toEqual(state);
    expect(landOrFly(state)).toBeFalse();
    for (let i = 0; i < 60; i++) move(state, 0.06, -1, 0, 0, true);
    expect(surface(state.x, state.z)).toBeCloseTo(0.095);
  }
});

test("two round window tables each have eight supported chairs, one bouquet and a clear route", () => {
  const room = diningRooms[0];
  const positions = room.columns.flatMap((u) =>
    room.rows.filter((v) => birthdaySeat(room, -u, v)).map(() => -u),
  );
  expect(positions).toEqual([-10.25, -13.7]);
  for (const low of [true, false]) {
    const column = geometry(low);
    for (const u of positions) {
      const [x, z] = offset(room.frame, u, birthday.v);
      const envelope = new Box3(
        new Vector3(x - birthday.width / 2, diningFloor - 1e-6, z - birthday.depth / 2),
        new Vector3(x + birthday.width / 2, birthday.top, z + birthday.depth / 2),
      );
      const b = builder(low);
      birthdayTable(b, u);
      expect(allowed(x, z)).toBeFalse();
      expect(column(x, z).some((p) => Math.abs(p.max.y - diningFloor - 0.757) < 1e-5)).toBeTrue();
      let arches = 0,
        feet = 0,
        seats = 0,
        flowers = 0,
        bowls = 0,
        parts = 0;
      for (const { mat, matrices, shape, colors } of b.items.values()) {
        if (mat.name === "shadow") continue;
        expect(mat.name).toBe("plain");
        for (const [i, m] of matrices.entries()) {
          parts++;
          const part = unit.clone().applyMatrix4(m);
          const color = colors[i]!.getHex();
          expect(envelope.containsBox(part)).toBeTrue();
          if (shape === "archband") arches++;
          if (shape === "block" && Math.abs(part.min.y - diningFloor) < 1e-5) feet++;
          if (color === 0xee7235) {
            seats++;
            expect(part.min.y).toBeCloseTo(diningFloor + 0.424, 4);
            expect(allowed(m.elements[12]!, m.elements[14]!)).toBeFalse();
          }
          if (color === 0xc6ba89 || color === 0x873d28) {
            expect(part.min.y).toBeCloseTo(diningFloor + 0.757, 4);
            // Even the furthest tray corner lies inside the top's inscribed circle.
            for (const a of [-0.5, 0.5])
              for (const c of [-0.5, 0.5]) {
                const corner = new Vector3(a, 0, c).applyMatrix4(m);
                expect(Math.hypot(corner.x - x, corner.z - z)).toBeLessThan(0.74);
              }
            if (color === 0xc6ba89) flowers++;
            else bowls++;
          }
        }
      }
      expect([arches, feet, seats, flowers, bowls]).toEqual([
        8,
        32,
        8,
        1,
        u === positions[0] ? 1 : 0,
      ]);
      expect(parts).toBeLessThan(low ? 200 : 275);
    }
    for (const u of birthday.pots)
      expect(allowed(...offset(room.frame, u, birthday.potRow))).toBeFalse();
    expect(allowed(...offset(room.frame, birthday.cooler[0], birthday.cooler[1]))).toBeFalse();
  }
  const stop: Point = [birthdayView.x, birthdayView.z];
  for (const [a, c] of [
    [stop, [birthdayView.x, 89.14]],
    [
      [birthdayView.x, 89.14],
      [55.3, 89.14],
    ],
    [
      [55.3, 89.14],
      [55.3, 92.46],
    ],
    [
      [55.3, 92.46],
      [48.5, 92.46],
    ],
    [
      [51.98, 89.14],
      [51.98, 95],
    ],
    [
      [51.98, 95],
      [51.98, 104.22],
    ],
    [
      [51.98, 104.22],
      [40, 104.22],
    ],
    [[48.5, 92.46], stop],
  ] as [Point, Point][]) {
    expect(clear(a, c), a + " to " + c).toBeTrue();
    expect(clear(c, a)).toBeTrue();
  }
});

test("previous dining saves resume at the closest free aisle and preserve their camera, stamps and height", () => {
  for (const [x, z, altitude] of [
    [50.25, 89.9, 0],
    [53.7, 90.15, 0],
    [50.25, 90.94, 1.09],
    [54.32, 93.36, 0],
    [55.99, 89.1, 0],
  ] as const) {
    const state = {
      ...initial(),
      x,
      z,
      altitude,
      flying: altitude > 0,
      pitch: -0.13,
      yaw: 1.29,
      dusk: true,
      visited: ["gate", "gym"],
    };
    expect(allowed(x, z, altitude)).toBeFalse();
    for (const layout of [undefined, 2, 3, 4, 5]) {
      const saved = readSave(JSON.stringify({ v: 1, layout, ...state }))!;
      expect(allowed(saved.x, saved.z, altitude)).toBeTrue();
      expect(Math.hypot(x - saved.x, z - saved.z)).toBeLessThan(1.6);
      expect(saved).toEqual({ ...state, x: saved.x, z: saved.z });
      expect(readSave(JSON.stringify({ v: 1, layout: 6, ...saved }))).toEqual(saved);
    }
    expect(readSave(JSON.stringify({ v: 1, layout: 6, ...state }))).toBeUndefined();
  }
  for (const [x, z] of [
    [48.52, 93.15],
    [50.25, 91.6],
    [53.7, 94.7],
    [56.6, 89.02],
  ] as const)
    expect(readSave(JSON.stringify({ v: 1, layout: 5, ...initial(), x, z }))).toBeUndefined();
});

test("health corner, scale and screen stay behind the old serving line, leaving the cross aisle clear", () => {
  const room = diningRooms[0];
  const front = counterFront(room);
  for (const low of [true, false]) {
    const b = builder(low);
    diningDisplays(b, room);
    const colors = new Set<number>();
    for (const group of b.items.values())
      for (const [i, m] of group.matrices.entries()) {
        const box = unit.clone().applyMatrix4(m);
        expect(box.min.z).toBeGreaterThanOrEqual(room.frame[1] - front - 0.00001);
        expect(box.max.z).toBeLessThanOrEqual(room.frame[1] + room.depth);
        expect(box.min.y).toBeGreaterThanOrEqual(diningFloor - 0.00001);
        expect(box.max.y).toBeLessThanOrEqual(diningCeiling + 0.00001);
        expect(Math.abs(m.elements[12]! - room.frame[0])).toBeGreaterThan(
          room.half - 0.46 - displayWidth,
        );
        colors.add(group.colors[i]!.getHex());
      }
    for (const tint of [0xb5babb, 0x8c928f, 0xbc362d, 0x9bd1bc])
      expect(colors.has(tint)).toBeTrue();
    const end = room.half - 0.44 - displayWidth / 2;
    const a = offset(room.frame, -end, front + 0.91),
      c = offset(room.frame, end, front + 0.91);
    expect(clear(a, c)).toBeTrue();
    for (const [x, z] of [a, c]) {
      const st = { ...initial(), x, z, visited: ["gate"] };
      expect(readSave(JSON.stringify({ ...st, v: 1, layout: 2 }))).toEqual(st);
    }
  }
});

test("older flights below the original fourth-storey eaves resume outside the new three-storey roof", () => {
  for (const [x, z] of [
    [22.2, 110],
    [57.65, 110],
    [40, 87.2],
    [40, 132.7],
  ] as const) {
    const st = { ...initial(), x, z, flying: true, altitude: 14, dusk: true, visited: ["gate"] };
    expect(allowed(x, z, st.altitude)).toBeFalse();
    const saved = readSave(JSON.stringify({ v: 1, layout: 2, ...st }))!;
    expect(saved).toEqual({ ...st, altitude: saved.altitude });
    expect(saved.altitude).toBeCloseTo(16.46);
    const lower = readSave(JSON.stringify({ v: 1, layout: 2, ...st, altitude: 11 }))!;
    expect(lower.altitude).toBeCloseTo(10.58);
    expect(allowed(x, z, lower.altitude)).toBeTrue();
    expect(allowed(x, z, saved.altitude)).toBeTrue();
    expect(readSave(JSON.stringify({ v: 1, layout: 5, ...saved }))).toEqual(saved);
    expect(readSave(JSON.stringify({ v: 1, layout: 5, ...st }))).toBeUndefined();
    expect(readSave(JSON.stringify({ v: 1, layout: 2, ...st, x: 40, z: 110 }))).toBeUndefined();
    expect(readSave(JSON.stringify({ v: 1, layout: 2, ...st, altitude: 15.5 }))).toBeUndefined();
  }
});

test("the three photographed student signs stay in order with only the two legible numbers", () => {
  const labels = Array.from({ length: diningRooms[0].stations }, (_, i) => studentWindow(i));
  expect(labels.slice(1, 4)).toEqual([
    { title: "半份菜窗口" },
    { title: "免辣窗口", number: 14 },
    { title: "低油低盐窗口", number: 13 },
  ]);
  expect(labels.flatMap((label) => (label.number === undefined ? [] : [label.number]))).toEqual([
    14, 13,
  ]);
});

test("window glass clears the serving ledge, dishes sit behind it and only the north hall reflects its lamps", () => {
  const room = diningRooms[0],
    face = room.frame[1] - counterFront(room);
  for (const low of [false, true]) {
    const b = builder(low);
    diningInterior(b);
    const batches = [...b.items.values()];
    const boxes = (finish: string, shape: string) =>
      batches
        .filter((g) => g.mat.name === finish && g.shape === shape)
        .flatMap((g) => g.matrices.map((m) => unit.clone().applyMatrix4(m)));
    const panes = boxes(low ? "clear" : "glass", "block").filter(
      (q) => q.min.z > face && q.max.z < face + 0.2,
    );
    expect(panes).toHaveLength(room.stations);
    const metal = boxes("brushed steel", "block").find(
      (b) => b.max.x - b.min.x > 26 && b.min.y < 1.1,
    )!;
    const stacks = boxes("plain", "column").filter(
      (q) => q.min.y > 2.16 && q.min.z > face && q.max.z < face + 1.23,
    );
    for (const [i, pane] of panes.entries()) {
      expect(pane.min.y - metal.max.y).toBeGreaterThan(0.8);
      expect(pane.max.y).toBeCloseTo(3.5);
      expect(pane.max.z - pane.min.z).toBeLessThan(0.05);
      if (i === 0 || i === panes.length - 1) continue;
      const dishes = stacks.filter((q) => q.min.x > pane.min.x && q.max.x < pane.max.x);
      expect(dishes.length).toBeGreaterThanOrEqual(12);
      expect(dishes.every((q) => q.min.z > pane.max.z && q.max.y < pane.max.y)).toBeTrue();
    }
    const patches = batches.filter((g) => g.mat.name === "mark" && g.shape === "panel");
    expect(patches).toHaveLength(1);
    expect(patches[0]!.mat.transparent).toBeTrue();
    expect(patches[0]!.mat.depthWrite).toBeFalse();
    const ceilingLights = boxes("lantern", "block").filter(
      (q) => q.min.y > diningCeiling - 0.2 && q.min.z < face,
    );
    const reflected = boxes("mark", "panel");
    expect(ceilingLights).toHaveLength(2 * room.rows.length * room.columns.length);
    expect(reflected).toHaveLength(ceilingLights.length);
    for (const q of reflected) {
      const p = q.getCenter(new Vector3());
      expect(q.min.y).toBeGreaterThan(diningFloor);
      expect(q.max.y).toBeLessThan(diningFloor + 0.006);
      expect(
        ceilingLights.filter((box) => {
          const c = box.getCenter(new Vector3());
          return Math.hypot(c.x - p.x, c.z - p.z) < 1e-4;
        }),
      ).toHaveLength(1);
    }
  }
});
