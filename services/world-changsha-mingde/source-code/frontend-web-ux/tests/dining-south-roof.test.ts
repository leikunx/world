import { expect, test } from "bun:test";
import { Box3, MeshLambertMaterial, Vector3 } from "three";
import { classroom } from "../src/architecture";
import { revisedGround } from "../src/edition";
import { Builder, type Library } from "../src/kit";
import {
  airBase,
  allowed,
  cameraBlocked,
  footstep,
  initial,
  move,
  readSave,
} from "../src/navigation";
import { line, wings } from "../src/site";

const normalized = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
function buildingParts(name: string, low: boolean) {
  const materials = Object.fromEntries(
    [
      "plain",
      "brick",
      "stone",
      "glass",
      "gallery",
      "roof",
      "paving",
      "lantern",
      "shadow",
      "clear",
      "lacquer",
    ].map((name) => [name, new MeshLambertMaterial({ name })]),
  );
  const builder = new Builder({ materials } as unknown as Library, low);
  const index = wings.findIndex((wing) => wing[0] === name);
  classroom(builder, wings[index]!, index);
  return [...builder.items.values()].flatMap(({ shape, mat, matrices }) =>
    matrices.map((matrix) => ({
      shape,
      finish: mat.name,
      bounds: normalized.clone().applyMatrix4(matrix),
    })),
  );
}

for (const low of [true, false]) {
  test(`the dining roof reaches the short house only in the current model, low=${low}`, () => {
    const dining = buildingParts("膳食堂", low);
    const extension = dining.find(({ finish, bounds }) => finish === "roof" && bounds.max.z > 139);
    if (!revisedGround) {
      expect(extension).toBeUndefined();
      return;
    }
    const shortHouse = buildingParts("教师公寓", low);
    const slope = shortHouse.find(({ shape, finish }) => shape === "gable" && finish === "roof")!;
    expect(extension!.bounds.min.x).toBeCloseTo(33.175);
    expect(extension!.bounds.max.x).toBeGreaterThan(slope.bounds.min.x);
    expect(extension!.bounds.max.x).toBeLessThan(slope.bounds.max.x - 30);
    expect(extension!.bounds.max.z).toBeGreaterThan(slope.bounds.min.z);
    expect(extension!.bounds.max.y).toBeLessThan(slope.bounds.min.y);
    const main = dining.find(
      ({ finish, bounds }) => finish === "roof" && bounds.max.z > 132 && bounds.max.z < 133,
    )!;
    expect(main.bounds.max.z).toBeCloseTo(extension!.bounds.min.z);
  });
}

function restore(x: number, z: number, altitude: number) {
  const state = {
    ...initial(),
    x,
    z,
    altitude,
    flying: altitude > 0,
    dusk: true,
    visited: ["gate"],
  };
  return {
    state,
    loaded: readSave(JSON.stringify({ ...state, v: 1, layout: 6, landscape: 10 })),
  };
}

test("the south walk and pedestrian saves can pass under and beside the projected roof", () => {
  const way = line(470178234);
  const route = [[48, 135] as const, ...way];
  const state = initial();
  Object.assign(state, { x: 48, z: 135 });
  for (const path of [route, [...route].reverse()]) {
    for (let i = 1; i < path.length; i++) {
      const [u, v] = path[i - 1]!;
      const [x, z] = path[i]!;
      const steps = Math.ceil(Math.hypot(x - u, z - v) / 0.15);
      for (let step = 1; step <= steps; step++)
        expect(
          footstep(state, u + ((x - u) * step) / steps, v + ((z - v) * step) / steps),
        ).toBeTrue();
    }
  }
  expect(state).toMatchObject({ x: 48, z: 135, rise: 0 });
  const saved = restore(48, 135, 0);
  expect(saved.loaded).toEqual(saved.state);
});

test("the new roof blocks low flight and the camera while leaving clear space above and below", () => {
  const x = 48,
    z = 136;
  const top = 15.75;
  expect(allowed(x, z, 11)).toBeTrue();
  expect(allowed(x, z, top - airBase - 0.01)).toBe(!revisedGround);
  expect(allowed(x, z, top - airBase + 0.01)).toBeTrue();
  expect(allowed(59, z, 14)).toBeTrue();
  expect(allowed(x, z, 40)).toBeTrue();
  expect(cameraBlocked(x, 15.5, z)).toBe(revisedGround);
  expect(cameraBlocked(x, 10, z)).toBeFalse();

  const state = { ...initial(), x: 59, z, yaw: -Math.PI / 2, altitude: 14, flying: true };
  move(state, 0.1, 1, 0, 0);
  if (revisedGround) expect(state.x).toBeGreaterThanOrEqual(57.75);
  else expect(state.x).toBeCloseTo(57.1);
  state.altitude = 40;
  move(state, 0.1, 1, 0, 0);
  expect(state.x).toBeLessThan(57);
});

test("old flight saves clipped by the roof retain facing, progress and plan position", () => {
  for (const [altitude, clear] of [
    [11.7, 11.57],
    [15.5, 15.67],
  ] as const) {
    const { state, loaded } = restore(48, 136, altitude);
    expect(loaded).toBeDefined();
    expect(loaded).toEqual({ ...state, altitude: loaded!.altitude });
    expect(loaded!.altitude).toBeCloseTo(revisedGround ? clear : altitude);
    expect(allowed(state.x, state.z, loaded!.altitude)).toBeTrue();
  }
  for (const altitude of [10, 17, 40]) {
    const { state, loaded } = restore(48, 136, altitude);
    expect(loaded).toEqual(state);
  }
  expect(restore(45, 130, 14).loaded).toBeUndefined();
});
