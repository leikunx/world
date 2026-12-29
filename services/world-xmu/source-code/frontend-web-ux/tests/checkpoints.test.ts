import { expect, test } from "bun:test";
import { Game } from "../src/pages/home/game";
import { checkpoints } from "../src/pages/home/checkpoints";

test("只在实际关键进度变化时触发账号存档，行走、连续驾驶和停留均无时钟触发", () => {
  const g = new Game();
  const saves: boolean[] = [];
  const { tick, reset } = checkpoints(g, (force) => {
    saves.push(force);
    return true;
  });
  const minute = (start: number, walk: boolean) => {
    for (let frame = 0; frame < 60 * 60; frame++) {
      if (walk) {
        g.view += 0.0001;
        (g.driving ? g.car : g.player).x += 0.001;
      }
      tick(start + frame / 60, frame % 700 === 0);
    }
  };
  minute(0, false);
  minute(60, true);
  tick(3600);
  expect(saves).toEqual([]);
  g.visited.add(2);
  tick(3600.1);
  g.visited.add(2);
  tick(3600.2);
  expect(saves).toEqual([false]);
  g.driving = true;
  tick(3601);
  minute(3602, true);
  expect(saves).toEqual([false, false]);
  g.driving = false;
  g.relocations++;
  tick(3663);
  expect(saves).toEqual([false, false, false]);
  g.visited.add(4);
  g.carModel = "electric";
  reset(); // restoring a server checkpoint is never a new achievement
  tick(8999);
  expect(saves).toHaveLength(3);
  tick(9000, true, true);
  expect(saves).toEqual([false, false, false, true]);
});
test("百人持续移动时无位置存档，独立地标只触发一次", () => {
  let count = 0;
  for (let i = 0; i < 100; i++) {
    const game = new Game();
    const { tick } = checkpoints(game, () => {
      count++;
      return true;
    });
    for (let frame = 0; frame < 3600; frame++) {
      game.player.z += 0.003;
      game.view += 0.0001;
      tick(frame / 60);
    }
    expect(count).toBe(i);
    game.visited.add(0);
    tick(60);
    tick(3600);
  }
  expect(count).toBe(100);
});

test("入座保留过道落点，换座和停留不会重复触发保存", () => {
  const game = new Game();
  const aisle = { ...game.player };
  const saved: (typeof aisle)[] = [];
  const { tick } = checkpoints(game, () => {
    saved.push(game.snapshot().player);
    return true;
  });
  game.occupy({ x: 1, y: 4, z: 1, yaw: 0 }, 0, 0);
  expect(game.seated).toBe(true);
  tick(10);
  game.occupy({ x: 5, y: 4, z: 1, yaw: 0 }, 0, 0);
  tick(11);
  tick(3600);
  expect(saved).toEqual([aisle]);
});
