import { expect, test } from "bun:test";
import { InstancedMesh, MeshBasicMaterial, Scene } from "three";
import { isSaveData } from "../../backend-service/save";
import { artsBuildings } from "../src/pages/home/arts";
import { frame, north, west } from "../src/pages/home/arts/axes";
import { roofMap } from "../src/pages/home/blender-buildings";
import { Campus } from "../src/pages/home/campus";
import { Game, distance, type Point } from "../src/pages/home/game";

const game = new Game();
const campus = new Campus(new Scene(), game, true);
campus.sign = () => {};
artsBuildings(campus);

const roofs = roofMap();
const material = new MeshBasicMaterial();
for (const [shape, items] of campus.bins) {
  const roof = items.filter((item) => item.rooftop);
  if (!roof.length) continue;
  const mesh = new InstancedMesh(shape, material, roof.length);
  roof.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
  roofs.index(mesh);
}
game.roofHeight = roofs.height;
game.roofSurface = roofs.surfaces.height;

const n = (x: number, z: number) => frame(north, x, z);
const w = (x: number, z: number) => frame(west, x, z);
const d = [n(53.14, -29.16), n(59.04, -29.16), n(59.04, -25.93), n(53.14, -25.93)];
const e = [n(15.43, -37.6), n(15.43, -45.32), n(18.37, -45.32), n(18.37, -37.6)];
const hall = [w(29.8, 18.97), w(29.8, 10.34), w(33.24, 10.34), w(33.24, 18.97)];

function walk(path: readonly Point[]) {
  for (const point of path) {
    for (let i = 0; i < 1440 && distance(game.player, point) > 0.09; i++) {
      const y = game.height;
      game.view = Math.atan2(point.x - game.player.x, game.player.z - point.z);
      game.tick(1 / 60, 0, Math.min(1, distance(game.player, point) * 3), false, false);
      expect(Math.abs(game.height - y)).toBeLessThan(0.246);
    }
    expect(distance(game.player, point), `walking to ${point.x}, ${point.z}`).toBeLessThan(0.091);
  }
}

function idle(frames: number) {
  for (let i = 0; i < frames; i++) game.tick(1 / 60, 0, 0, false, false);
}

for (const [name, start, lower, upper, height, waypoints] of [
  ["428 D 楼高墙天台", d[3]!, 5, 6, 37.64, d],
  ["429 E 楼油画平台", e[3]!, 6, 7, 41.48, [...e, n(0.04, -37.6), n(-0.25, -33.08)]],
  ["430 E 楼小天台", e[3]!, 7, 8, 45.32, e],
  ["427 音乐厅观海露台", hall[3]!, 3, 4, 29.96, [...hall, w(31.5, 37.45), w(18, 38.8)]],
  ["426 音乐厅上层屋面", hall[3]!, 4, 5, 33.8, hall],
] as const) {
  test(`${name}可步行上楼、垂直起降并原路下楼`, () => {
    game.reset();
    expect(game.teleport(start, 0, undefined, lower)).toBe(true);
    const lowerHeight = game.height;
    walk(waypoints);
    expect(game.footSupport?.floor).toBe(upper);
    expect(game.height).toBeCloseTo(height, 4);
    expect(game.flightBlockedReason).toBeUndefined();
    const takeoff = { ...game.player };

    game.toggleFlight();
    expect(game.flying).toBe(true);
    expect(game.height).toBeCloseTo(height, 4);
    expect(distance(game.player, takeoff)).toBe(0);
    const launching = game.snapshot();
    expect(launching.walkLevel).toBeUndefined();
    expect(isSaveData(launching)).toBe(true);
    game.restore(launching);
    expect(game.snapshot()).toEqual(launching);

    idle(1);
    expect(game.height).toBeGreaterThan(height);
    expect(game.height).toBeLessThan(height + 0.025);
    idle(150);
    expect(game.height).toBeGreaterThan(height + 12);
    expect(distance(game.player, takeoff)).toBeLessThan(0.01);
    expect(game.overRoof).toBe(true);
    game.toggleFlight();
    expect(game.approachingRoof).toBe(true);
    for (let i = 0; i < 300 && game.flying; i++) idle(1);
    expect(game.flying).toBe(false);
    expect(game.footSupport?.floor).toBe(upper);
    expect(game.height).toBeCloseTo(height, 4);
    expect(distance(game.player, takeoff)).toBeLessThan(0.01);
    expect(game.flightBlockedReason).toBeUndefined();

    const landed = game.snapshot();
    expect(landed.walkLevel).toBe(upper);
    expect(isSaveData(landed)).toBe(true);
    game.restore(landed);
    expect(game.snapshot()).toEqual(landed);
    walk([...waypoints].reverse().concat(start));
    expect(game.footSupport?.floor).toBe(lower);
    expect(game.height).toBeCloseTo(lowerHeight, 4);
  });
}

test("屋面楼梯间门檐、油画画室及音乐厅内禁止起飞", () => {
  for (const [point, floor] of [
    [n(54.35, -25.85), 6],
    [n(-0.25, -42.32), 7],
    [w(14, 14.38), 3],
  ] as const) {
    game.reset();
    expect(game.teleport(point, 0, undefined, floor)).toBe(true);
    expect(game.roofSurface!(point.x, point.z)).toBeGreaterThan(game.height + 2.5);
    const before = game.snapshot();
    expect(game.flightBlockedReason).toContain("腾云");
    expect(game.toggleFlight()).toBe(game.flightBlockedReason!);
    expect(game.snapshot()).toEqual(before);
  }
});

test("没有步行层的 A 楼屋顶仍可单独着陆、读档和复飞", () => {
  game.reset();
  const point = n(4, -11.63);
  const height = game.roofSurface!(point.x, point.z)!;
  game.restore({ ...game.snapshot(), player: { ...point, yaw: 0 }, flightY: height + 18 });
  game.toggleFlight();
  expect(game.approachingRoof).toBe(true);
  for (let i = 0; i < 300 && game.flying; i++) idle(1);
  expect(game.onRoof).toBe(true);
  const landed = game.snapshot();
  expect(landed.rooftop).toBe(true);
  expect(isSaveData(landed)).toBe(true);
  game.restore(landed);
  expect(game.snapshot()).toEqual(landed);
  game.toggleFlight();
  expect(game.height).toBeCloseTo(height, 4);
  idle(150);
  expect(game.height).toBeGreaterThan(height + 12);
});

test("426-俯10/11 • 西院三处筒体的顶面和大屋盖分开支持降落", () => {
  for (const [point, y] of [
    [n(-8.91, -15.7), 39.576],
    [w(16.91, 10.67), 41.61],
    [w(1.18, 14.73), 38.28],
    [w(14, 21.42), 35.3075],
  ] as const) {
    const { x, z } = point;
    expect(roofs.surfaces.height(x, z, true), JSON.stringify(point)).toBeCloseTo(y, 3);
    game.reset();
    game.restore({ ...game.snapshot(), player: { x, z, yaw: 0 }, rooftop: true });
    expect(game.height).toBeCloseTo(y, 3);
    expect(game.flightBlockedReason).toBeUndefined();
    game.toggleFlight();
    expect(game.flying).toBe(true);
    idle(85);
    expect(game.height).toBeGreaterThan(y + 5);
    game.toggleFlight();
    idle(260);
    expect(game.flying).toBe(false);
    expect(game.height).toBeCloseTo(y, 3);
  }
});
