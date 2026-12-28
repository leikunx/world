import { expect, test } from "bun:test";
import { MeshBasicMaterial } from "three";
import { quadrangle } from "../src/courts";
import { arcadeRevision, landscapeRevision } from "../src/edition";
import { guided } from "../src/guided";
import { Builder, type Library } from "../src/kit";
import { allowed, footstep, initial, jump, readSave, surface } from "../src/navigation";
import {
  northCourtBeds,
  northCourtPaving,
  northCourtSoil,
  northCourtTop,
  northCourtZ,
} from "../src/north-court-plan";
import { c, findPlace, s, type Point } from "../src/site";
import { routesFor, trailTrip } from "../src/trails";
import { placeWhite } from "../src/white-layout";

const central: Point = [38, -53.9];
const west: Point = [23, -54.71];
const north: Point = [24, -66];
const materials = Object.fromEntries(
  ["plain", "stone", "grass", "leaves", "paving", "lantern"].map((name) => [
    name,
    new MeshBasicMaterial({ name }),
  ]),
);

test("the two estimated planting envelopes cut the hard paving in both detail levels", () => {
  for (const low of [true, false]) {
    const b = new Builder({ materials } as unknown as Library, low);
    quadrangle(b, northCourtZ);
    function topAt(material: string, [x, z]: Point) {
      let highest = -Infinity;
      for (const { mat, matrices } of b.items.values()) {
        if (mat.name !== material) continue;
        for (const { elements: m } of matrices) {
          if (Math.abs(x - m[12]) > m[0] / 2 + 1e-8 || Math.abs(z - m[14]) > m[10] / 2 + 1e-8)
            continue;
          highest = Math.max(highest, m[13] + m[5] / 2);
        }
      }
      return highest;
    }
    for (const point of [central, west]) {
      expect(topAt("paving", point)).toBe(-Infinity);
      expect(topAt("grass", point)).toBeCloseTo(northCourtSoil, 8);
      expect(allowed(...point)).toBeFalse();
      expect(allowed(...point, 1)).toBeTrue();
    }
    for (const [x, z] of [north, [38, -66], [29.75, -54.71], [49.6, -58], [8, -66]] as Point[]) {
      expect(topAt("paving", [x, z])).toBeCloseTo(northCourtTop, 8);
      expect(topAt("grass", [x, z])).toBe(-Infinity);
      expect(surface(x, z)).toBeCloseTo(northCourtTop, 8);
      expect(allowed(x, z)).toBeTrue();
    }
    for (const bed of northCourtBeds) {
      const center = (bed.north + bed.south) / 2;
      expect(allowed(bed.east + 0.2, center)).toBeFalse();
      expect(allowed(bed.east + 0.42, center)).toBeTrue();
    }
  }
});

test("the white model uses the same two footprints", () => {
  const beds: Point[] = [];
  placeWhite({}, (key, color, x = 0, _y = 0, z = 0) => {
    if (key === "slab" && color === 0xc1c8b1) beds.push([c * x + s * z, -s * x + c * z]);
  });
  for (const bed of northCourtBeds) {
    expect(
      beds.some(
        ([x, z]) =>
          Math.hypot(x - (bed.west + bed.east) / 2, z - (bed.north + bed.south) / 2) < 1e-8,
      ),
    ).toBeTrue();
  }
});

test("the independent guide goes both ways on clear hard ground", () => {
  for (const reverse of [false, true]) {
    const { start, dest } = trailTrip("N014", reverse)!;
    const st = initial(start);
    const log: string[] = [];
    let arrived = false;
    const tour = guided(
      st,
      dest,
      (line) => log.push(line),
      () => {
        arrived = true;
      },
    )!;
    for (let frame = 0; frame < 1800; frame++) {
      const previous = surface(st.x, st.z);
      const active = tour.frame(1 / 60);
      expect(allowed(st.x, st.z), String([st.x, st.z])).toBeTrue();
      expect(Math.abs(surface(st.x, st.z) - previous)).toBeLessThan(0.171);
      if (!active) break;
    }
    expect(arrived, log.join(" / ")).toBeTrue();
    expect([st.x, st.z]).toEqual([dest.x, dest.z]);
  }
  const player = { ...initial(), x: 31.04, z: -55 };
  expect(footstep(player, 31.22, -55)).toBeFalse();
  expect([player.x, player.z]).toEqual([31.04, -55]);
});

test("the garden stamp and all three walking directions share the same paved stop", () => {
  const garden = findPlace("garden")!;
  expect([garden.x, garden.z]).toEqual([...north]);
  const st = initial();
  jump(st, garden);
  expect([st.x, st.z]).toEqual([...north]);
  expect(allowed(st.x, st.z)).toBeTrue();

  for (const id of ["R01", "R02", "R07"]) {
    const { start } = trailTrip(id, id !== "R02")!;
    expect([start.x, start.z]).toEqual([...north]);
    expect(allowed(start.x, start.z)).toBeTrue();
    expect(
      routesFor("plan")
        .find((r) => r.id === id)!
        .path.at(id === "R02" ? 0 : -1),
    ).toEqual(central);
  }
  for (const edition of ["", "plan", "memory", "2012"]) {
    expect(routesFor(edition)).toHaveLength(24);
    expect(routesFor(edition).some(({ id }) => id === "N014")).toBeFalse();
  }
});

test("valid pre-correction poses displaced by a planter keep stamps, direction and travel mode", () => {
  for (const [x, z] of [central, west]) {
    for (const altitude of [0, 0.25]) {
      const previous = {
        ...initial(),
        x,
        z,
        altitude,
        flying: altitude > 0,
        yaw: 1.2,
        pitch: -0.2,
        dusk: true,
        visited: ["gate", "garden"],
        v: 1,
        layout: 6,
        landscape: arcadeRevision,
      };
      const restored = readSave(JSON.stringify(previous));
      expect(restored).toMatchObject({
        yaw: previous.yaw,
        pitch: previous.pitch,
        dusk: true,
        altitude,
        flying: previous.flying,
        visited: previous.visited,
      });
      expect(allowed(restored!.x, restored!.z, altitude)).toBeTrue();
      expect(
        northCourtPaving.some(
          ({ west, east, north, south }) =>
            restored!.x > west && restored!.x < east && restored!.z > north && restored!.z < south,
        ),
      ).toBeTrue();
      expect(Math.hypot(restored!.x - x, restored!.z - z)).toBeLessThan(10);
      expect(
        readSave(JSON.stringify({ ...previous, landscape: landscapeRevision })),
      ).toBeUndefined();
    }
  }
  const save = { ...initial(), x: 39.9, z: -60.95, v: 1, layout: 6, landscape: arcadeRevision };
  expect(readSave(JSON.stringify(save))).toBeUndefined();
  const clear = { ...save, x: north[0], z: north[1] };
  expect(readSave(JSON.stringify(clear))).toMatchObject({ x: clear.x, z: clear.z });
});
