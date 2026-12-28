import { expect, test } from "bun:test";
import { Material } from "three";
import {
  interiorCollisionRevision,
  landscapeRevision,
  libraryEntryRevision,
  revisedGround,
} from "../src/edition";
import { facadePlan, porchPlan } from "../src/gallery-plan";
import { facade, type Builder } from "../src/kit";
import { librarySouth } from "../src/library-entrance-plan";
import { readingRoom } from "../src/library-room";
import { allowed, headroom, initial, readSave, surface } from "../src/navigation";
import { clear } from "../src/path";
import { wings } from "../src/site";

const wing = wings.find(([name]) => name === "图书馆")!;
const plan = facadePlan(wing);
const { face, interior } = librarySouth;
type Part = Parameters<Builder["add"]>;

function recordRoom(low: boolean) {
  const before = Object.getOwnPropertyDescriptor(globalThis, "document");
  const ignore = () => {};
  const getContext = () => new Proxy({}, { get: () => ignore });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({ getContext }) },
  });
  try {
    const parts: Part[] = [];
    readingRoom(
      facade({ add: (...part: Part) => parts.push(part) } as unknown as Builder, plan.x, face, 0),
      plan,
      low,
    );
    return parts;
  } finally {
    if (before) Object.defineProperty(globalThis, "document", before);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

if (revisedGround) {
  const room = plan.southReading!;
  const { x } = plan;
  const world = (u: number, v: number) => [x + u, face + v] as const;
  const at = (a: number, b: number) => Math.abs(a - b) < 1e-8;

  for (const low of [true, false]) {
    test(`south reading room preserves the photographed structure (low=${low})`, () => {
      const parts = recordRoom(low);
      const rack = room.rack;
      const journals = parts.filter(
        ([shape, , u, , , , , , yaw, finish]) =>
          shape === "block" &&
          at(u, x + rack.u + 0.164) &&
          yaw === Math.PI / 2 &&
          finish instanceof Material,
      );
      expect(journals).toHaveLength(30);
      expect(new Set(journals.map((part) => part[3])).size).toBe(6);
      expect(new Set(journals.map((part) => part[4])).size).toBe(5);
      expect(
        parts.filter(
          (part) => part[1] === 0x87908c && at(part[2], x + rack.u) && part[6] === 0.024,
        ),
      ).toHaveLength(5);

      const tables = parts.filter((part) => part[1] === 0xc5894a && part[6] === 0.065);
      expect(tables).toHaveLength(9);
      expect(new Set(tables.map((part) => part[4])).size).toBe(3);
      expect(tables.every((part) => part[5] > 3 * part[7])).toBeTrue();

      const panes = parts.filter((part) => part[9] === "clear");
      expect(panes.filter((part) => at(part[4], face + room.south))).toHaveLength(7);
      expect(panes.filter((part) => at(part[4], face + room.north))).toHaveLength(4);
      for (const side of [room.north, room.south]) {
        const header = parts.find((part) => at(part[4], face + side) && part[5] === room.length);
        expect(header).toBeDefined();
        expect(
          parts.some(
            (part) =>
              at(part[4], face + side) &&
              part[5] === room.length &&
              at(part[3] + part[6], porchPlan.soffit),
          ),
        ).toBeTrue();
      }

      const ducts = parts.filter((part) => part[1] === 0x303637 && part[3] === room.duct.y);
      for (const main of room.duct.mains) {
        const cross = ducts.filter((part) => at(part[2], x + main));
        expect(cross).toHaveLength(8);
        expect(cross.reduce((sum, part) => sum + part[7], 0)).toBeCloseTo(room.roomWidth - 0.29);
        for (const branch of room.duct.branches) {
          const center = face + branch;
          expect(
            ducts.some(
              (part) =>
                at(part[4], center) &&
                at(part[2] + part[5] / 2, x + main - room.duct.mainWidth / 2),
            ),
          ).toBeTrue();
          expect(
            ducts.some(
              (part) =>
                at(part[4], center) &&
                at(part[2] - part[5] / 2, x + main + room.duct.mainWidth / 2),
            ),
          ).toBeTrue();
        }
      }
      const grilles = parts.filter(
        (part) => part[0] === "panel" && part[5] === 0.213 && part[9] instanceof Material,
      );
      expect(grilles).toHaveLength(10);
      expect(grilles.every((part) => part[3] < room.duct.y)).toBeTrue();
    });
  }

  test("the room furniture, walls and overhead ducts have collision and leave two ground aisles", () => {
    for (const { u, v } of [room.rack, ...room.tables]) expect(allowed(...world(u, v))).toBeFalse();
    const middle = (room.west + room.east) / 2;
    for (const wall of [room.north, room.south])
      expect(allowed(...world(middle, wall))).toBeFalse();
    for (const offset of [-0.99, -0.89, 0.89, 0.99]) {
      const v = room.center + offset;
      const near = world(room.east + 1.6, v);
      const far = world(room.west + 1.05, v);
      expect(clear(near, far)).toBeTrue();
      expect(clear(far, near)).toBeTrue();
    }
    for (const u of room.duct.mains) {
      const under = world(u, room.center - 0.94);
      expect(headroom(...under, 0)).toBeTrue();
      expect(headroom(...under, 0.8)).toBeFalse();
    }
    expect(clear(interior, [101, -84])).toBeTrue();
    expect(clear([101, -84], [82, -84.2])).toBeTrue();
    expect(clear([82.7, -80], [librarySouth.x, -80])).toBeTrue();
  });

  test("prior saves displaced by the reading room keep their floors and view", () => {
    for (const [x, z, altitude] of [
      [95.12, -77.075, 0], // A table in a former aisle.
      [90, -79.51, 0], // The new window wall.
      [95.12, -77.075, 0.38], // Existing low flight under the library ceiling.
    ] as const) {
      const original = {
        ...initial(),
        x,
        z,
        altitude,
        flying: altitude > 0,
        yaw: 0.66,
        pitch: -0.04,
        dusk: true,
        visited: ["library"],
      };
      const prior = {
        v: 1,
        layout: 6,
        landscape: landscapeRevision,
        libraryEntry: libraryEntryRevision,
        ...original,
      };
      expect(allowed(original.x, original.z, original.altitude)).toBeFalse();
      const restored = readSave(JSON.stringify(prior))!;
      expect(restored).toBeDefined();
      expect(restored).toMatchObject({
        yaw: original.yaw,
        pitch: original.pitch,
        dusk: original.dusk,
        flying: original.flying,
        altitude: original.altitude,
        rise: original.rise,
        visited: original.visited,
      });
      expect(surface(restored.x, restored.z)).toBe(surface(original.x, original.z));
      expect(allowed(restored.x, restored.z, restored.altitude)).toBeTrue();
      expect(Math.hypot(restored.x - original.x, restored.z - original.z)).toBeLessThan(1.2);
      const tagged = { ...prior, interiors: interiorCollisionRevision };
      expect(readSave(JSON.stringify(tagged))).toBeUndefined();
      expect(readSave(JSON.stringify({ ...tagged, ...restored }))).toEqual(restored);
    }

    const prior = {
      ...initial(),
      v: 1,
      layout: 6,
      landscape: landscapeRevision,
      libraryEntry: libraryEntryRevision,
    };
    // This point was in the old generic stack and still intersects new fixtures.
    expect(readSave(JSON.stringify({ ...prior, x: 90, z: -77.17 }))).toBeUndefined();
    // A saved path outside the refit does not move.
    const clearSave = { ...prior, x: 107, z: -89.8 };
    expect(readSave(JSON.stringify(clearSave))).toMatchObject({ x: clearSave.x, z: clearSave.z });
  });
}
