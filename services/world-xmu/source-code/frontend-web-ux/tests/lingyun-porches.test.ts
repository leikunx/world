import { expect, test } from "bun:test";
import { CanvasTexture, PerspectiveCamera, Scene, Vector3 } from "three";
import { arrivalFraming } from "../src/pages/home/atlas";
import { directoryPlaces, walkTarget } from "../src/pages/home/campus-index";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { furongHouses, gardenGates } from "../src/pages/home/furong-plan";
import { angleDiff, distance, Game, type Point } from "../src/pages/home/game";
import { map } from "../src/pages/home/geography";
import { bayWidth, frontagePlan, porchLevel, publicPorch } from "../src/pages/home/porch-plan";
import { terrainHeight } from "../src/pages/home/relief";
import { residenceArrival, residencePorch } from "../src/pages/home/residence-arrivals";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

// Player starts from the corresponding review routes. Lot IDs let the
// camera check find the real modelled doors without using the arrival yaw.
const journeys = [
  ["b382487", "芙蓉3", 156166982, -588.29, -357.3],
  ["b393337", "勤业1-3", 560033628, -457.21, -389.25],
  ["b393342", "勤业4", 560033630, -456.83, -389.62],
  ["b393344", "勤业6", 560033631, -302.37, -551.9],
  ["b393347", "勤业7", 560033632, -389.09, -458.67],
  ["b393383", "凌云4", 560035885, -348.55, -491.24],
  ["b393385", "凌云7", 560035890, -301.67, -553.5],
  ["b393368", "凌云6", 560033625, -376.82, -431.57],
  ["b393364", "凌云2", 560033622, -329.89, -398.93],
  ["b393362", "凌云1", 560033621, -343.62, -358.19],
  ["b393366", "凌云3", 560033623, -309.69, -317.97],
] as const;
// The review stepped off a stair or a wall at these starts. End the
// return walk on the adjacent open ground, one metre from each saved footpoint.
const returnGround: Readonly<Partial<Record<string, Point>>> = {
  b393337: { x: -456.21, z: -389.25 },
  b393364: { x: -329.89, z: -399.93 },
  b393362: { x: -343.62, z: -357.19 },
};
const dt = 1 / 60;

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
      // Load the same walking surfaces and collision index as gameplay.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function facadeControls(id: number, approach: Point) {
  if (id === 156166982) {
    const [x, z, yaw, width, depth] = furongHouses[2];
    const u = gardenGates(width)[0];
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const at = (along: number, localDepth: number, h: number) => {
      const p = { x: x + c * along + s * localDepth, z: z - s * along + c * localDepth };
      return new Vector3(p.x, terrainHeight(p.x, p.z) + h, p.z);
    };
    return [
      at(u - 1, depth / 2 + 1.8, 0.45),
      at(u + 1, depth / 2 + 1.8, 0.45),
      at(u, depth / 2 - 1.34, 3.9),
    ];
  }
  const [, , outline] = map.buildings.find(([way]) => way === id)!;
  const porches = frontagePlan(outline, bayWidth(id), id).flatMap((face) => {
    const door = publicPorch(id, face);
    if (door === undefined) return [];
    const c = Math.cos(face.yaw);
    const s = Math.sin(face.yaw);
    const x = face.x + c * door;
    const z = face.z - s * door;
    return [{ x, z, c, s, elevation: porchLevel({ ...face, door }) }];
  });
  const porch = porches.sort((a, b) => distance(a, approach) - distance(b, approach))[0]!;
  const at = (side: number, depth: number, h: number) =>
    new Vector3(
      porch.x + porch.c * side + porch.s * depth,
      porch.elevation + h,
      porch.z - porch.s * side + porch.c * depth,
    );
  return [at(-1.8, 1.78, 0.12), at(1.8, 1.78, 0.12), at(0, 2.12, 3.39)];
}

function keepControlsInFrame(game: Game, controls: Vector3[], name: string) {
  for (const aspect of [1360 / 800, 390 / 844]) {
    const camera = new PerspectiveCamera(61, aspect, 0.19, 2400);
    const chase = chaseState({ matches: false });
    for (let i = 0; i < 120; i++) follow(game, camera, chase, dt);
    camera.updateMatrixWorld();
    for (const point of controls) {
      const projected = point.clone().project(camera);
      expect(Math.max(Math.abs(projected.x), Math.abs(projected.y))).toBeLessThan(0.95);
      expect(Math.abs(projected.z)).toBeLessThan(1);
      for (let i = 1; i < 18; i++) {
        const ray = camera.position.clone().lerp(point, i / 20);
        expect(
          game.solid(ray.x, ray.z, 0.02, ray.y - terrainHeight(ray.x, ray.z)),
          `${name} sight line at ${aspect.toFixed(2)}`,
        ).toBe(false);
      }
    }
  }
}

