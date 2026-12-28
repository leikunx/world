import { expect, test } from "bun:test";
import { MeshBasicMaterial } from "three";
import {
  landscapeRevision,
  libraryEntryRevision,
  revisedGround,
  treeRevision,
} from "../src/edition";
import { gallery } from "../src/gallery-plan";
import { Builder, type Library } from "../src/kit";
import {
  allowed,
  canStand,
  footstep,
  initial,
  readSave,
  surface,
  type State,
} from "../src/navigation";
import { northCourtTop } from "../src/north-court-plan";
import { clear } from "../src/path";
import { schools, storey } from "../src/school-plan";
import { teachingGallery } from "../src/school-shell";
import type { Point } from "../src/site";

const wing = schools.find(({ name }) => name === "乐诚堂北翼")!;
const openingLanes = [23, 41];
const projectingLanes = [13, 32, 50.5];
const front = wing.rear + 1.14;
const materials = Object.fromEntries(
  ["brick", "stone", "plain", "gallery", "lantern"].map((name) => [
    name,
    new MeshBasicMaterial({ name }),
  ]),
);

function meshesAt(x: number, z: number, low: boolean) {
  const builder = new Builder({ materials } as unknown as Library, low);
  teachingGallery(builder, wing, 1);
  return [...builder.items.values()]
    .filter(({ shape }) => shape === "block")
    .flatMap(({ mat, matrices }) =>
      matrices
        .filter(
          ({ elements: m }) => Math.abs(x - m[12]) < m[0] / 2 && Math.abs(z - m[14]) < m[10] / 2,
        )
        .map(({ elements: m }) => ({
          finish: mat.name,
          top: m[13] + m[5] / 2,
          base: m[13] - m[5] / 2,
        })),
    );
}

test("court parapets follow the three projections and their two recessed bays retain upper brickwork", () => {
  for (const low of [true, false]) {
    for (const x of projectingLanes) {
      const masonry = meshesAt(x, front, low).filter(({ finish }) => finish === "brick");
      expect(masonry.some(({ base }) => Math.abs(base - gallery.floor) < 0.001)).toBe(
        revisedGround,
      );
      expect(
        masonry.some(({ base }) => Math.abs(base - gallery.floor - storey) < 0.001),
      ).toBeTrue();
      expect(allowed(x, front)).toBe(!revisedGround);
      expect(canStand(x, front - 0.48, storey)).toBeTrue();
      expect(canStand(x, front, storey)).toBeFalse();
    }
    for (const x of openingLanes) {
      const masonry = meshesAt(x, wing.rear, low).filter(({ finish }) => finish === "brick");
      expect(masonry.some(({ base }) => Math.abs(base - gallery.floor) < 0.001)).toBeFalse();
      expect(
        masonry.some(({ base }) => Math.abs(base - gallery.floor - storey) < 0.001),
      ).toBeTrue();
      for (const offset of [0.4, 0.95]) {
        const z = wing.rear + offset;
        const tread = Math.max(
          ...meshesAt(x, z, low)
            .filter(({ top }) => top < 0.4)
            .map(({ top }) => top),
        );
        if (revisedGround || offset < gallery.step) expect(tread).toBeCloseTo(surface(x, z), 5);
        else expect(tread).toBe(-Infinity);
      }
    }
  }
  const westReturn = wing.left + wing.pitch;
  const returnZ = wing.rear + 0.83;
  const state = { ...initial(), x: westReturn - 0.8, z: returnZ };
  expect(footstep(state, westReturn, returnZ)).toBe(!revisedGround);
});

test("both court stair lanes walk into the north gallery and back past the nosings", () => {
  for (const x of openingLanes) {
    for (const direction of [-1, 1]) {
      const z = wing.rear - direction * 1.75;
      const state = { ...initial(), x, z };
      const levels = new Set<number>();
      for (let step = 0; step <= 70; step++) {
        const previous = surface(state.x, state.z);
        expect(footstep(state, x, z + direction * step * 0.05)).toBeTrue();
        const next = surface(state.x, state.z);
        expect(Math.abs(next - previous)).toBeLessThan(0.171);
        levels.add(next);
      }
      expect(levels.has(gallery.floor)).toBeTrue();
      expect(levels.has(gallery.tread)).toBeTrue();
      if (revisedGround) {
        const expected = [northCourtTop, gallery.tread, 0.2125, gallery.floor];
        if (direction > 0) expected.reverse();
        expect(levels.size).toBe(expected.length);
        [...levels].forEach((level, i) => expect(level).toBeCloseTo(expected[i]!, 5));
      }
    }
  }
});

test("the undercroft reaches its original landing and turns along the gallery to the court steps", () => {
  const undercroft = wing.passages.find(({ type }) => type === "under")!;
  const x = undercroft.a + wing.pitch / 2;
  const crossing = openingLanes[0]!;
  const route: Point[] = [
    [x, wing.face - 0.72],
    [x, wing.rear + 0.72],
    [x, wing.rear - 0.78],
    [crossing, wing.rear - 0.78],
    [crossing, wing.rear + 1.75],
  ];
  if (revisedGround) expect(surface(x, wing.rear + 0.72)).toBe(gallery.floor);
  expect(allowed(x, wing.rear + 0.85)).toBe(!revisedGround);
  for (const points of [route, [...route].reverse()]) {
    const [start, ...waypoints] = points;
    const state = { ...initial(), x: start![0], z: start![1] };
    for (const [u, v] of waypoints) {
      const { x: a, z: b } = state;
      expect(clear([a, b], [u, v])).toBeTrue();
      const count = Math.ceil(Math.hypot(u - a, v - b) / 0.07);
      for (let i = 1; i <= count; i++)
        expect(footstep(state, a + ((u - a) * i) / count, b + ((v - b) * i) / count)).toBeTrue();
    }
  }
});

function save(state: State, landscape: number) {
  return JSON.stringify({
    v: 1,
    layout: 6,
    landscape,
    libraryEntry: libraryEntryRevision,
    ...state,
  });
}

test("reload preserves valid gallery and courtyard states and relocates only displaced legacy poses", () => {
  const base = { ...initial(), yaw: 1.12, pitch: -0.27, dusk: true, visited: ["garden"] };
  const open = { ...base, x: openingLanes[0]!, z: front - 0.35 };
  expect(readSave(save(open, landscapeRevision))).toEqual(open);
  expect(readSave(save(open, treeRevision))).toEqual(open);

  const rail = { ...base, x: projectingLanes[0]!, z: front };
  const lowFlight = { ...base, x: 12, z: wing.rear + 0.59, altitude: 0.06, flying: true };
  for (const state of [rail, { ...rail, altitude: 0.25, flying: true }, lowFlight]) {
    const restored = readSave(save(state, treeRevision));
    if (!revisedGround) {
      expect(restored).toEqual(state);
      continue;
    }
    expect(readSave(save(state, landscapeRevision))).toBeUndefined();
    expect(restored).toBeDefined();
    expect({ ...restored, x: state.x, z: state.z }).toEqual(state);
    expect(Math.hypot(restored!.x - state.x, restored!.z - state.z)).toBeLessThan(1.4);
    expect(allowed(restored!.x, restored!.z, restored!.altitude)).toBeTrue();
    expect(readSave(save(restored!, landscapeRevision))).toEqual(restored);
  }

  const insidePier = { ...base, x: wing.left + wing.pitch, z: wing.rear + 0.15 };
  expect(readSave(save(insidePier, treeRevision))).toBeUndefined();
});
