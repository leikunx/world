import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { Game, type Point } from "../src/pages/home/game";
import { gatePoint, gates } from "../src/pages/home/gates";
import { qunxianGateApproach, qunxianPassage } from "../src/pages/home/qunxian-passage";
import { worldSections } from "../src/pages/home/scenery";
import { walkClear, walkingRoute } from "../src/pages/home/walking-route";

const gate = gates.find((entry) => entry.id === "qunxian")!;
const c = Math.cos(gate.yaw);
const s = Math.sin(gate.yaw);

function district(high: boolean) {
  const game = new Game();
  const context = new Proxy(
    {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  );
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Include the canopy, queue, planters and perimeter collisions.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function route(game: Game, start: Point, end: Point) {
  game.player = { ...start, yaw: 0 };
  const generator = walkingRoute(game, end);
  let next = generator.next();
  while (!next.done) next = generator.next();
  expect(next.value?.at(-1)).toEqual(end);
  return next.value!;
}

function local(point: Point) {
  const x = point.x - gate.x;
  const z = point.z - gate.z;
  return { u: x * c - z * s, v: x * s + z * c };
}

function usesSideOpening(start: Point, line: Point[]) {
  return line.some((point, i) => {
    const { u, v } = local(line[i - 1] ?? start);
    const next = local(point);
    if (v < 0 === next.v < 0) return false;
    const crossing = u + (v * (next.u - u)) / (v - next.v);
    return crossing > 9.9 && crossing < 12;
  });
}

for (const high of [false, true]) {
  test(`Qunxian side passage clears the gate and queue in both directions ${high ? "high" : "low"}`, () => {
    const game = district(high);
    const { street, inside } = qunxianGateApproach;
    for (const margin of [-0.25, 0, 0.25]) {
      const path = qunxianPassage.map((point) => ({
        x: point.x + c * margin,
        z: point.z - s * margin,
      }));
      for (let i = 1; i < path.length; i++) {
        expect(walkClear(game, path[i - 1]!, path[i]!)).toBe(true);
        expect(walkClear(game, path[i]!, path[i - 1]!)).toBe(true);
      }
    }
    expect(walkClear(game, street.point, inside.point)).toBe(false);
    expect(usesSideOpening(street.point, route(game, street.point, inside.point))).toBe(true);
    expect(usesSideOpening(inside.point, route(game, inside.point, street.point))).toBe(true);
    expect(walkClear(game, gatePoint(gate, 5.82, 1.5), gatePoint(gate, 5.82, 11))).toBe(false);
    expect(walkClear(game, gatePoint(gate, 0, 22), gatePoint(gate, 0, -11))).toBe(true);
    for (const { point, look, yaw, awayYaw } of [street, inside]) {
      expect(walkClear(game, point, look)).toBe(true);
      expect(Math.cos(yaw - awayYaw)).toBeCloseTo(-1);
    }
  });
}