function followTo(game: Game, goal: Point, label: string) {
  const guide = new WalkingGuide(game, goal, true);
  for (let i = 0; i < 500 && guide.state === "planning"; i++) guide.update();
  expect(guide.state, label).toBe("ready");
  guide.toggleFollow();
  for (let i = 0; i < 3600 && guide.following && distance(game.player, goal) >= 0.4; i++) {
    const move = guide.steer(0, 1, dt, false);
    game.tick(dt, move?.x ?? 0, move?.y ?? 1, true, false);
    guide.update();
  }
  expect(guide.following, label).toBe(true);
  expect(distance(game.player, goal), label).toBeLessThan(0.4);
  guide.dispose();
}

test("the Qinye guide first walks off the reviewed outdoor stair onto open ground", () => {
  const [key, , , x, z] = journeys[1];
  const game = district(false);
  const start = { x, z };
  const target = walkTarget(directoryPlaces.find((place) => place.key === key)!);
  expect(game.walkTo(start, 0)).toBe(true);
  expect(distance(game.player, start)).toBe(0);
  expect(game.footSupport?.floor).toBe(0);
  expect(game.footSupport?.deck.count).toBe(20);
  const relocations = game.relocations;

  const guide = new WalkingGuide(game, target, true);
  try {
    for (let i = 0; i < 500 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    expect(guide.aim?.floor).toBe(0);
    expect(distance(start, guide.aim!)).toBeGreaterThan(0.3);
    expect(distance(start, guide.aim!)).toBeLessThan(0.8);
    guide.toggleFollow();
    for (let i = 0; i < 900 && game.footSupport?.deck.count; i++) {
      const move = guide.steer(0, 1, dt, false);
      game.tick(dt, move?.x ?? 0, move?.y ?? 1, true, false);
      guide.update();
    }
    expect(game.footSupport?.deck.count).toBeUndefined();
    expect(distance(game.player, { x: -452.79, z: -387.88 })).toBeLessThan(1);
    expect(game.walkingOnGround).toBe(true);
    expect(guide.following).toBe(true);
    expect(game.relocations).toBe(relocations);
  } finally {
    guide.dispose();
  }
});

for (const high of [false, true]) {
  test(`reviewed residence routes stop outside the correct porch in view · high=${high}`, () => {
    const game = district(high);
    for (const [key, name, id, x, z] of journeys) {
      const place = directoryPlaces.find((place) => place.key === key)!;
      const target = walkTarget(place);
      expect(target.name).toBe(name);
      const access = residencePorch(key);
      expect(access).toBeDefined();
      expect(residenceArrival(key)?.access).toEqual(access);
      expect(place.access).toEqual(access);
      expect(target.arrivalHint).toBe(access!.hint);
      expect(target.entrance).toBeDefined();
      expect(game.solid(target.x, target.z, 0.72)).toBe(false);
      expect(game.walkTo({ x, z }, 0)).toBe(true);
      const relocations = game.relocations;
      followTo(game, target, name);
      const frame = arrivalFraming(key, false, target.pitch);
      game.faceArrival(target.entrance!, frame.offset, frame.pitch!);
      for (let i = 0; i < 180; i++) game.tick(dt, 0, 0, false, false);
      const facing = Math.atan2(
        target.entrance!.x - game.player.x,
        game.player.z - target.entrance!.z,
      );
      expect(Math.abs(angleDiff(game.view, facing))).toBeLessThan(0.08);
      expect(distance(game.player, target)).toBeLessThan(0.53);
      expect(game.relocations).toBe(relocations);
      expect(game.walkingOnGround).toBe(true);
      keepControlsInFrame(game, facadeControls(id, target), name);

      const turned = (game.view += 0.8);
      game.manualView = 1;
      for (let i = 0; i < 30; i++) game.tick(dt, 0, 0, false, false);
      expect(game.view).toBe(turned);
      game.manualView = 0;
      followTo(game, returnGround[key] ?? { x, z }, `Return from ${name}`);
      expect(game.relocations).toBe(relocations);
    }
  }, 15000);
}
