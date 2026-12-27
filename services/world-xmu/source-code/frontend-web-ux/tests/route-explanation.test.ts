import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { Game, type Point } from "../src/pages/home/game";
import { gatePoint, gates } from "../src/pages/home/gates";
import { qunxianGateApproach, qunxianPassage } from "../src/pages/home/qunxian-passage";
import { describeWalkDetour } from "../src/pages/home/route-explanation";
import { worldSections } from "../src/pages/home/scenery";
import { walkClear, walkingRoute } from "../src/pages/home/walking-route";

const outside = { x: -797.79, z: -725.6 };
const science = { x: -689.7, z: -752.9 };

let sceneCollision: Game | undefined;
function district() {
  if (sceneCollision) return sceneCollision;
  const game = new Game();
  // Paint calls are incidental to the synchronous scene's collision map.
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
    for (const _ of worldSections(new Scene(), game, true, new CanvasTexture(canvas))) {
      // Drain all scene sections, including the campus perimeter.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  sceneCollision = game;
  return game;
}

function plan(game: Game, start: Point, end: Point) {
  game.player = { ...start, yaw: 0 };
  const route = walkingRoute(game, end);
  let next = route.next();
  while (!next.done) next = route.next();
  expect(next.value?.at(-1)).toEqual(end);
  return next.value!;
}

test("04-C explains the route from the temple-side grass and the reverse walk", async () => {
  const game = district();
  const { directoryPlaces, walkTarget } = await import("../src/pages/home/campus-index");
  const entrance = walkTarget(directoryPlaces.find((place) => place.key === "b389845")!);
  for (const target of [science, entrance]) {
    expect(walkClear(game, outside, target, true)).toBe(false);
    expect(describeWalkDetour(outside, plan(game, outside, target))).toBe("隔着校界，经大南校门");
    expect(describeWalkDetour(target, plan(game, target, outside))).toBe("隔着校界，经大南校门");
  }
});

test("the explanation names the gate crossed by a different valid route", () => {
  const game = district();
  const { street, inside } = qunxianGateApproach;
  const passage = qunxianPassage.slice(1);
  for (const [i, point] of passage.entries()) {
    expect(walkClear(game, qunxianPassage[i]!, point)).toBe(true);
  }
  const route = [
    ...plan(game, outside, street.point),
    ...passage,
    ...plan(game, inside.point, science),
  ];
  expect(describeWalkDetour(outside, route)).toBe("隔着校界，经群贤校门");
});

test("a long approach that only touches a gate cannot claim to cross it", () => {
  const danan = gates.find((gate) => gate.id === "danan")!;
  const front = gatePoint(danan, 0, 4);
  const side = gatePoint(danan, 30, 4);
  const threshold = gatePoint(danan, 0, 0);
  expect(
    describeWalkDetour(outside, [side, front, threshold, front, side, science]),
  ).toBeUndefined();
});

test("a direct approach and long paths on the same side have no perimeter explanation", () => {
  const danan = gates.find((gate) => gate.id === "danan")!;
  const front = gatePoint(danan, 0, 5);
  const inside = gatePoint(danan, 0, -5);
  expect(describeWalkDetour(front, [inside])).toBeUndefined();
  expect(
    describeWalkDetour(science, [inside, front, inside, { x: -674, z: -734 }]),
  ).toBeUndefined();
});
