import { expect, test } from "bun:test";
import { Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { createPhysicsSeating } from "../src/pages/home/physics-seat";
import { physicsRoom, physicsSeat } from "../src/pages/home/physics-seat-plan";
import { physicsInviteText } from "../src/pages/home/physics-share";
import { along, apartments, schools, type School } from "../src/pages/home/public-places";
import { openWing } from "../src/pages/home/teaching-halls";

function withTeachingWing(school: School) {
  const game = new Game();
  const campus = new Campus(new Scene(), game, false);
  campus.sign = () => {};
  openWing(campus, school);
  return game;
}

test("the recorded 203 pose gives friends a game location and directions from the west gate", () => {
  const game = withTeachingWing(apartments);
  expect(game.teleport({ x: 1119.08, z: -309 }, 2.723, 0.1485, physicsRoom.floor)).toBe(true);
  const text = physicsInviteText(game);
  expect(text).toContain("游戏里一起上大学物理课");
  expect(text).toContain("厦大思明校区的曾厝垵学生公寓教学楼 2 楼 203 教室");
  expect(text).toContain("从海韵学生公寓西门进，绕过车架东端。穿过双塔拱门");
  expect(text).toContain("左转沿南廊到中央楼梯。上到二楼，从楼梯平台右转进教室");
});

test("the landing, adjacent classroom, lower storey and other building omit the 203 invitation", () => {
  const game = withTeachingWing(apartments);
  const landing = { x: 1116.5, z: -308.61 };
  expect(game.teleport(landing, 0, 0, physicsRoom.floor)).toBe(true);
  expect(game.footSupport?.floor).toBe(physicsRoom.floor);
  expect(physicsInviteText(game)).toBeUndefined();

  const [x, z] = along(apartments, -2.85, -10.85);
  expect(game.teleport({ x, z }, 0, 0, physicsRoom.floor)).toBe(true);
  expect(game.walks?.roomAt(x, z, game.height)?.code).toBe("202");
  expect(physicsInviteText(game)).toBeUndefined();

  expect(game.teleport(physicsSeat.player.stand, 0, 0, 1)).toBe(true);
  expect(game.footSupport?.floor).toBe(1);
  expect(physicsInviteText(game)).toBeUndefined();

  const school = schools[0]!;
  const other = withTeachingWing(school);
  const [otherX, otherZ] = along(school, 2.85, -10.85);
  expect(other.teleport({ x: otherX, z: otherZ }, 0, 0, physicsRoom.floor)).toBe(true);
  expect(other.walks?.roomAt(otherX, otherZ, other.height)?.code).toBe("203");
  expect(physicsInviteText(other)).toBeUndefined();
});

test("203 invitation remains available while sitting at the window desk", () => {
  const game = withTeachingWing(apartments);
  const stand = physicsSeat.player.stand;
  expect(game.teleport(stand, stand.yaw, 0, physicsRoom.floor)).toBe(true);
  const standing = physicsInviteText(game);
  expect(standing).toBeString();
  const seating = createPhysicsSeating(game);
  expect(seating.enter()).toBe(true);
  expect(game.footSupport).toBeUndefined();
  expect(physicsInviteText(game)).toBe(standing);
  expect(seating.leave()).toBe(true);
  expect(physicsInviteText(game)).toBe(standing);
});
