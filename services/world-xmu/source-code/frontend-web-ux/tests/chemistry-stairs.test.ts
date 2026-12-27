import { expect, test } from "bun:test";
import { Raycaster, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { hallFrame, hallPoint, hallStairs as plan } from "../src/pages/home/chemistry-plan";
import { chemistryStairs } from "../src/pages/home/chemistry-stairs";
import { Game } from "../src/pages/home/game";

const { x, z, yaw } = hallFrame;
const dt = 1 / 60;

function district(high: boolean) {
  const game = new Game();
  const campus = new Campus(new Scene(), game, high);
  campus.place(x, z, yaw);
  campus.base = 0;
  chemistryStairs(campus, plan);
  return { game, campus };
}

function walk(game: Game, u: number, v: number, direction: number, sprint = false) {
  const goal = hallPoint(u, v);
  const seen = new Set<number>();
  let previous = game.height;
  for (let i = 0; Math.hypot(game.player.x - goal.x, game.player.z - goal.z) >= 0.2; i++) {
    if (i >= 420) throw new Error("Stair did not reach " + JSON.stringify({ u, v, direction }));
    game.tick(dt, 0, direction, sprint, false);
    expect(Math.abs(game.height - previous)).toBeLessThan(0.245);
    const support = game.footSupport;
    if (support?.deck.count) seen.add(support.y);
    previous = game.height;
  }
  return seen;
}

for (const high of [false, true]) {
  test(`chemistry report hall stairs support the center and both side lanes in both directions · high=${high}`, () => {
    for (const u of [-2.23, 0, 2.23]) {
      const { game } = district(high);
      expect(game.walkTo(hallPoint(u, plan.foot + 1.5), -yaw)).toBe(true);
      const relocations = game.relocations;
      const up = walk(game, u, 0.85, 1, u !== 0);
      expect(up.size).toBe(plan.count);
      expect(game.footSupport?.deck.count).toBe(0);
      expect(game.height).toBeCloseTo(plan.top, 6);
      expect(game.walkingOnGround).toBe(true);

      const saved = game.snapshot();
      const restored = new Game();
      restored.walks = game.walks;
      restored.restore(saved);
      expect(restored.height).toBeCloseTo(plan.top, 6);

      const down = walk(game, u, plan.foot + 1.45, -1);
      expect(down.size).toBe(plan.count);
      expect(game.footSupport).toBeUndefined();
      expect(game.relocations).toBe(relocations);
    }
  });
}

test("the gray treads coincide with support and guards protect edges around an open connector", () => {
  const { game, campus } = district(true);
  const deck = game.walks!;
  const run = (plan.foot - plan.landingFront) / plan.count;
  const stone = [...campus.bins.values()]
    .flat()
    .filter(({ color }) => color.getHexString() === "a49f94");
  for (let i = 0; i < plan.count; i++) {
    const v = plan.landingFront + (i + 0.5) * run;
    const centre = campus.project(0, v);
    const h = deck.sample(centre.x, centre.z)!.y;
    const matching = stone.filter(({ matrix }) => {
      const [, , , , , scaleY, , , , , , , x, y, z] = matrix.elements;
      return (
        Math.hypot(x! - centre.x, z! - centre.z) < 0.001 && Math.abs(y! + scaleY! / 2 - h) < 0.001
      );
    });
    expect(matching).toHaveLength(1);
    for (const side of [-1, 1]) {
      const edge = campus.project(side * (plan.width / 2 + 0.13), v);
      expect(deck.blocked(edge.x, edge.z, h + 0.05, h + 1.7, 0.34)).toBe(true);
    }
  }
  const guard = (u: number, v: number) => {
    const { x, z } = campus.project(u, v);
    return deck.blocked(x, z, plan.top + 0.04, plan.top + 1.7, 0.22);
  };
  expect(guard(3.5, plan.landingFront - 0.13)).toBe(true);
  expect(guard(0, plan.landingFront - 0.13)).toBe(false);
  expect(guard(-11.87, 1.4)).toBe(true);
  expect(guard(11.87, -0.5)).toBe(true);
  expect(guard(11.87, 1.4)).toBe(false);

  campus.flush();
  campus.scene.updateMatrixWorld(true);
  const meshAhead = (u: number, v: number, y: number, across: boolean) => {
    const { x, z } = campus.project(u, v);
    const direction = across
      ? new Vector3(-Math.cos(yaw), 0, Math.sin(yaw))
      : new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    return new Raycaster(new Vector3(x, y, z), direction, 0, 0.82).intersectObjects(
      campus.scene.children,
      false,
    ).length;
  };
  expect(meshAhead(3.65, plan.landingFront + 0.38, plan.top + 0.41, false)).toBe(0);
  expect(meshAhead(3.65, plan.landingFront + 0.38, plan.top + 0.74, false)).toBeGreaterThan(0);

  const slot = plan.landingFront + (plan.foot - plan.landingFront) / 8 - 0.2;
  const point = hallPoint(0, slot);
  const flight = deck.sample(point.x, point.z)!.deck;
  const line = plan.top - (flight.rise / flight.run) * (slot - plan.landingFront);
  expect(meshAhead(plan.width / 2 + 0.48, slot, line + 0.41, true)).toBe(0);
  expect(meshAhead(plan.width / 2 + 0.48, slot, line + 0.74, true)).toBeGreaterThan(0);
});
