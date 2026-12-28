import { expect, test } from "bun:test";
import { Raycaster, Scene, Vector3 } from "three";
import { buildings } from "../src/pages/home/architecture";
import { Campus } from "../src/pages/home/campus";
import { linkEntranceU, linkGuardU, linkTurnU } from "../src/pages/home/chemistry-link-plan";
import {
  chemistryLinkSigns,
  linkEntrySign,
  linkReturnSign,
} from "../src/pages/home/chemistry-link-signs";
import {
  hallFrame,
  hallFront,
  hallLocal,
  hallPoint,
  hallStairs,
} from "../src/pages/home/chemistry-plan";
import { distance, Game, type Point } from "../src/pages/home/game";
import { grid, gridHeights } from "../src/pages/home/heightmap";
import { WalkSurfaces } from "../src/pages/home/walk-surfaces";

const center = hallStairs.landingFront / 2;
const towardEnd = Math.PI / 2 - hallFrame.yaw;
const step = 1 / 60;
const formerStop = { x: -1041.75, z: -435.82, yaw: -6.1 };

function district(high: boolean) {
  const game = new Game();
  const scene = new Scene();
  buildings(new Campus(scene, game, high));
  scene.updateMatrixWorld(true);
  return { game, scene };
}

function walk(game: Game, to: Point, onGround = false) {
  for (let i = 0; i < 1000 && distance(game.player, to) > 0.088; i++) {
    const before = game.height;
    game.view = Math.atan2(to.x - game.player.x, game.player.z - to.z);
    game.tick(step, 0, Math.min(1, distance(game.player, to) * 2.4), false, false);
    expect(Math.abs(game.height - before)).toBeLessThan(0.245);
    if (onGround) expect(game.footSupport).toBeUndefined();
  }
  expect(distance(game.player, to)).toBeLessThan(0.09);
}

for (const high of [false, true]) {
  test(`the signed chemistry link ends safely and its old upstairs save can walk back · high=${high}`, () => {
    const { game, scene } = district(high);
    for (const [name, from] of [
      [linkEntrySign.lines[0]!.name, linkEntranceU - 3],
      [linkReturnSign.lines[0]!.name, linkTurnU - 1],
    ] as const) {
      const sign = scene.getObjectByName(name)!;
      expect(sign).toBeDefined();
      const position = hallPoint(from, center);
      const origin = new Vector3(position.x, sign.position.y, position.z);
      const direction = new Vector3(Math.sin(towardEnd), 0, -Math.cos(towardEnd));
      expect(new Raycaster(origin, direction, 0, 5).intersectObject(sign)).not.toHaveLength(0);
    }

    const [x, z] = hallFront.walk;
    const start = { x: x!, z: z! };
    expect(game.walkTo(start, -hallFrame.yaw, hallFront.pitch)).toBe(true);
    walk(game, hallPoint(0, center));
    expect(game.height).toBeCloseTo(hallFrame.top, 7);
    walk(game, hallPoint(linkTurnU + 0.25, center));
    expect(game.snapshot().walkLevel).toBe(2);
    expect(game.height).toBeCloseTo(hallFrame.top, 7);
    game.view = towardEnd;
    for (let i = 0; i < 112; i++) game.tick(step, 0, 1, high, false);
    const terminal = hallLocal(game.player.x, game.player.z);
    expect(terminal.u).toBeGreaterThan(linkGuardU - 0.57);
    expect(terminal.u).toBeLessThan(linkGuardU - 0.37);

    const current = game.snapshot();
    game.restore(current);
    expect(game.player).toEqual(current.player);
    game.restore({
      ...current,
      player: formerStop,
      firstPerson: true,
      view: formerStop.yaw,
      pitch: 0.02,
    });
    expect(game.player).toEqual(formerStop);
    expect(game.height).toBeCloseTo(hallFrame.top, 7);
    expect(game.footSupport?.floor).toBe(2);
    walk(game, hallPoint(linkTurnU - 1, center));
    walk(game, hallPoint(0, center));
    walk(game, start);
    expect(game.footSupport).toBeUndefined();
    expect(game.snapshot().walkLevel).toBeUndefined();
  });
}

test("the original diagonal court crossing stays on the ground under the link", () => {
  const { game } = district(true);
  const from = { x: -1032.47, z: -407.37 };
  const to = { x: -1057.91, z: -414.2 };
  expect(game.walkTo(from, -1.30848)).toBe(true);
  walk(game, to, true);
  const saved = game.snapshot();
  expect(saved.walkLevel).toBeUndefined();
  game.restore(saved);
  expect(game.player).toEqual(saved.player);
  expect(game.footSupport).toBeUndefined();
});

test("saved-position walk geometry can restore the signs before the complete district", () => {
  const { game } = district(false);
  const local = new Game();
  const scene = new Scene();
  const campus = new Campus(scene, local, false);
  campus.place(10, 20, 0.7);
  campus.base = 2;
  chemistryLinkSigns(campus);
  expect(scene.children).toHaveLength(0);

  local.walks = WalkSurfaces.restore(game.walks!.region(-1168, -496, 320));
  const deckHeight = hallFrame.top;
  const toe = hallPoint(0, hallStairs.foot);
  const i = Math.floor((toe.x - grid.x) / grid.step);
  const j = Math.floor((toe.z - grid.z) / grid.step);
  const width = grid.cols + 1;
  const k = j * width + i;
  const indices = [k, k + 1, k + width, k + width + 1];
  const values = indices.map((index) => gridHeights[index]!);
  try {
    // Emulate the release gate grid before the hall patch is installed.
    for (const index of indices) gridHeights[index] = 0;
    expect(hallFrame.top).toBe(4.08);
    expect(hallStairs.top).toBe(4.08);
    expect(hallFront.base).toBe(4.08);
    chemistryLinkSigns(campus);
    const lines = [linkEntrySign, linkReturnSign].flatMap((sign) =>
      sign.lines.map((line) => ({ name: line.name, y: deckHeight + sign.y + line.y })),
    );
    expect(scene.children.map(({ name, position }) => ({ name, y: position.y }))).toEqual(lines);
  } finally {
    for (const [i, index] of indices.entries()) gridHeights[index] = values[i]!;
  }
  expect(hallFrame.top).toBe(deckHeight);
  expect([campus.ox, campus.oz, campus.axis, campus.base]).toEqual([10, 20, 0.7, 2]);
});
