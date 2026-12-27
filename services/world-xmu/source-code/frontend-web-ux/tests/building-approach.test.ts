import { expect, test } from "bun:test";
import { PerspectiveCamera, Scene, Vector3 } from "three";
import { buildings } from "../src/pages/home/architecture";
import { buildingApproach } from "../src/pages/home/building-approach";
import { Campus } from "../src/pages/home/campus";
import { jiagengColleges } from "../src/pages/home/college-jiageng";
import { collegeFrames } from "../src/pages/home/college-scenes";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game } from "../src/pages/home/game";
import { along, schools } from "../src/pages/home/public-places";

function district(high: boolean) {
  const game = new Game();
  const campus = new Campus(new Scene(), game, high);
  campus.sign = () => {};
  buildings(campus);
  campus.base = undefined;
  campus.lot = "";
  jiagengColleges(campus);
  campus.place(...collegeFrames.jiageng4);
  return { game, campus };
}

test("the Jiageng approach names stay within their forecourts and stairs", () => {
  for (const [x, z] of [
    [-744.14, -279.73],
    [-744.61, -280.38],
    [-743.9, -282.02],
  ] as const)
    expect(buildingApproach(x, z)).toBe("b382419");
  for (const [x, z] of [
    [-736.5, -271.2],
    [-746.43, -281.13],
    [-740, -288],
  ] as const)
    expect(buildingApproach(x, z)).toBeUndefined();
});

for (const [width, height, reduced, gap] of [
  [1360, 800, false, 1.2],
  [390, 844, true, 1.75],
] as const) {
  test(`025 · two walks to the closed glass at ${width} × ${height}`, () => {
    const { game, campus } = district(!reduced);
    const start = campus.project(0, 6);
    const [x, z, yaw] = collegeFrames.jiageng4;
    const alongFront = (point: { x: number; z: number }) =>
      (point.x - x) * Math.sin(yaw) + (point.z - z) * Math.cos(yaw);
    const camera = new PerspectiveCamera(61, width / height, 0.19, 2400);
    const chase = chaseState({ matches: reduced });
    const dt = 1 / 60;
    expect(game.walkTo(start, -yaw)).toBe(true);
    const tick = (direction: number) => {
      game.tick(dt, 0, direction, false, false);
      follow(game, camera, chase, dt);
      expect(buildingApproach(game.player.x, game.player.z)).toBe("b382419");
    };
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < 130; i++) {
        tick(1);
        if (game.canWalkView && !game.roomView) game.changeView();
      }
      expect(game.roomView).toBe(true);
      expect(game.footSupport?.floor).toBe(0);
      expect(alongFront(game.player)).toBeGreaterThanOrEqual(1.95);
      expect(alongFront(game.player)).toBeLessThan(1.98);
      // The outer handles lie at 1.848 m. Measure the eye in the same frame.
      expect(alongFront(camera.position)).toBeGreaterThanOrEqual(1.848 + gap);
      const position = { ...game.player };
      game.view += 0.63;
      follow(game, camera, chase, dt);
      const look = camera.getWorldDirection(new Vector3());
      expect(Math.atan2(look.x, -look.z)).toBeCloseTo(game.view, 5);
      expect(game.player).toEqual(position);
      game.view -= 0.63;
      for (let i = 0; i < 130 && alongFront(game.player) < 5.8; i++) tick(-1);
      expect(alongFront(game.player)).toBeGreaterThan(5.8);
      expect(distance(camera.position, game.player)).toBeLessThan(0.001);
    }
  });
}

test("024 · the entrance remains open through the central stairs to room 202", () => {
  const { game } = district(false);
  const classroom = schools.find(({ key }) => key === "b382417")!;
  const point = (u: number, v: number) => {
    const [x, z] = along(classroom, u, v);
    return { x, z };
  };
  const start = point(0, classroom.approach);
  expect(game.walkTo(start, -classroom.yaw)).toBe(true);
  expect(buildingApproach(start.x, start.z)).toBe("b382417");
  expect(buildingApproach(...along(classroom, 4, 7))).toBeUndefined();
  const walk = (u: number, v: number) => {
    const target = point(u, v);
    for (let i = 0; i < 600 && distance(game.player, target) > 0.065; i++) {
      game.view = Math.atan2(target.x - game.player.x, game.player.z - target.z);
      game.tick(1 / 60, 0, Math.min(1, distance(game.player, target) * 2.4), false, false);
    }
    expect(distance(game.player, target)).toBeLessThan(0.066);
  };
  walk(0, 0.65);
  expect(buildingApproach(game.player.x, game.player.z)).toBe("b382417");
  expect(game.footSupport?.deck.count).toBeGreaterThan(0);
  walk(0, -1.72);
  expect(game.footSupport?.floor).toBe(1);
  walk(0, -11.13);
  expect(game.footSupport?.floor).toBe(2);
  walk(-8.4, -11.13);
  expect(buildingApproach(game.player.x, game.player.z)).toBeUndefined();
  expect(game.walks?.roomAt(game.player.x, game.player.z, game.height)).toMatchObject({
    code: "202",
    hint: "经济学原理 · 黑板旁通楼梯",
  });
});
