import { expect, test } from "bun:test";
import { PerspectiveCamera, Scene, Vector3 } from "three";
import { isSaveData } from "../../backend-service/save";
import { Campus } from "../src/pages/home/campus";
import { chaseState, follow, seatedEye } from "../src/pages/home/follow-camera";
import { distance, Game, type Point } from "../src/pages/home/game";
import { createPhysicsSeating } from "../src/pages/home/physics-seat";
import { physicsRoom, physicsSeat } from "../src/pages/home/physics-seat-plan";
import { apartments } from "../src/pages/home/public-places";
import { openWing } from "../src/pages/home/teaching-halls";

const {
  floorY,
  player: { seat, stand, book },
  board,
  window,
} = physicsSeat;
const dt = 1 / 60;

function withPhysicsRoom() {
  const game = new Game();
  const campus = new Campus(new Scene(), game, false);
  campus.sign = () => {};
  openWing(campus, apartments);
  return { game, campus };
}

function lookAt(game: Game, target: { x: number; y: number; z: number }) {
  const dx = target.x - seat.x;
  const dz = target.z - seat.z;
  game.view = Math.atan2(dx, -dz);
  game.pitch = Math.atan2(floorY + seatedEye - target.y, Math.hypot(dx, dz));
}

for (const roomView of [false, true]) {
  test(`203 seat preserves the original aisle and ${roomView ? "first" : "third"}-person pose`, () => {
    const { game } = withPhysicsRoom();
    const start = { x: stand.x + 0.09, z: stand.z + 0.017 };
    expect(game.teleport(start, stand.yaw + 0.25, -0.1, physicsRoom.floor)).toBe(true);
    if (roomView) game.changeView();
    const origin = game.snapshot();
    expect(game.roomView).toBe(roomView);
    const seating = createPhysicsSeating(game);
    expect(seating.available()).toBe(seat);
    expect(seating.canRead()).toBe(false);
    expect(game.clearFootstep(seat.x, seat.z)).toBe(false);
    expect(game.clearFootstep(start.x, start.z)).toBe(true);

    expect(seating.enter()).toBe(true);
    expect(seating.enter()).toBe(false);
    expect(seating.chair()).toBe(seat);
    expect(game.seated).toBe(true);
    expect(game.player).toEqual({ x: seat.x, z: seat.z, yaw: seat.yaw });
    expect(game.height).toBeCloseTo(floorY, 5);
    expect(seating.canRead()).toBe(false);
    for (let i = 0; i < 30; i++) game.tick(dt, 1, 1, true, false);
    expect(game.player).toEqual({ x: seat.x, z: seat.z, yaw: seat.yaw });

    for (const aspect of [1360 / 800, 390 / 844]) {
      const camera = new PerspectiveCamera(61, aspect, 0.1, 400);
      const chase = chaseState({ matches: false });
      follow(game, camera, chase, dt);
      camera.updateMatrixWorld(true);
      expect(camera.position.toArray()).toEqual([seat.x, floorY + seatedEye, seat.z]);
      const chalk = new Vector3(board.x, board.y, board.z).project(camera);
      expect(chalk.x).toBeCloseTo(0, 5);
      expect(chalk.y).toBeCloseTo(0, 5);

      lookAt(game, window);
      expect(seating.canRead()).toBe(false);
      lookAt(game, book);
      expect(game.pitch).toBeLessThan(0.85);
      expect(seating.canRead()).toBe(true);
      follow(game, camera, chase, dt);
      camera.updateMatrixWorld(true);
      const page = new Vector3(book.x, book.y, book.z).project(camera);
      expect(page.x).toBeCloseTo(0, 5);
      expect(page.y).toBeCloseTo(0, 5);
      game.view += Math.PI;
      expect(seating.canRead()).toBe(false);
      lookAt(game, board);
    }

    const save = game.snapshot();
    expect(isSaveData(save)).toBe(true);
    expect(save).toMatchObject({
      player: origin.player,
      view: origin.view,
      pitch: origin.pitch,
      walkLevel: physicsRoom.floor,
    });
    const reloaded = withPhysicsRoom().game;
    reloaded.restore(save);
    expect(reloaded.seated).toBe(false);
    expect(reloaded.player).toEqual(origin.player);
    expect(reloaded.footSupport?.floor).toBe(physicsRoom.floor);
    expect(reloaded.clearFootstep(start.x, start.z)).toBe(true);

    expect(seating.leave()).toBe(true);
    expect(seating.leave()).toBe(false);
    expect(seating.chair()).toBeUndefined();
    expect(seating.canRead()).toBe(false);
    expect(game.closeCamera).toBe(false);
    expect(game.snapshot()).toEqual(origin);
    expect(game.clearFootstep(start.x, start.z)).toBe(true);
  });
}

