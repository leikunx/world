import { expect, test } from "bun:test";
import { PerspectiveCamera, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { chaseState, follow, seatedEye } from "../src/pages/home/follow-camera";
import { distance, Game, type WalkTarget } from "../src/pages/home/game";
import {
  createHaiyun202Seating,
  haiyun202DoorCrossing,
  haiyun202Doors,
  haiyun202Seats,
} from "../src/pages/home/haiyun-classroom-seating";
import { along, haiyun } from "../src/pages/home/public-places";
import { terrainHeight } from "../src/pages/home/relief";
import { haiyunRooms } from "../src/pages/home/teaching-halls";
import { WalkingGuide } from "../src/pages/home/walking-route";

const floorY = haiyun.floor + haiyun.rise;
const dt = 1 / 60;

function district(high: boolean) {
  const game = new Game();
  const campus = new Campus(new Scene(), game, high);
  campus.sign = () => {};
  haiyunRooms(campus, terrainHeight(908, 429));
  return { game, campus };
}

function foot(game: Game) {
  return { ...game.player, y: game.footSupport?.y };
}

function followTo(game: Game, target: WalkTarget) {
  expect(target.arrivalHint).toBeTruthy();
  const guide = new WalkingGuide(game, target, true);
  for (let i = 0; i < 250 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
  guide.toggleFollow();
  const relocations = game.relocations;
  const crossings: NonNullable<ReturnType<typeof haiyun202DoorCrossing>>[] = [];
  // The HUD completes a precise arrival within 0.4 m.
  for (let i = 0; i < 1500 && guide.following && distance(game.player, target) >= 0.4; i++) {
    const from = foot(game);
    const input = guide.steer(0, 1, dt, false);
    game.tick(dt, input?.x ?? 0, input?.y ?? 0, false, false);
    guide.update();
    if (game.footSupport?.floor !== 2 || game.relocations !== relocations)
      throw new Error("The 202 route left the floor or relocated the walker");
    const crossing = haiyun202DoorCrossing(from, foot(game));
    if (crossing) crossings.push(crossing);
  }
  guide.dispose();
  for (let i = 0; i < 35; i++) game.tick(dt, 0, 0, false, false);
  expect(distance(game.player, target), target.name).toBeLessThan(0.42);
  return crossings;
}

for (const high of [false, true]) {
  for (const choice of ["window", "aisle"] as const) {
    for (const entry of ["stairs", "gallery"] as const) {
      test(`202 ${choice} from ${entry} on ${high ? "high" : "low"} detail`, () => {
        const { game } = district(high);
        const seating = createHaiyun202Seating(game);
        const exit = entry === "stairs" ? "gallery" : "stairs";
        const { approach, seat } = haiyun202Seats[choice];
        expect(game.teleport(haiyun202Doors[entry].outside, -haiyun.yaw, 0, 2)).toBe(true);
        expect(seating.available()).toBeUndefined();
        expect(followTo(game, approach)).toEqual([{ door: entry, entering: true }]);
        expect(game.walks?.roomAt(game.player.x, game.player.z, game.height)?.code).toBe("202");
        expect(seating.available()).toBe(choice);
        expect(seating.enter(choice === "window" ? "aisle" : "window")).toBe(false);
        if (high) game.changeView();
        const original = game.snapshot();
        expect(game.clearFootstep(seat.x, seat.z)).toBe(false);

        expect(seating.enter(choice)).toBe(true);
        expect(seating.occupied()).toBe(choice);
        expect(seating.available()).toBeUndefined();
        expect(game.player).toEqual({ x: seat.x, z: seat.z, yaw: seat.yaw });
        expect(game.height).toBeCloseTo(floorY);
        expect(game.snapshot()).toEqual(original);
        for (let i = 0; i < 16; i++) game.tick(dt, 1, 1, false, false);
        expect(game.player).toEqual({ x: seat.x, z: seat.z, yaw: seat.yaw });

        const camera = new PerspectiveCamera(61, high ? 1360 / 800 : 390 / 844, 0.1, 400);
        follow(game, camera, chaseState({ matches: false }), dt);
        camera.updateMatrixWorld(true);
        expect(camera.position.toArray()).toEqual([seat.x, floorY + seatedEye, seat.z]);
        const [boardX, boardZ] = along(haiyun, (2 + haiyun.width / 2 - 0.22) / 2, -12.88 + 0.233);
        const board = new Vector3(boardX, floorY + 1.84, boardZ).project(camera);
        expect(board.x).toBeCloseTo(0, 5);
        expect(board.y).toBeCloseTo(0, 5);

        expect(seating.leave()).toBe(true);
        expect(seating.leave()).toBe(false);
        expect(seating.occupied()).toBeUndefined();
        expect(game.snapshot()).toEqual(original);
        expect(game.clearFootstep(original.player.x, original.player.z)).toBe(true);
        expect(followTo(game, haiyun202Doors[exit].outside)).toEqual([
          { door: exit, entering: false },
        ]);
        expect(game.walks?.roomAt(game.player.x, game.player.z, game.height)?.code).toBeUndefined();
      });
    }
  }
}

test("202 seats refuse the first floor, outside the room, a passenger and a head obstruction", () => {
  const { game, campus } = district(false);
  const seating = createHaiyun202Seating(game);
  const { approach, seat } = haiyun202Seats.window;
  expect(game.teleport(approach, -haiyun.yaw, 0, 1)).toBe(true);
  expect(seating.enter("window")).toBe(false);
  expect(game.teleport(haiyun202Doors.gallery.outside, -haiyun.yaw, 0, 2)).toBe(true);
  expect(seating.available()).toBeUndefined();
  expect(game.teleport(approach, -haiyun.yaw, 0, 2)).toBe(true);
  expect(seating.available()).toBe("window");
  game.passengerY = floorY;
  expect(seating.enter("window")).toBe(false);
  game.passengerY = undefined;
  campus.place(seat.x, seat.z, 0);
  game.walks!.wall(campus, 0, 0, 0.38, 0.38, floorY + 1, floorY + 1.6);
  expect(game.clearFootstep(approach.x, approach.z)).toBe(true);
  expect(seating.enter("window")).toBe(false);
});

test("external relocation clears the 202 occupied action", () => {
  const { game } = district(false);
  const seating = createHaiyun202Seating(game);
  expect(game.teleport(haiyun202Seats.aisle.approach, -haiyun.yaw, 0, 2)).toBe(true);
  expect(seating.enter("aisle")).toBe(true);
  expect(game.teleport(haiyun202Doors.stairs.outside, -haiyun.yaw, 0, 2)).toBe(true);
  expect(seating.occupied()).toBeUndefined();
  expect(seating.leave()).toBe(false);
});

test("202 doorway crossing requires the open lane on the second floor", () => {
  const { stairs, gallery } = haiyun202Doors;
  const local = (u: number, v: number) => {
    const [x, z] = along(haiyun, u, v);
    return { x, z, y: floorY };
  };
  expect(haiyun202DoorCrossing(stairs.outside, stairs.inside)).toBeUndefined();
  expect(
    haiyun202DoorCrossing({ ...gallery.outside, y: haiyun.floor }, gallery.point),
  ).toBeUndefined();
  expect(haiyun202DoorCrossing(local(1.6, -9.4), local(2.4, -9.4))).toBeUndefined();
  expect(haiyun202DoorCrossing(local(7.5, -3.9), local(7.5, -3))).toBeUndefined();
  expect(haiyun202DoorCrossing(local(9, -4), local(9, -3.6))).toBeUndefined();
  expect(haiyun202DoorCrossing(local(9, -3.25), local(9, -3.45))).toEqual({
    door: "gallery",
    entering: true,
  });
});
