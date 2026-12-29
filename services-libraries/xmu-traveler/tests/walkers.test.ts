import { expect, test } from "bun:test";
import { walkingPaths } from "../src/footpaths";
import { walkers } from "../src/walkers";

const { footpaths } = walkingPaths([[0, 0, 0, -10, 2]]);
const far = { x: 100, z: 100 };

test("a new crowd owns its walkers and places both lanes without taking a step", () => {
  const first = walkers(footpaths);
  const other = walkers(footpaths);
  expect(first.people).toEqual(other.people);
  expect(first.people[0]).not.toBe(other.people[0]);
  first.step(0, far);
  const [a, b] = first.people;
  expect(a).toMatchObject({ id: 0, x: 0.44, z: -2, distance: 0, yaw: 0, pace: 1.1 });
  expect(b).toMatchObject({ id: 1, x: -0.44, distance: 0.123, yaw: Math.PI });
  expect(b.z).toBeCloseTo(-6.477, 10);
  expect(b.stride).toBeCloseTo(1.23 * 0.986, 10);
  expect(other.people[0].x).toBe(0);
});

test("a person ahead slows a walker to a stop, then clearing the path restores pace", () => {
  const { people, step } = walkers(footpaths);
  step(0, far);
  const a = people[0];
  const ahead = () => ({ x: a.x + 0.4, z: a.z - 1 });
  step(0.1, ahead());
  expect(a.pace).toBeCloseTo(0.62, 10);
  expect(a.look).toBeCloseTo(Math.atan2(0.4, 1) * 0.6, 10);
  expect(a.distance).toBeCloseTo(0.062, 10);
  step(0.2, ahead());
  expect(a.pace).toBe(0);
  expect(a.distance).toBeCloseTo(0.062, 10);
  step(0.1, { x: a.x - 0.9, z: a.z - 1 });
  expect(a.look).toBeLessThan(0);
  expect(a.pace).toBeCloseTo(0.2, 10);
  step(0.5, far);
  expect(a.pace).toBe(1.1);
  expect(a.look).toBe(0);
  expect(a.distance).toBeCloseTo(0.632, 10);
});

test("a player beside, behind or outside the alert range has no effect", () => {
  for (const [side, ahead] of [
    [0, 0],
    [0, -1],
    [0, 3],
    [1.25, 1],
    [-1.25, 1],
  ]) {
    const { people, step } = walkers(footpaths);
    step(0, far);
    const a = people[0];
    step(0.25, { x: a.x + side, z: a.z - ahead });
    expect(a).toMatchObject({ look: 0, pace: 1.1, distance: 0.275 });
  }
});

test("the turn swings past the end of the lane and completes a full circuit", () => {
  const { people, step } = walkers(footpaths);
  const a = people[0];
  const turn = Math.PI * 0.44;
  a.distance = 8 + turn / 2;
  step(0, far);
  expect(a.x).toBeCloseTo(0, 10);
  expect(a.z).toBeCloseTo(-10.44, 10);
  expect(a.yaw).toBeCloseTo(-Math.PI / 2, 10);
  a.distance = 8 + turn;
  step(0, far);
  expect(a.x).toBeCloseTo(-0.44, 10);
  expect(a.z).toBeCloseTo(-10, 10);
  expect(a.yaw).toBeCloseTo(Math.PI, 10);
  a.distance = 2 * (10 + turn);
  step(0, far);
  expect(a).toMatchObject({ x: 0.44, z: -2, yaw: 0 });
});
