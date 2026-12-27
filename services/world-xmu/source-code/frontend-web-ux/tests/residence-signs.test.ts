import { expect, test } from "bun:test";
import { Mesh, MeshBasicMaterial, PerspectiveCamera, Scene } from "three";
import { buildings } from "../src/pages/home/architecture";
import { Campus } from "../src/pages/home/campus";
import { dananLanes } from "../src/pages/home/danan-lanes";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game, type Point } from "../src/pages/home/game";
import { hillsideCourts } from "../src/pages/home/hillside-courts";
import { perimeter } from "../src/pages/home/perimeter";
import {
  residenceFrontAt,
  residenceFronts,
  type ResidenceFront,
} from "../src/pages/home/residence-front";
import { buildResidenceSigns } from "../src/pages/home/residence-signs";
import { WalkingGuide } from "../src/pages/home/walking-route";

function district() {
  const game = new Game();
  const campus = new Campus(new Scene(), game, false);
  const sign = campus.sign;
  campus.sign = () => {};
  buildings(campus);
  perimeter(campus);
  hillsideCourts(campus);
  dananLanes(campus);
  campus.sign = sign;
  return { game, campus };
}

const point = ([x, z]: [number, number]) => ({ x, z });
const placement = ({ ox, oz, axis, base, lot, finishKey, rooftop }: Campus) => [
  ox,
  oz,
  axis,
  base,
  lot,
  finishKey,
  rooftop,
];

function walk(game: Game, start: Point, entry: ResidenceFront) {
  const end = point(entry.walk);
  expect(game.walkTo(start, 0)).toBe(true);
  expect(distance(game.player, start)).toBeLessThan(0.001);
  const guide = new WalkingGuide(game, end, true);
  const dt = 1 / 60;
  for (let i = 0; i < 600 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
  guide.toggleFollow();
  for (let i = 0; i < 650 && distance(game.player, end) > 0.45; i++) {
    if (i % 5 === 0) guide.update();
    const motion = guide.steer(0, 1, dt, false);
    game.tick(dt, motion?.x ?? 0, motion?.y ?? 1, false, false);
  }
  guide.dispose();
  expect(distance(game.player, end)).toBeLessThan(0.45);
  expect(residenceFrontAt(game.player.x, game.player.z)?.key).toBe(entry.key);
}

test("eight signs are fitted to the correct game doors and leave physical access unchanged", () => {
  const { game, campus } = district();
  const obstacles = game.obstacles.length;
  const walls = game.walls.length;
  const before = placement(campus);
  buildResidenceSigns(campus);
  expect(game.obstacles).toHaveLength(obstacles);
  expect(game.walls).toHaveLength(walls);
  expect(placement(campus)).toEqual(before);
  const signs = campus.scene.children.filter((mesh) => mesh.name.endsWith(" · 门牌"));
  expect(signs).toHaveLength(8);
  for (const entry of Object.values(residenceFronts)) {
    const front = entry!;
    const sign = signs.find((mesh) => mesh.name === front.name + " · 门牌") as Mesh;
    expect(sign.material).toBeInstanceOf(MeshBasicMaterial);
    expect(distance(sign.position, point(front.look))).toBeLessThan(0.001);
    expect(sign.rotation.y).toBeCloseTo(front.yaw, 6);
    const standing = point(front.walk);
    expect(game.solid(standing.x, standing.z, 0.62)).toBe(false);
    expect(game.walkTo(standing, -front.yaw, front.pitch)).toBe(true);
    expect(distance(game.player, standing)).toBeLessThan(0.001);
    expect(residenceFrontAt(standing.x, standing.z)?.key).toBe(front.key);
    const behind = residenceFrontAt(front.x - Math.sin(front.yaw), front.z - Math.cos(front.yaw));
    expect(behind).toBeUndefined();
    const eye = new PerspectiveCamera(61, 1360 / 800, 0.19, 2400);
    const chase = chaseState({ matches: true });
    for (let i = 0; i < 75; i++) follow(game, eye, chase, 1 / 60);
    expect(distance(eye.position, standing)).toBeGreaterThan(2.75);
    eye.updateMatrixWorld();
    const screen = sign.position.clone().project(eye);
    expect(Math.abs(screen.x)).toBeLessThan(0.15);
    expect(Math.abs(screen.y)).toBeLessThan(0.92);
    for (let i = 0; i < 210; i++) {
      game.tick(1 / 60, 0, 1, false, false);
      expect(residenceFrontAt(game.player.x, game.player.z)?.key).toBe(front.key);
    }
    const threshold = distance(game.player, front);
    expect(threshold).toBeGreaterThanOrEqual(0.34);
    expect(threshold).toBeLessThan(1.08);
  }
});

test("Danan 5 and 7 are distinct approaching either way or through Guoguang Lane One", () => {
  const { game } = district();
  const five = residenceFronts.b390595!;
  const seven = residenceFronts.b390597!;
  const lane = { x: -647.53, z: -576.44 };
  expect(distance(point(five.walk), point(seven.walk))).toBeGreaterThan(3.9);
  for (const [x, z] of [
    [-650.52, -570.92],
    [-651.45, -570.3],
    [-640.23, -699.875],
    [-648.375, -576.565],
  ] as const)
    expect(residenceFrontAt(x, z)).toBeUndefined();
  for (const daylight of [0, 2]) {
    game.daylight = daylight;
    walk(game, point(five.walk), seven);
    walk(game, point(seven.walk), five);
    walk(game, lane, five);
    walk(game, lane, seven);
  }
});
