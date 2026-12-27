import { expect, test } from "bun:test";
import { CanvasTexture, PerspectiveCamera, Scene, Vector3 } from "three";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { furongHouses, hallLots } from "../src/pages/home/furong-plan";
import { angleDiff, distance, Game, type Point } from "../src/pages/home/game";
import { map } from "../src/pages/home/geography";
import { bayWidth, frontagePlan, porchLevel, publicPorch } from "../src/pages/home/porch-plan";
import { terrainHeight } from "../src/pages/home/relief";
import { residenceArrival } from "../src/pages/home/residence-arrivals";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

// The last coordinates and yaw are from the R12 approach logs.
const routes = [
  ["b389893", "芙蓉12", 154987219, -326.38, -184.49, -5.951809],
  ["b389895", "芙蓉10", 154987230, -360.03, -185.44, 1.617973],
  ["b382476", "芙蓉4", 154987217, -345.25, -127.59, -0.347027],
  ["b382474", "芙蓉2", 154987221, -472.6, -165.74, -6.026296],
] as const;
const dt = 1 / 60;

function fixture(high: boolean) {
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

function facadeControls(lot: number) {
  const hall = hallLots.indexOf(lot);
  if (hall >= 0) {
    const [x, z, yaw, , depth] = furongHouses[hall]!;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const y = terrainHeight(x, z);
    const at = (u: number, v: number, h: number) =>
      new Vector3(x + c * u + s * (depth / 2 + v), y + h, z - s * u + c * (depth / 2 + v));
    return {
      door: [at(-2.15, 0.94, 0.42), at(2.15, 0.94, 0.42), at(0, 1.21, 3.65)],
      lanterns: [at(-2.86, 1.73, 3.25), at(2.86, 1.73, 3.25)],
    };
  }
  const [, , outline] = map.buildings.find(([way]) => way === lot)!;
  // Hall 12 has the relevant door facing the blue court fence. Hall 10
  // has its brick and silver-grey door on the opposite side of its long axis.
  const direction = lot === 154987219 ? -1 : 1;
  const face = frontagePlan(outline, bayWidth(lot), lot).find(
    (candidate) =>
      direction * Math.cos(candidate.yaw) > 0.8 && publicPorch(lot, candidate) !== undefined,
  )!;
  const door = publicPorch(lot, face)!;
  const c = Math.cos(face.yaw);
  const s = Math.sin(face.yaw);
  const y = porchLevel({ ...face, door });
  const at = (u: number, v: number, h: number) =>
    new Vector3(face.x + c * (door + u) + s * v, y + h, face.z - s * (door + u) + c * v);
  return {
    door: [at(-1.95, 1.67, 0.17), at(1.95, 1.67, 0.17), at(0, 2.12, 3.39)],
    lanterns: [],
  };
}

function checkFrame(game: Game, lot: number, name: string) {
  const controls = facadeControls(lot);
  for (const first of [false, true]) {
    game.firstPerson = first;
    const points = first ? controls.door : [...controls.door, ...controls.lanterns];
    for (const aspect of [1360 / 800, 390 / 844]) {
      const camera = new PerspectiveCamera(61, aspect, 0.19, 2400);
      const chase = chaseState({ matches: false });
      for (let i = 0; i < 120; i++) follow(game, camera, chase, dt);
      camera.updateMatrixWorld();
      for (const feature of points) {
        const point = feature.clone().project(camera);
        expect(Math.max(Math.abs(point.x), Math.abs(point.y)), name).toBeLessThan(0.95);
        expect(Math.abs(point.z), name).toBeLessThan(1);
        for (let i = 1; i < 18; i++) {
          const ray = camera.position.clone().lerp(feature, i / 20);
          const h = ray.y - terrainHeight(ray.x, ray.z);
          expect(game.solid(ray.x, ray.z, 0.02, h), name).toBe(false);
        }
      }
    }
  }
  game.firstPerson = false;
}

function followTo(game: Game, target: Point, label: string) {
  const guide = new WalkingGuide(game, target, true);
  for (let i = 0; i < 600 && guide.state === "planning"; i++) guide.update();
  expect(guide.state, label).toBe("ready");
  guide.toggleFollow();
  for (let i = 0; i < 3600 && guide.following && distance(game.player, target) >= 0.4; i++) {
    const move = guide.steer(0, 1, dt, false);
    game.tick(dt, move?.x ?? 0, move?.y ?? 1, true, false);
    guide.update();
  }
  expect(guide.following, label).toBe(true);
  expect(distance(game.player, target), label).toBeLessThan(0.4);
  guide.dispose();
}

test("ordinary Furong searches use their reviewed exterior feet and door aim", () => {
  for (const [key, name] of routes) {
    const place = searchPlaces(name, "")[0]!;
    const arrival = residenceArrival(key)!;
    const target = walkTarget(place);
    expect(place.key).toBe(key);
    expect(place.access).toEqual(arrival.access);
    expect([target.x, target.z]).toEqual(arrival.walk);
    expect([target.entrance?.x, target.entrance?.z]).toEqual(arrival.look);
    expect(target.arrivalHint).toBe(arrival.access?.hint);
  }
});

for (const high of [false, true]) {
  test(`Furong model walks finish with the correct exterior in view · high=${high}`, () => {
    const game = fixture(high);
    for (const [key, name, lot, x, z, yaw] of routes) {
      const arrival = residenceArrival(key)!;
      const [walkX, walkZ] = arrival.walk;
      const [lookX, lookZ] = arrival.look;
      const aim = { x: lookX!, z: lookZ! };
      const feet = { x: walkX!, z: walkZ!, entrance: aim, pitch: arrival.pitch };
      expect(game.solid(feet.x, feet.z, 0.72), name).toBe(false);
      expect(game.walkTo({ x, z }, yaw, 0.025), name).toBe(true);
      const start = { ...game.player };
      // The recorded No. 2 start touches masonry. The normal spawn puts
      // the avatar on the adjacent walkable side of that contact.
      expect(distance(start, { x, z }), name).toBeLessThan(key === "b382474" ? 0.55 : 0.01);
      const relocations = game.relocations;
      followTo(game, feet, name);
      game.faceArrival(aim, 0, arrival.pitch);
      for (let i = 0; i < 180; i++) game.tick(dt, 0, 0, false, false);
      const bearing = Math.atan2(aim.x - game.player.x, game.player.z - aim.z);
      expect(Math.abs(angleDiff(game.view, bearing)), name).toBeLessThan(0.08);
      expect(distance(game.player, feet), name).toBeLessThan(0.53);
      expect(game.walkingOnGround, name).toBe(true);
      expect(game.relocations, name).toBe(relocations);
      checkFrame(game, lot, name);

      const turned = (game.view += 0.8);
      game.manualView = 1;
      for (let i = 0; i < 30; i++) game.tick(dt, 0, 0, false, false);
      expect(game.view, name).toBe(turned);
      game.manualView = 0;
      followTo(game, start, `Return from ${name}`);
      expect(game.relocations, name).toBe(relocations);
    }
  }, 15000);
}