test("walk from the reviewed doorway to the seat and return through the same aisle", () => {
  const { game } = withPhysicsRoom();
  const seating = createPhysicsSeating(game);
  const doorway = { x: 1119.08, z: -309 };
  const acrossRoom = { x: 1119.18, z: -308.19 };
  const aisle = { x: 1122.61, z: -308.61 };
  function walk(to: Point) {
    for (let i = 0; i < 240 && distance(game.player, to) > 0.12; i++) {
      game.view = Math.atan2(to.x - game.player.x, game.player.z - to.z);
      game.tick(dt, 0, 1, false, false);
    }
    for (let i = 0; i < 30; i++) game.tick(dt, 0, 0, false, false);
    expect(distance(game.player, to)).toBeLessThan(0.23);
  }

  expect(game.teleport(doorway, 2.723, 0.1485, physicsRoom.floor)).toBe(true);
  for (const point of [acrossRoom, aisle, stand]) walk(point);
  const origin = { ...game.player };
  expect(seating.enter()).toBe(true);
  expect(seating.leave()).toBe(true);
  expect(game.player).toEqual(origin);
  for (const point of [aisle, acrossRoom, doorway]) walk(point);
  expect(seating.available()).toBeUndefined();
});

test("203 seating refuses the wrong floor, distant approach, passenger, and blocked seat", () => {
  const { game, campus } = withPhysicsRoom();
  const seating = createPhysicsSeating(game);
  expect(game.teleport(stand, stand.yaw, 0, 1)).toBe(true);
  expect(seating.available()).toBeUndefined();
  expect(game.teleport({ x: 1119.08, z: -309 }, 2.723, 0.1485, physicsRoom.floor)).toBe(true);
  expect(seating.enter()).toBe(false);
  expect(game.teleport(stand, stand.yaw, 0, physicsRoom.floor)).toBe(true);
  expect(seating.available()).toBe(seat);
  game.passengerY = floorY;
  expect(seating.enter()).toBe(false);
  game.passengerY = undefined;
  campus.place(seat.x, seat.z, 0);
  game.walks!.wall(campus, 0, 0, 0.4, 0.4, floorY + 0.99, floorY + 1.5);
  expect(game.clearFootstep(stand.x, stand.z)).toBe(true);
  expect(seating.enter()).toBe(false);
});

test("externally leaving 203 clears the read and rise actions", () => {
  const { game } = withPhysicsRoom();
  const seating = createPhysicsSeating(game);
  expect(game.teleport(stand, stand.yaw, 0, physicsRoom.floor)).toBe(true);
  expect(seating.enter()).toBe(true);
  lookAt(game, book);
  expect(seating.canRead()).toBe(true);
  expect(game.teleport({ x: 1119.08, z: -309 }, 2.723, 0.1485, physicsRoom.floor)).toBe(true);
  expect(seating.chair()).toBeUndefined();
  expect(seating.canRead()).toBe(false);
  expect(seating.leave()).toBe(false);
  expect(game.player.x).toBe(1119.08);
});
