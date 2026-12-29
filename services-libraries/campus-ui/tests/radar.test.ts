import { expect, test } from "bun:test";
import { createRadar } from "../src/radar";

function setup() {
  const calls: unknown[][] = [];
  const ctx = new Proxy(
    {},
    {
      set(_, key, value) {
        calls.push([key, value]);
        return true;
      },
      get(_, key) {
        return (...args: unknown[]) => calls.push([key, ...args]);
      },
    },
  ) as CanvasRenderingContext2D;
  const rotations: string[] = [];
  const arrow = {
    style: {
      set transform(angle: string) {
        rotations.push(angle);
      },
    },
  } as HTMLElement;
  return {
    ...createRadar(ctx, arrow, (chart) => calls.push(["chart", chart])),
    calls,
    rotations,
  };
}

const start = { x: 3, z: -4, yaw: 0 };
const goal = { x: 3, z: -9 };
const next = { x: 6, z: 0 };

test("draw the goal even before a local chart or route is ready", () => {
  const { drawMap, calls, rotations } = setup();
  drawMap(start, [], goal, 0.5);
  expect(calls).toEqual([
    ["fillStyle", "#93aa7c"],
    ["fillRect", 0, 0, 272, 272],
    ["save"],
    ["translate", 136, 136],
    ["scale", 0.5, 0.5],
    ["translate", -3, 4],
    ["beginPath"],
    ["arc", 3, -9, 16, 0, 2 * Math.PI],
    ["fillStyle", "#ffc143"],
    ["fill"],
    ["lineWidth", 6],
    ["strokeStyle", "#663c23"],
    ["stroke"],
    ["restore"],
  ]);
  expect(rotations).toEqual([]);
});

test("paint the chart under the ordered route and keep both strokes at screen width", () => {
  const { drawMap, calls } = setup();
  const chart = {} as HTMLCanvasElement;
  drawMap(start, [next, goal], goal, 2, chart);
  expect(calls[6]?.[1]).toBe(chart);
  expect(calls.slice(4)).toEqual([
    ["scale", 2, 2],
    ["translate", -3, 4],
    ["chart", chart],
    ["beginPath"],
    ["moveTo", 3, -4],
    ["lineTo", 6, 0],
    ["lineTo", 3, -9],
    ["lineJoin", "round"],
    ["lineCap", "round"],
    ["lineWidth", 5],
    ["strokeStyle", "#70431e"],
    ["stroke"],
    ["lineWidth", 3],
    ["strokeStyle", "#ffdb64"],
    ["stroke"],
    ["beginPath"],
    ["arc", 3, -9, 4, 0, 2 * Math.PI],
    ["fillStyle", "#ffc143"],
    ["fill"],
    ["lineWidth", 1.5],
    ["strokeStyle", "#663c23"],
    ["stroke"],
    ["restore"],
  ]);
});

test("point at the first waypoint and count only the supplied legs", () => {
  const { updateBearing, calls, rotations } = setup();
  expect(updateBearing(start, [next], goal)).toBe(5);
  expect(updateBearing(start, [next, { x: 6, z: 4 }, { x: 3, z: 4 }], goal)).toBe(12);
  expect(updateBearing(start, [], goal)).toBe(5);
  expect(updateBearing(start, [{ x: 3, z: -6 }], goal)).toBe(2);
  expect(updateBearing(start, [], start)).toBe(0);
  expect(rotations).toEqual(["rotate(2.498rad)", "rotate(0.000rad)"]);
  expect(calls).toEqual([]);
});

test("cache each arrow independently at three decimals as the player turns", () => {
  const a = setup(),
    b = setup();
  for (const yaw of [0.1231, 0.1234, 0.1236, 0.1236, 0.1231]) {
    a.updateBearing({ ...start, yaw }, [], goal);
  }
  b.updateBearing({ ...start, yaw: 0.1231 }, [], goal);
  expect(a.rotations).toEqual(["rotate(-0.123rad)", "rotate(-0.124rad)", "rotate(-0.123rad)"]);
  expect(b.rotations).toEqual(["rotate(-0.123rad)"]);
  expect(a.calls).toEqual([]);
});
