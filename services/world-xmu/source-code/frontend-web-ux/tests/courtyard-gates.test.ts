import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import {
  courtyardGateAt,
  courtyardGatePlaces,
  fengtingWestPassage,
} from "../src/pages/home/courtyard-gates";
import { Game, type Point } from "../src/pages/home/game";
import { fengting, fengtingPoint } from "../src/pages/home/residence-lines";
import { worldSections } from "../src/pages/home/scenery";
import { walkClear, walkingRoute } from "../src/pages/home/walking-route";

let game: Game | undefined;
function district() {
  if (game) return game;
  const model = new Game();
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
    for (const _ of worldSections(new Scene(), model, true, new CanvasTexture(canvas))) {
      // Use the complete model's collision data.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  game = model;
  return game;
}

const point = (x: number, z: number) => ({ x, z });
function plan(start: Point, end: Point) {
  const model = district();
  model.player = { ...start, yaw: 0 };
  const generator = walkingRoute(model, end);
  let next = generator.next();
  while (!next.done) next = generator.next();
  expect(next.value?.at(-1)).toEqual(end);
  return next.value!;
}

const approaches = [
  point(-577.077912, -549.20031),
  point(-556.460234, -538.507),
  point(-569.942128, -656.759844),
  point(-584.901106, -621.767617),
];

for (const [index, gate] of courtyardGatePlaces.entries()) {
  test(`${gate.key} stops outside and identifies the closed gate on the street`, () => {
    const model = district();
    const [x, z] = gate.walk;
    const street = point(x!, z!);
    const opposite = point(gate.x * 2 - street.x, gate.z * 2 - street.z);
    expect(gate.noStamp).toBe(true);
    expect(gate.look).toEqual([gate.x, gate.z]);
    expect(gate.access?.hint).toContain("游戏内闭门");
    expect(courtyardGateAt(street.x, street.z)).toBe(gate);
    expect(courtyardGateAt(opposite.x, opposite.z)).toBeUndefined();
    expect(walkClear(model, street, opposite)).toBe(false);
    expect(walkClear(model, opposite, street)).toBe(false);
    plan(approaches[index]!, street);
    plan(street, approaches[index]!);
  });
}

test("Fengting routes both ways between the closed north gates and the No. 4 exterior", () => {
  const model = district();
  const inside = point(...fengtingPoint(-34, 31.9));
  const exterior = point(-610.57, -518.13);
  expect(walkClear(model, fengtingWestPassage, inside)).toBe(true);
  expect(walkClear(model, inside, fengtingWestPassage)).toBe(true);
  expect(walkClear(model, exterior, inside)).toBe(true);
  expect(walkClear(model, inside, exterior)).toBe(true);
  const cos = Math.cos(fengting.yaw);
  const sin = Math.sin(fengting.yaw);
  const local = (p: Point) => {
    const x = p.x - fengting.x;
    const z = p.z - fengting.z;
    return { u: x * cos - z * sin, v: x * sin + z * cos };
  };
  function expectWestGap(start: Point, end: Point) {
    const route = plan(start, end);
    const crossesGap = route.some((p, i) => {
      const a = local(route[i - 1] ?? start);
      const b = local(p);
      if (a.u < -37 === b.u < -37) return false;
      const v = a.v + ((-37 - a.u) * (b.v - a.v)) / (b.u - a.u);
      return v > 31.45 && v < 32.45;
    });
    expect(crossesGap).toBe(true);
  }
  const [northGate, smallGate] = courtyardGatePlaces.map((gate) =>
    point(gate.walk[0]!, gate.walk[1]!),
  );
  plan(northGate!, fengtingWestPassage);
  plan(smallGate!, fengtingWestPassage);
  expectWestGap(northGate!, exterior);
  expectWestGap(exterior, smallGate!);
  expectWestGap(smallGate!, exterior);
  expectWestGap(exterior, northGate!);
});

test("both Danan gate exteriors connect to the north and south ends of the lane", () => {
  const lanes = [point(-556, -664.5), point(-588, -615)];
  for (const gate of courtyardGatePlaces.slice(2)) {
    const street = point(gate.walk[0]!, gate.walk[1]!);
    for (const end of lanes) plan(street, end);
  }
});
