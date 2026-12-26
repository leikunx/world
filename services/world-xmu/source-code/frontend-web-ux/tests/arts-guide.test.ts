import { expect, test } from "bun:test";
import { Scene } from "three";
import { artsBuildings } from "../src/pages/home/arts";
import { artTour } from "../src/pages/home/arts/tour";
import { walkFromScene } from "../src/pages/home/scene-guide";
import { Campus } from "../src/pages/home/campus";
import { Game, distance } from "../src/pages/home/game";

const g = new Game();
const c = new Campus(new Scene(), g, true);
c.sign = () => {};
artsBuildings(c);

test("俯视和回望分别从大阶、门后、内院短梯和桥侧石台步行出发", () => {
  for (const [overview, walk, y] of [
    [45, 2, 17],
    [46, 40, 22.28],
    [47, 42, 26.12],
    [50, 48, 28.04],
  ] as const) {
    const from = walkFromScene(artTour, overview - 1);
    const height = artTour.views[overview - 1]![1];
    if (overview === 50) expect(height).toBeCloseTo(35.46, 2);
    else expect(height).toBeGreaterThan(y + 20);
    expect(from).toEqual(walkFromScene(artTour, walk - 1));
    g.reset();
    expect(g.teleport(...from, artTour.chapters[overview - 1]!.level)).toBe(true);
    expect(g.height).toBeCloseTo(y, 1);
  }
});
for (const [i, chapter] of artTour.chapters.entries()) {
  test("导览 " + (i + 1) + " · " + chapter.name + "，在此步行及读档", () => {
    const [at, yaw, pitch] = walkFromScene(artTour, i);
    g.reset();
    expect(g.teleport(at, yaw, pitch, chapter.level)).toBe(true);
    expect(distance(at, g.player)).toBeLessThan(0.02);
    const saved = g.snapshot(),
      y = g.height;
    if (chapter.level !== undefined) expect(g.footSupport?.floor).toEqual(chapter.level);
    g.restore(saved);
    expect(distance(at, g.player)).toBeLessThan(0.02);
    expect(g.height).toBeCloseTo(y, 2);
    const start = { ...g.player };
    let best = 0;
    for (const [side, forward] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ] as const) {
      g.restore(saved);
      for (let k = 0; k < 18; k++) g.tick(1 / 60, side, forward, false, false);
      best = Math.max(best, distance(start, g.player));
    }
    expect(best).toBeGreaterThan(0.38);
  });
}
