import { expect, test } from "bun:test";
import { Game } from "../src/pages/home/game";
import { guideEntries, walkFromScene } from "../src/pages/home/scene-guide";

test("every guided view has a nearby, unobstructed walking start", () => {
  for (const [key, { entry }] of guideEntries) {
    expect(entry.views.length).toBeGreaterThanOrEqual(2);
    for (const [i, view] of entry.views.entries()) {
      expect(view.every(Number.isFinite)).toBe(true);
      const g = new Game();
      const [point, yaw, pitch] = walkFromScene(entry, i);
      const label = key + " #" + (i + 1);
      expect(g.teleport(point, yaw, pitch), label).toBe(true);
      const { x, z } = g.player;
      expect(g.solid(x, z, 0.34), label).toBe(false);
      expect(Math.hypot(point.x - x, point.z - z), label).toBeLessThan(25);
      for (let frame = 0; frame < 18; frame++) g.tick(1 / 60, 0, 1, false, false);
      expect(Math.hypot(g.player.x - x, g.player.z - z), label).toBeGreaterThan(0.25);
    }
  }
});

test("the swan close-ups keep their subjects in sight from a walkable bank", () => {
  const { entry } = guideEntries.get("scene-swans")!;
  for (const i of [1, 2]) {
    const [point, yaw, pitch] = walkFromScene(entry, i);
    const [, , , tx, , tz] = entry.views[i]!;
    expect(yaw).toBeCloseTo(Math.atan2(tx - point.x, point.z - tz), 6);
    const g = new Game();
    expect(g.walkTo(point, yaw, pitch)).toBe(true);
    expect(g.player).toMatchObject(point);
    for (let frame = 0; frame < 18; frame++) g.tick(1 / 60, 0, 1, false, false);
    expect(g.boating).toBe(false);
    expect(g.canBoardFurong).toBe(true);
    g.interact();
    expect(g.boating).toBe(true);
  }
});
