import { expect, test } from "bun:test";
import { Scene, Vector3 } from "three";
import { Campus, cube } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { aboveWulaoPath, wulaoPath } from "../src/pages/home/wulao-path";

function trail() {
  const c = new Campus(new Scene(), new Game());
  c.base = 0;
  wulaoPath(c);
  return c;
}

test("五老峰 · the granite treads support a continuous climb and descent across the crossfall", () => {
  const c = trail();
  const game = c.game;
  for (const x of [-850, -849, -848]) {
    for (const fps of [30, 60]) {
      game.reset();
      expect(game.walkTo({ x, z: -926 }, 0)).toBe(true);
      const base = game.height;
      for (const direction of [-1, 1]) {
        game.view = direction < 0 ? 0 : Math.PI;
        const finish = direction < 0 ? -992 : -926;
        let maxRise = 0;
        for (let i = 0; i < fps * 35 && direction * (finish - game.player.z) > 0; i++) {
          const y = game.height;
          game.tick(1 / fps, 0, 1, false, false);
          maxRise = Math.max(maxRise, Math.abs(game.height - y));
        }
        expect(maxRise).toBeLessThanOrEqual(0.245);
        expect(Math.abs(game.player.z - finish)).toBeLessThan(0.14);
        if (direction < 0) expect(game.height - base).toBeGreaterThan(19);
        else expect(Math.abs(game.height - base)).toBeLessThan(0.05);
      }
    }
  }
});

test("五老峰 · each visible tread agrees with foot support, with the rail on the right going down", () => {
  const c = trail();
  const stones = c.bins
    .get(cube)!
    .filter(({ matrix }) => matrix.elements[0] > 3.3 && matrix.elements[5] > 0.2);
  expect(stones.length).toBeGreaterThan(140);
  for (const { matrix } of stones) {
    const top = new Vector3(0, 0.5, 0).applyMatrix4(matrix);
    expect(c.game.walks!.sample(top.x, top.z)?.y).toBeCloseTo(top.y, 4);
  }
  for (let z = -990; z < -929; z += 0.5) {
    expect(c.game.solid(-850.58, z, 0.2)).toBe(true);
    expect(c.game.solid(-849, z, 0.34)).toBe(false);
    expect(aboveWulaoPath(-854, z, 5)).toBe(true);
    expect(aboveWulaoPath(-870, z, 5)).toBe(false);
  }
});
