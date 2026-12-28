import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { simingSites } from "../../backend-service/social-server";
import { around, byKey } from "../../backend-service/social-sites";
import { distance, Game, type Point } from "../src/pages/home/game";
import { inside, type Outline } from "../src/pages/home/geography";
import { haiyunSouthCourtOutline } from "../src/pages/home/haiyun-south-court";
import { passportCandidates } from "../src/pages/home/passport-approach";
import { worldSections } from "../src/pages/home/scenery";

const A = { x: 1293.08, z: 603.74 };
const B = { x: 1292.98, z: 622.92 };
const C = { x: 1286.02, z: 635.9 };
const D = { x: 1293.86, z: 649.82 };
const E = { x: 1306.43, z: 617.72 };
const southApron = [
  { x: 1264.65, z: 635.9 },
  { x: 1278.2, z: 636 },
  { x: 1284.99, z: 637.29 },
];
const routes = [
  {
    name: "E36 south steps",
    onSteps: true,
    start: { x: 1273.96, z: 564.92 },
    path: [
      { x: 1273.34, z: 568.29 },
      { x: 1284, z: 572 },
      { x: 1288, z: 582 },
      { x: 1291, z: 593 },
    ],
    views: [A, B, C, D, E],
  },
  {
    name: "E38 short end",
    onSteps: true,
    start: { x: 1245.24, z: 628.39 },
    path: [{ x: 1247.12, z: 632.12 }, ...southApron],
    views: [C, B, A, E, D],
  },
  {
    name: "street bend",
    onSteps: false,
    start: { x: 1258, z: 655 },
    path: [{ x: 1261.7, z: 649 }, { x: 1263.8, z: 640 }, ...southApron],
    views: [C, D, E, B, A],
  },
];

function district(high: boolean) {
  const scene = new Scene();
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
    for (const _ of worldSections(scene, game, high, new CanvasTexture(canvas))) {
      // Register the built pavement, walk surfaces and tree collisions.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  const paved = ((scene.userData.pavedAreas ?? []) as Outline[]).filter((outline) =>
    outline.some(([x, z]) => x > 1220 && z > 550),
  );
  return { game, paved };
}

const e39 = byKey.get("seaside-E39")!;
function checkPassport(game: Game, where: string) {
  const point = { ...game.player, y: game.height };
  const nearby = around(point).map(({ site }) => site);
  expect(passportCandidates(game, nearby).sites, where).toEqual([]);
  expect(passportCandidates(game, [e39], e39.key).sites, where).toEqual([]);
  expect(
    simingSites.near(e39.key, {
      ...point,
      speed: 0,
      avatar: "lanyu",
      skin: 0,
      electric: false,
      mode: "foot",
    }),
    where,
  ).toBe(false);
}

function face(from: Point, to: Point) {
  return Math.atan2(to.x - from.x, from.z - to.z);
}

function walk(game: Game, to: Point, sprint: boolean, route: string, paved?: Outline[]) {
  const checkpoint = `${route} to (${to.x}, ${to.z})`;
  let gapInPaving = 0;
  for (let step = 0; step < 1000 && distance(game.player, to) > 0.22; step++) {
    game.view = face(game.player, to);
    const before = { ...game.player };
    const height = game.height;
    game.tick(1 / 60, 0, 1, sprint, false);
    const { x, z } = game.player;
    if (!game.walkingOnGround || game.footSupport?.floor || game.solid(x, z, 0.32))
      throw new Error(`${checkpoint}: left clear ground at (${x}, ${z})`);
    if (Math.abs(game.height - height) > 0.23)
      throw new Error(`${checkpoint}: jumped between walk levels at (${x}, ${z})`);
    if (paved) {
      gapInPaving = paved.some((outline) => inside(outline, x, z))
        ? 0
        : gapInPaving + distance(before, game.player);
      if (gapInPaving > 0.42)
        throw new Error(`${checkpoint}: lost the paved connection at (${x}, ${z})`);
    }
    if (step % 12 === 0 && inside(haiyunSouthCourtOutline, x, z)) checkPassport(game, checkpoint);
  }
  expect(distance(game.player, to), checkpoint).toBeLessThanOrEqual(0.22);
}

for (const high of [false, true]) {
  test(`three manual approaches reach the Haiyun south court without a stamp · high=${high}`, () => {
    const { game, paved } = district(high);
    expect(paved.includes(haiyunSouthCourtOutline), "court pavement is registered").toBe(true);
    const baseline = game.snapshot();
    for (const { name, onSteps, start, path, views } of routes) {
      game.restore(baseline);
      expect(game.walkTo(start, face(start, path[0]!)), name).toBe(true);
      expect(distance(game.player, start), name).toBeLessThan(0.01);
      expect((game.footSupport?.deck.count ?? 0) > 0, name).toBe(onSteps);
      const relocations = game.relocations;
      for (const waypoint of path) {
        expect(
          paved.some((outline) => inside(outline, waypoint.x, waypoint.z)),
          name,
        ).toBe(true);
        walk(game, waypoint, high, name, paved);
      }
      for (const [index, view] of views.entries()) {
        walk(game, view, high, name, index === 0 ? paved : undefined);
        checkPassport(game, `${name} at (${view.x}, ${view.z})`);
      }
      expect(game.relocations, name).toBe(relocations);
    }
  });
}
