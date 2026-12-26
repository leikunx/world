import { expect, test } from "bun:test";
import routeSurvey from "../../../test/dataset/现状路线.json";
import { annexLocal, portalCore, portalSteps, stairLeft, stairTop, wings } from "../src/annex-plan";
import { portal } from "../src/annex-portal";
import { annexWall } from "../src/annex-wall";
import { landscapeRevision } from "../src/edition";
import { pitchY } from "../src/field-plan";
import { offset } from "../src/fixtures";
import type { Facade } from "../src/kit";
import { allowed, footstep, initial, readSave, surface } from "../src/navigation";

test("080 track walls reach the run-off and the pale bay has two rows of five narrow windows", () => {
  const middle = wings[1];
  for (const low of [true, false]) {
    const pieces: Parameters<Facade>[] = [];
    annexWall((...part) => pieces.push(part), low, middle, false);
    expect(pieces.some((p) => p[3] < pitchY && p[5] === middle.w && p[6] > 6)).toBeTrue();
    const glass = pieces.filter((part) => part[8] === "glass");
    expect(glass).toHaveLength(10);
    expect(new Set(glass.map((part) => part[3])).size).toBe(2);
    expect(glass.every((part) => part[5] < 0.8 && part[6] > 1.2)).toBeTrue();
  }
  for (const wing of wings.slice(1)) {
    const face = -wing.d / 2;
    for (const u of [-4, 0, 4]) {
      const approach = offset(wing.frame, u, face - 0.55);
      expect(surface(...approach)).toBeCloseTo(pitchY, 5);
      expect(allowed(...approach)).toBeTrue();
      expect(allowed(...offset(wing.frame, u, face + 0.1))).toBeFalse();
    }
  }
});

test("080 broad steps reach the west-facing glazed doors and stop at the brick wall", () => {
  const frame = wings[0].frame;
  const start = offset(frame, -3.15, -0.75);
  const st = { ...initial(), x: start[0], z: start[1] };
  const pieces: Parameters<Facade>[] = [];
  portal((...part) => pieces.push(part), false);
  const glass = pieces.filter(
    (part) => part[8] === "glass" && part[2] < portalCore && part[5] < 0.12,
  );
  expect(glass.length).toBeGreaterThan(24);
  expect(Math.max(...glass.map((part) => part[3] + part[6]))).toBeGreaterThan(7.5);
  for (const { from, to, rise } of portalSteps) {
    // The perimeter of the closed door is reserved for the walking capsule.
    const u = Math.min((from + to) / 2, -1.12);
    const [x, z] = offset(frame, u, -0.75);
    expect(footstep(st, x, z)).toBeTrue();
    expect(surface(x, z)).toBeCloseTo(pitchY + rise, 5);
  }
  expect(surface(st.x, st.z)).toBeCloseTo(pitchY + stairTop, 5);
  expect(footstep(st, ...offset(frame, portalCore, -0.75))).toBeFalse();
});

test("080 the stair guard blocks both sides while the track and stair approaches stay open", () => {
  const frame = wings[0].frame;
  const outside = offset(frame, -1.2, stairLeft - 0.84);
  const inside = offset(frame, -1.2, stairLeft + 0.45);
  const stepSide = offset(frame, -1.2, stairLeft + 0.06);
  const trackSide = offset(frame, -1.2, stairLeft - 0.18);
  expect(surface(...outside)).toBeCloseTo(pitchY, 5);
  expect(surface(...inside)).toBeCloseTo(pitchY + stairTop, 5);
  expect(allowed(...outside)).toBeTrue();
  expect(allowed(...inside)).toBeTrue();
  expect(footstep({ ...initial(), x: outside[0], z: outside[1] }, ...stepSide)).toBeFalse();
  expect(footstep({ ...initial(), x: inside[0], z: inside[1] }, ...trackSide)).toBeFalse();
  expect(allowed(...offset(frame, -1.2, stairLeft - 0.5))).toBeFalse();
  for (const { from, to } of portalSteps) {
    const u = Math.min((from + to) / 2, -1.16);
    expect(allowed(...offset(frame, u, stairLeft - 0.075))).toBeFalse();
    expect(allowed(...offset(frame, u, stairLeft + 0.45))).toBeTrue();
  }
});

test("080 a save displaced by the stair guard keeps its level, facing and visits", () => {
  const frame = wings[0].frame;
  for (const v of [stairLeft - 0.02, stairLeft + 0.03]) {
    const [x, z] = offset(frame, -1.2, v);
    const kept = {
      yaw: -1.072,
      pitch: 0.34,
      altitude: 0,
      flying: false,
      dusk: true,
      visited: ["gate"],
    };
    const save = { ...initial(), ...kept, x, z, v: 1, layout: 6, landscape: 7 };
    expect(allowed(x, z)).toBeFalse();
    const recovered = readSave(JSON.stringify(save))!;
    expect(recovered).toMatchObject(kept);
    expect(allowed(recovered.x, recovered.z)).toBeTrue();
    expect(surface(recovered.x, recovered.z)).toBeCloseTo(surface(x, z), 5);
    expect(Math.hypot(recovered.x - x, recovered.z - z)).toBeLessThan(0.65);
    expect(readSave(JSON.stringify({ ...save, landscape: landscapeRevision }))).toBeUndefined();
  }
});

test("080 displaced edition-6 saves move off the collision without losing view or visits", () => {
  const wing = wings[1];
  const [x, z] = offset(wing.frame, 0, -wing.d / 2 + 0.1);
  const facing = {
    altitude: 0.8,
    flying: true,
    yaw: 1.26,
    pitch: -0.13,
    visited: ["gate"],
    dusk: true,
  };
  expect(allowed(x, z, facing.altitude)).toBeFalse();
  const old = { ...initial(), x, z, v: 1, layout: 6, landscape: 6, ...facing };
  const recovered = readSave(JSON.stringify(old))!;
  expect(recovered).toMatchObject(facing);
  expect(allowed(recovered.x, recovered.z, recovered.altitude)).toBeTrue();
  expect(Math.hypot(recovered.x - x, recovered.z - z)).toBeLessThan(1);
  expect(
    Math.abs(annexLocal(wing.frame, recovered.x, recovered.z)[1] + wing.d / 2),
  ).toBeGreaterThan(0.3);
});

test("X01 can follow every frozen leg of the south bend on foot in each direction", () => {
  const route = routeSurvey.补测.find((candidate) => candidate.编号 === "X01")!;
  for (const reverse of [false, true]) {
    const path = [...route.路点];
    if (reverse) path.reverse();
    const [x, z] = path[0]!;
    const st = { ...initial(), x: x!, z: z! };
    for (const [endX, endZ] of path.slice(1)) {
      const { x, z } = st;
      const n = Math.ceil(Math.hypot(endX! - x, endZ! - z) / 0.075);
      for (let i = 1; i <= n; i++) {
        const previous = surface(st.x, st.z);
        expect(footstep(st, x + ((endX! - x) * i) / n, z + ((endZ! - z) * i) / n)).toBeTrue();
        expect(Math.abs(surface(st.x, st.z) - previous)).toBeLessThan(0.25);
      }
    }
    expect(st.flying).toBeFalse();
    expect(st.x).toBeCloseTo(path.at(-1)![0]!, 5);
    expect(st.z).toBeCloseTo(path.at(-1)![1]!, 5);
  }
});
