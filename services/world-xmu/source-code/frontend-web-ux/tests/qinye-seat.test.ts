import { expect, test } from "bun:test";
import { PerspectiveCamera, Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { chaseState, follow, seatedEye } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { createQinyeSeating, type QinyeChair } from "../src/pages/home/qinye-seat";
import { terrainHeight } from "../src/pages/home/relief";
import { walks } from "../src/pages/home/walk-surfaces";

const approach = { x: -467, z: -396 };
const y = terrainHeight(approach.x, approach.z) + 0.12;
const chair: QinyeChair = {
  x: approach.x - 0.83,
  z: approach.z,
  y,
  seatY: y + 0.46,
  yaw: 0.89,
  approach,
};

function gallery() {
  const game = new Game();
  const campus = new Campus(new Scene(), game);
  campus.place(approach.x, approach.z);
  campus.base = y;
  const surfaces = walks(campus);
  surfaces.landing(campus, 0, 0, 5, 5, y);
  surfaces.wall(campus, -1.1, 0, 0.66, 0.28, y, chair.seatY);
  expect(game.walkTo(approach, 0.3, -0.1)).toBe(true);
  expect(game.player).toEqual({ ...approach, yaw: 0.3 });
  return { game, campus, surfaces, seats: createQinyeSeating(game, [chair]) };
}

test("a local bench restores the safe standing pose and supports independent seated camera movement", () => {
  const { game, seats } = gallery();
  const before = game.snapshot();
  expect(seats.available()).toBe(chair);
  expect(seats.canPhotograph()).toBe(true);
  expect(seats.enter()).toBe(true);
  expect(seats.chair()).toBe(chair);
  expect(seats.canPhotograph()).toBe(true);
  expect(game.player).toEqual({ x: chair.x, z: chair.z, yaw: chair.yaw });
  expect(game.height).toBe(y);
  expect(game.walkingOnGround).toBe(false);
  expect(game.clearFootstep(chair.x, chair.z)).toBe(false);
  for (let i = 0; i < 12; i++) game.tick(1 / 60, 1, 1, true, false);
  expect(game.player).toEqual({ x: chair.x, z: chair.z, yaw: chair.yaw });
  expect(game.toggleBike()).toBe("请先起身");
  expect(game.toggleFlight()).toBe("请先起身");
  expect(game.interact()).toBe("请先起身");

  const camera = new PerspectiveCamera(61, 16 / 9);
  const chase = chaseState({ matches: false });
  follow(game, camera, chase, 1 / 60);
  const rotation = camera.quaternion.clone();
  game.view += 0.6;
  game.pitch -= 0.32;
  follow(game, camera, chase, 1 / 60);
  expect(camera.position.toArray()).toEqual([chair.x, y + seatedEye, chair.z]);
  expect(camera.quaternion.angleTo(rotation)).toBeGreaterThan(0.5);
  expect(game.snapshot()).toEqual(before);

  const { game: rejoined } = gallery();
  rejoined.restore(game.snapshot());
  expect(rejoined.seated).toBe(false);
  expect(rejoined.player).toEqual(before.player);
  expect(rejoined.clearFootstep(approach.x, approach.z)).toBe(true);

  expect(seats.leave()).toBe(true);
  expect(seats.canPhotograph()).toBe(true);
  expect(game.snapshot()).toEqual(before);
  expect(game.walkingOnGround).toBe(true);
  const position = { ...game.player };
  for (let i = 0; i < 12; i++) game.tick(1 / 60, 0, 1, false, false);
  expect(Math.hypot(game.player.x - position.x, game.player.z - position.z)).toBeGreaterThan(0.2);
});

test("a wall between the approach and the cushion disables the nearby chair", () => {
  const { game, campus, surfaces, seats } = gallery();
  surfaces.wall(campus, -0.57, 0, 0.11, 1, y, y + 2);
  expect(game.clearFootstep(approach.x, approach.z)).toBe(true);
  expect(seats.available()).toBeUndefined();
  expect(seats.canPhotograph()).toBe(false);
  expect(seats.enter()).toBe(false);
  expect(game.player).toEqual({ ...approach, yaw: 0.3 });
});

test("the seat stays unavailable from another level, outside the approach, or in transport", () => {
  const { game, seats } = gallery();
  expect(createQinyeSeating(game, [{ ...chair, y: y + 3, seatY: chair.seatY + 3 }]).enter()).toBe(
    false,
  );
  expect(game.walkTo({ x: approach.x, z: approach.z + 0.9 }, 0)).toBe(true);
  expect(seats.enter()).toBe(false);
  expect(game.walkTo(approach, 0)).toBe(true);
  game.passengerY = y;
  expect(seats.enter()).toBe(false);
});

test("external relocation clears the restaurant seat without restoring its old aisle", () => {
  const { game, seats } = gallery();
  expect(seats.enter()).toBe(true);
  const destination = { x: approach.x, z: approach.z + 1.5 };
  expect(game.walkTo(destination, 0.7)).toBe(true);
  expect(seats.chair()).toBeUndefined();
  expect(seats.leave()).toBe(false);
  expect(game.player).toEqual({ ...destination, yaw: 0.7 });
});
