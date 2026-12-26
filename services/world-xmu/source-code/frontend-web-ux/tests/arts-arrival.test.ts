import { registerArtsRoofs } from "./arts-roofs";
import { expect, test } from "bun:test";
import { PerspectiveCamera, Scene, Vector3 } from "three";
import { artsBuildings } from "../src/pages/home/arts";
import { frame, west } from "../src/pages/home/arts/axes";
import { artTour } from "../src/pages/home/arts/tour";
import { travelTarget, travelTo } from "../src/pages/home/atlas";
import { campusPlaces, walkStart } from "../src/pages/home/campus-index";
import { Campus } from "../src/pages/home/campus";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game, distance, stops, type Point } from "../src/pages/home/game";
import { walkFromScene } from "../src/pages/home/scene-guide";
import reference from "../../../test/dataset/412-艺术学院西院停车前坪/01-真实资料/前坪构图.json";
import court from "../../../test/dataset/412-艺术学院西院停车前坪/07-测试用例/前坪构图.json";

const index = stops.findIndex((s) => s.name === "艺术学院");
const stop = stops[index]!;
function arrive(mode: "walk" | "car" | "flight" | "roof" = "walk") {
  const game = new Game();
  const c = new Campus(new Scene(), game, true);
  c.sign = () => {};
  artsBuildings(c);
  game.character = "changfeng";
  if (mode === "car") expect(game.interact()).toBe("");
  if (mode === "roof" || mode === "flight") {
    registerArtsRoofs(c);
    const roof = walkFromScene(artTour, 21);
    expect(game.teleport(...roof, artTour.chapters[21]!.level)).toBe(true);
    expect(game.height).toBeGreaterThan(30);
    if (mode === "flight") {
      game.toggleFlight();
      expect(game.flying).toBe(true);
      const height = game.height;
      for (let i = 0; i < 100; i++) game.tick(1 / 60, 0, 0, false, false);
      expect(game.height).toBeGreaterThan(height + 4);
    }
  }
  const target = travelTarget(game, stop, index);
  expect(travelTo(game, stop, index)).toBe("已抵达 · 艺术学院");
  expect(game.height).toBeCloseTo(17, 3);
  expect(game.driving).toBe(mode === "car");
  expect(game.flying || game.onRoof || game.firstPerson).toBe(false);
  expect(game.visited.has(index)).toBe(true);
  expect(game.stampArrival).toBe(index);
  expect([game.subject.x, game.height, game.subject.z]).toEqual(court.估计.地面);
  expect(game.view).toBeCloseTo(1.08349, 4);
  expect(game.pitch).toBeCloseTo(0.0918, 4);
  expect(distance(game.subject, target)).toBeLessThan(0.001);
  return game;
}
test("412 · numbered map button, campus directory and default walk share the west court, not the sea wall", () => {
  const g = arrive();
  const p = campusPlaces.find((p) => p.key === "b389900")!;
  expect(walkStart(p)).toEqual(g.player);
  expect(p.pitch).toBe(g.pitch);
  const [at, yaw, pitch] = walkFromScene(artTour, 0);
  expect({ ...at, yaw }).toEqual(g.player);
  expect(pitch).toBe(g.pitch);
  expect(distance(walkFromScene(artTour, 1)[0], at)).toBeGreaterThan(10);
  const first = Math.hypot(at.x - 458, at.z - 380.1) - 25.05;
  expect(first).toBeGreaterThan(8);
  expect(first).toBeLessThan(9);
  const state = g.snapshot();
  g.reset();
  g.restore(state);
  expect(distance(g.player, at)).toBeLessThan(0.001);
  expect(g.height).toBeCloseTo(17, 3);
  expect(g.view).toBeCloseTo(yaw, 4);
  expect(g.pitch).toBeCloseTo(pitch, 4);
});
test("412 · the 22 forecourt anchors stay in the requested wide third-person frame", () => {
  const g = arrive(),
    camera = new PerspectiveCamera(61, 2552 / 1288, 0.19, 2400);
  const chase = chaseState({ matches: false });
  for (let i = 0; i < 60; i++) {
    g.tick(1 / 60, 0, 0, false, false);
    follow(g, camera, chase, 1 / 60);
  }
  camera.updateMatrixWorld();
  const pts: Vector3[] = [];
  const gate = { x: 458.8, z: 388.65, yaw: -0.546 };
  function add(axes: typeof gate, x: number, y: number, z: number) {
    const at = frame(axes, x, z);
    pts.push(new Vector3(at.x, y + 17, at.z));
  }
  // Independent survey of the sign, lanterns, registration plates, studio
  // sign and paving joints. The reference crop omits 6 px left and 12 px top.
  for (const side of [-1, 1]) add(gate, 3.675 * side, 10.175, 0.5685);
  for (const side of [-1, 1]) add(gate, 3.64 * side, 9.06, 0.54);
  add(gate, -0.938, 9.367, 0.554);
  for (const i of [4, 7, 10]) add(west, -6.89, 10.61, 7.99 + i * 2.31);
  for (const z of [25.8, 30.37, 33.37]) add(west, -12.139, 0.545, z);
  for (const y of [1, -1])
    for (const x of [-1, 1]) add(west, -0.134, 3.29 + y * 0.325, 30.9 + x * 1.95);
  for (const [j, k] of [
    [1, 5],
    [2, 5],
    [3, 5],
    [4, 5],
    [3, 6],
    [4, 6],
    [3, 4],
  ] as const)
    add(west, -40 + j * 3.89, 0.019, 9.5 + k * 3.09);
  const anchors = reference.资料[0]!.观察;
  expect(anchors.length).toBe(22);
  expect(pts.length).toBe(anchors.length);
  for (const [i, p] of pts.entries()) {
    const { x, y, z } = p.project(camera);
    const {
      对象,
      像素: [u, v],
    } = anchors[i]!;
    expect(Math.abs(z)).toBeLessThan(1);
    expect(Math.abs(1276 * (x + 1) - 6 - u!), 对象).toBeLessThan(10);
    expect(Math.abs(644 * (1 - y) - 12 - v!), 对象).toBeLessThan(10);
  }
});
test("412 · from the arrival walk upstairs and back, enter the sculpture studio and leave on foot", () => {
  const g = arrive();
  const start = { ...g.player };
  const walk = (points: Point[]) => {
    for (const p of points) {
      for (let i = 0; i < 650 && distance(g.player, p) > 0.09; i++) {
        g.view = Math.atan2(p.x - g.player.x, g.player.z - p.z);
        const y = g.height;
        g.tick(1 / 60, 0, Math.min(1, distance(g.player, p) * 3), false, false);
        expect(Math.abs(g.height - y)).toBeLessThan(0.25);
      }
      expect(distance(g.player, p)).toBeLessThan(0.1);
    }
  };
  const stairs = [
    start,
    { x: 449.3, z: 406.4 },
    { x: 452.01, z: 398.17 },
    { x: 453.83, z: 392.28 },
    { x: 458.8, z: 388.65 },
  ];
  const studio = [
    start,
    { x: 454, z: 407.35 },
    frame(west, -15, 21.5),
    frame(west, -5, 19.85),
    frame(west, 5.3, 19.85),
    frame(west, 5.3, 25.2),
  ];
  const previous = g.relocations;
  walk(stairs);
  expect(g.height).toBeCloseTo(22.28, 2);
  walk(stairs.reverse());
  expect(g.height).toBeCloseTo(17, 2);
  walk(studio);
  expect(g.walks?.roomAt(g.player.x, g.player.z, g.height)?.hint).toContain("雕塑工作室");
  walk(studio.reverse());
  expect(g.height).toBeCloseTo(17, 2);
  expect(g.relocations).toBe(previous);
});
for (const mode of ["roof", "flight", "car"] as const)
  test("412 · clear the previous height and leave room to dismount · " + mode, () => {
    const g = arrive(mode);
    if (mode === "car") {
      expect(g.interact()).toBe("");
      expect(g.driving).toBe(false);
      expect(distance(g.player, stop)).toBeLessThan(4);
      expect(g.height).toBeCloseTo(17, 1);
    }
  });
