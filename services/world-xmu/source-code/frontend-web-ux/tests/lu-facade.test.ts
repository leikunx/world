import { expect, test } from "bun:test";
import { Box3, Color, Scene, Vector3 } from "three";
import { buildings } from "../src/pages/home/architecture";
import { Campus } from "../src/pages/home/campus";
import { buildCollegeDetails } from "../src/pages/home/college-details";
import { collegeFrames } from "../src/pages/home/college-scenes";
import { Game, groundLevel } from "../src/pages/home/game";
import { pane } from "../src/pages/home/living-palette";
import { terrainHeight } from "../src/pages/home/relief";

const [east, south, yaw] = collegeFrames.chemistry;
const base = terrainHeight(east, south);
const facing = -yaw;
const along = (point: { x: number; z: number }) =>
  (point.x - east) * Math.sin(yaw) + (point.z - south) * Math.cos(yaw);

function build(high: boolean) {
  const game = new Game();
  const campus = new Campus(new Scene(), game, high);
  campus.sign = () => {};
  buildings(campus);
  buildCollegeDetails(campus);
  campus.place(east, south, yaw);
  return { campus, game };
}

test("the double arch sits below five rows of Lu Jiaxi Building's local facade", () => {
  const { campus } = build(false);
  const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
  const parts = campus.bins.get(campus.block)!.flatMap(({ matrix, color, rooftop }) => {
    const center = new Vector3().setFromMatrixPosition(matrix);
    if (Math.abs(center.x - east) > 11 || Math.abs(center.z - south) > 6) return [];
    const { elements } = matrix;
    const front = along(center) + Math.hypot(elements[8]!, elements[9]!, elements[10]!) / 2;
    const top = unit.clone().applyMatrix4(matrix).max.y - base;
    return [{ center, front, top, color, rooftop }];
  });
  const brick = new Color("#ad614a");
  const arches = parts.filter(({ center, color }) => color.equals(brick) && along(center) > 3.3);
  const apex = Math.max(...arches.map(({ top }) => top));
  const roof = Math.max(...parts.filter(({ rooftop }) => rooftop).map(({ top }) => top));
  expect(apex).toBeGreaterThan(6);
  expect((apex - 0.9) / (roof - 0.9)).toBeLessThan(0.32);
  const windowColor = new Color(pane);
  const rows = new Set(
    parts
      .filter(({ center, color }) => color.equals(windowColor) && center.y - base > apex)
      .map(({ center }) => (center.y - base).toFixed(2)),
  );
  expect(rows.size).toBe(5);
  const doorColor = new Color("#31515b");
  const glass = parts.filter(({ color }) => color.equals(doorColor));
  expect(glass).toHaveLength(4);
  expect(Math.max(...glass.map(({ front }) => front))).toBeCloseTo(2.707, 3);
});

for (const high of [false, true]) {
  test(`short steps carry the player to the recessed glass in ${high ? "high" : "low"} quality`, () => {
    const { campus, game } = build(high);
    const start = campus.project(0, 13.4);
    expect(game.walkTo(start, facing)).toBe(true);
    let usedStairs = false;
    for (let i = 0; i < 480; i++) {
      game.tick(1 / 60, 0, 1, high, false);
      if (game.footSupport?.deck.count) usedStairs = true;
    }
    expect(usedStairs).toBe(true);
    const stoppedAt = along(game.player);
    expect(stoppedAt).toBeGreaterThanOrEqual(2.8 + 0.34 - 0.01);
    expect(stoppedAt).toBeLessThan(3.22);
    expect(game.height).toBeCloseTo(base + 0.9, 3);
    for (let i = 0; i < 320 && along(game.player) < 13; i++) game.tick(1 / 60, 0, -1, high, false);
    expect(along(game.player)).toBeGreaterThanOrEqual(13);
    expect(game.footSupport).toBeUndefined();
    expect(game.height).toBeCloseTo(groundLevel(game.player.x, game.player.z), 4);
  });
}

test("restoring a save at a moved brick pier keeps the player beside the entrance", () => {
  const { campus, game } = build(false);
  const previous = campus.project(1.57, 3.66);
  expect(game.solid(previous.x, previous.z, 0.34)).toBe(true);
  game.restore({ ...game.snapshot(), player: { ...previous, yaw: facing }, visited: [8] });
  expect(game.visited.has(8)).toBe(true);
  expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
  expect(Math.hypot(game.player.x - previous.x, game.player.z - previous.z)).toBeLessThan(2);
});
