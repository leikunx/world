import { expect, test } from "bun:test";
import * as T from "three";
import { chaseState, follow, seatedEye } from "../src/pages/home/follow-camera";
import { distance, Game, type Point } from "../src/pages/home/game";
import { frameAt } from "../src/pages/home/lot-kit";
import { canteen } from "../src/pages/home/nanguang-plan";
import { createNanguangSeating, nanguangChairs } from "../src/pages/home/nanguang-seat";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const at = frameAt(canteen.x, canteen.z, canteen.yaw);
function point(u: number, v: number) {
  const [x, z] = at(u, v);
  return { x, z };
}
const dt = 1 / 60;

function diningRoom() {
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
  const game = new Game();
  const scene = new T.Scene();
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  try {
    for (const _ of worldSections(scene, game, true, new T.CanvasTexture(canvas))) {
      // Use the walk scene's actual tables, floor slabs, windows and collisions.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  scene.updateMatrixWorld(true);
  return { game, scene };
}

function walkAisle(game: Game, to: Point) {
  for (let i = 0; i < 640 && distance(game.player, to) > 0.16; i++) {
    game.view = Math.atan2(to.x - game.player.x, game.player.z - to.z);
    game.tick(dt, 0, 1, false, false);
  }
  for (let i = 0; i < 45; i++) game.tick(dt, 0, 0, false, false);
  expect(distance(game.player, to)).toBeLessThan(0.42);
}

function walkOut(game: Game, to: Point) {
  const relocations = game.relocations;
  const guide = new WalkingGuide(game, to, true);
  for (let i = 0; i < 1000 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
  guide.toggleFollow();
  for (let i = 0; i < 3000 && guide.following && distance(game.player, to) >= 0.34; i++) {
    const move = guide.steer(0, 1, dt, false);
    game.tick(dt, move?.x ?? 0, move?.y ?? 1, false, false);
    if (i % 5 === 0) guide.update();
  }
  expect(distance(game.player, to)).toBeLessThan(0.42);
  expect(game.relocations).toBe(relocations);
}

for (const seat of nanguangChairs) {
  test(`南光餐厅 ${seat.floor}F · same-floor approach, seated window and safe walk out`, () => {
    const { game, scene } = diningRoom();
    const seating = createNanguangSeating(game);
    const counter = point(0, -39.35);
    expect(game.teleport(counter, -canteen.yaw, -0.03, seat.floor)).toBe(true);
    expect(seating.available()).toBeUndefined();
    walkAisle(game, point(-7.78, -39.35));
    walkAisle(game, seat.approach);
    expect(game.footSupport?.floor).toBe(seat.floor);
    expect(seating.available()).toBe(seat);
    expect(game.clearFootstep(seat.x, seat.z)).toBe(false);
    expect(game.clearFootstep(game.player.x, game.player.z)).toBe(true);
    expect(game.walks?.blocked(seat.x, seat.z, seat.seatY, seat.y + 0.84, 0.19)).toBe(true);
    const aisle = game.snapshot();
    expect(seating.enter()).toBe(true);
    expect(game.roomView).toBe(true);
    expect(seating.chair()).toBe(seat);
    expect(seating.available()).toBeUndefined();
    expect(game.player).toEqual({ x: seat.x, z: seat.z, yaw: seat.yaw });
    expect(game.height).toBeCloseTo(seat.y, 5);
    for (let i = 0; i < 20; i++) game.tick(dt, 1, 1, true, false);
    expect(game.player).toEqual({ x: seat.x, z: seat.z, yaw: seat.yaw });
    expect(game.snapshot()).toEqual(aisle);

    for (const aspect of [1360 / 800, 390 / 844]) {
      const camera = new T.PerspectiveCamera(61, aspect, 0.1, 400);
      const chase = chaseState({ matches: false });
      game.view = seat.windowYaw;
      game.pitch = seat.windowPitch;
      follow(game, camera, chase, dt, seat);
      camera.updateMatrixWorld(true);
      expect(camera.position.toArray()).toEqual([seat.x, seat.y + seatedEye, seat.z]);
      const direction = camera.getWorldDirection(new T.Vector3());
      const ray = new T.Raycaster(camera.position, direction, 0, 3.4);
      const hits = ray.intersectObject(scene);
      expect(hits.map(({ object }) => object.name)).toEqual([`nanguang-window-${seat.floor}`]);
      const wall = point(-8.84, -24.26);
      expect(game.solid(wall.x, wall.z, 0.19)).toBe(true);
      if (seat.floor === 1) {
        const street = new T.Vector3(-490.38, terrainHeight(-490.38, -37.26) + 0.16, -37.26);
        const screen = street.clone().project(camera);
        expect(Math.abs(screen.x)).toBeLessThan(0.12);
        expect(Math.abs(screen.y)).toBeLessThan(0.12);
        const aim = street.clone().sub(camera.position);
        const outside = new T.Raycaster(
          camera.position,
          aim.clone().normalize(),
          0,
          aim.length() - 0.45,
        );
        expect(outside.intersectObject(scene).map(({ object }) => object.name)).toEqual([
          "nanguang-window-1",
        ]);
      } else {
        const sky = new T.Raycaster();
        sky.far = 90;
        for (const screen of [new T.Vector2(0.45, 0.8), new T.Vector2(0.52, 0.85)]) {
          sky.setFromCamera(screen, camera);
          expect(sky.intersectObject(scene).map(({ object }) => object.name)).toEqual([
            "nanguang-window-2",
          ]);
        }
        ray.far = 30;
        expect(
          ray
            .intersectObject(scene)
            .some(({ object }) => object instanceof T.Mesh && object.material.alphaTest > 0),
        ).toBe(true);
      }
      const orientation = camera.quaternion.clone();
      const tray = new T.Vector3(seat.table.x, seat.table.y + 0.06, seat.table.z);
      game.view = Math.atan2(tray.x - seat.x, seat.z - tray.z);
      game.pitch = Math.atan2(camera.position.y - tray.y, distance(seat, seat.table));
      follow(game, camera, chase, dt, seat);
      camera.updateMatrixWorld(true);
      expect(camera.quaternion.angleTo(orientation)).toBeGreaterThan(1);
      expect(tray.clone().project(camera).x).toBeCloseTo(0, 5);
      expect(tray.clone().project(camera).y).toBeCloseTo(0, 5);
    }

    expect(seating.leave()).toBe(true);
    expect(seating.chair()).toBeUndefined();
    expect(game.snapshot()).toEqual(aisle);
    expect(game.footSupport?.floor).toBe(seat.floor);
    expect(game.clearFootstep(game.player.x, game.player.z)).toBe(true);
    walkOut(game, point(0, 4.7));
    expect(game.footSupport?.floor ?? 0).toBe(0);
    expect(seating.available()).toBeUndefined();
  });
}

test("seating rejects a blocked boarding path or a vehicle at the aisle", () => {
  const { game } = diningRoom();
  const seat = nanguangChairs[0]!;
  expect(game.teleport(seat.approach, 0, 0, 1)).toBe(true);
  const seating = createNanguangSeating(game);
  expect(seating.available()).toBe(seat);
  game.passengerY = seat.y;
  expect(seating.enter()).toBe(false);
  game.passengerY = undefined;
  const solid = game.solid.bind(game);
  game.solid = (x, z, radius, height) =>
    Math.hypot(x - seat.x, z - seat.z) < 0.4 || solid(x, z, radius, height);
  expect(seating.enter()).toBe(false);
  expect(game.player).toMatchObject(seat.approach);
});
