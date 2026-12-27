import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { economicsFront } from "../src/pages/home/economics-front";
import { distance, Game, type Point } from "../src/pages/home/game";
import { gates } from "../src/pages/home/gates";
import { qunxianGateApproach } from "../src/pages/home/qunxian-passage";
import { describeWalkDetour } from "../src/pages/home/route-explanation";
import { worldSections } from "../src/pages/home/scenery";
import { transitNetwork } from "../src/pages/home/transit-path";
import { waitingPoint } from "../src/pages/home/transit-platform";
import { walkClear, walkingRoute } from "../src/pages/home/walking-route";

const westVillageStopApproach = waitingPoint(transitNetwork().stops.get("westBack")!);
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

function sideCrossing(start: Point, path: Point[]) {
  return path.some((point, i) => {
    const a = local(path[i - 1] ?? start);
    const b = local(point);
    if (a.v < 0 === b.v < 0) return false;
    const u = a.u + (a.v * (b.u - a.u)) / (a.v - b.v);
    return u > 9.9 && u < 12;
  });
}

function expectPassage(game: Game, start: Point, end: Point, max: number) {
  expect(walkClear(game, start, end)).toBe(false);
  const path = route(game, start, end);
  expect(sideCrossing(start, path)).toBe(true);
  expect(describeWalkDetour(start, path)).toBe("隔着校界，经群贤校门");
  let length = 0;
  for (const [index, point] of path.entries()) {
    const from = path[index - 1] ?? start;
    expect(walkClear(game, from, point, index === 0)).toBe(true);
    length += distance(from, point);
  }
  expect(length).toBeLessThan(max);
  return length;
}

const station = { x: -1158.69, z: -482.45 };
const originalExterior = { x: -1068.1, z: -553.6 };
const frontExterior = { x: economicsFront.walk[0], z: economicsFront.walk[1] };

function metres(start: Point, path: Point[]) {
  return path.reduce((length, next, i) => length + distance(next, path[i - 1] ?? start), 0);
}

for (const high of [false, true]) {
  test(`West Village and economics connect via Qunxian without a waypoint ${high ? "high" : "low"}`, () => {
    const game = district(high);
    const gateStop = qunxianGateApproach.inside.point;
    const direct = expectPassage(game, station, originalExterior, 570);
    const firstLeg = route(game, station, gateStop);
    const secondLeg = route(game, gateStop, originalExterior);
    expect(direct).toBeLessThan(metres(station, firstLeg) + metres(gateStop, secondLeg) + 12);
    expectPassage(game, originalExterior, station, 570);
    expectPassage(game, westVillageStopApproach.point, frontExterior, 510);
    expectPassage(game, frontExterior, westVillageStopApproach.point, 510);
    expectPassage(game, { x: -1160.4, z: -479.5 }, frontExterior, 510);
    expectPassage(game, frontExterior, station, 510);
  });
}
