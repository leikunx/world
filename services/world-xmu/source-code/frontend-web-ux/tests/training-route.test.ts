import { expect, test } from "bun:test";
import { distance, Game } from "../src/pages/home/game";
import { map, span } from "../src/pages/home/geography";
import { damWalk, raised, reservoirGuide } from "../src/pages/home/reservoir-loop";
import { dockHeight, dockOrigin } from "../src/pages/home/training-dock";
import { WalkingGuide, walkClear } from "../src/pages/home/walking-route";

function lake() {
  const game = new Game();
  for (const [, outline] of map.water)
    game.obstacles.push({ ...span(outline), height: 0.01, outline });
  return game;
}

test("R07 · the guide fits between the boathouse garden and both railings", () => {
  const game = lake();
  const bend = reservoirGuide.slice(damWalk.length - 1, damWalk.length - 1 + raised.length);
  for (let i = 1; i < bend.length; i++) {
    const [a, b] = bend[i - 1]!;
    const [c, d] = bend[i]!;
    const from = { x: a, z: b },
      to = { x: c, z: d };
    expect(walkClear(game, from, to)).toBe(true);
    expect(walkClear(game, to, from)).toBe(true);
    // Validate between the planner samples as well. A five-centimetre sweep
    // catches the corner of the wall that used to cut the route in two.
    const n = Math.ceil(distance(from, to) / 0.05);
    for (let j = 0; j <= n; j++) {
      const x = a + ((c - a) * j) / n,
        z = b + ((d - b) * j) / n;
      if (game.solid(x, z, 0.72) || dockHeight(x, z) === undefined)
        throw new Error("R07 clearance lost at " + JSON.stringify([i, x, z]));
    }
  }
});

test("R07 · the north bank path connects Siyuan Valley and the training pontoon on foot", () => {
  const game = lake();
  const valley = { x: -10.3, z: -379.5 };
  expect(game.teleport(valley)).toBe(true);
  for (const dest of [dockOrigin, valley]) {
    const guide = new WalkingGuide(game, dest);
    for (let i = 0; i < 3000 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    expect(guide.remaining!).toBeLessThan(210);
    guide.toggleFollow();
    let high = 0;
    for (let tick = 0; tick < 60 * 35 && distance(game.player, dest) > 1.3; tick++) {
      if (tick % 5 === 0) guide.update();
      const dir = guide.steer(0, 1, 1 / 60, false) ?? { x: 0, y: 1 };
      const before = game.height;
      game.tick(1 / 60, dir.x, dir.y, true, false);
      high = Math.max(high, Math.abs(game.height - before));
      if (game.flying || game.boating || !guide.following) throw Error("left the path");
    }
    expect(distance(game.player, dest)).toBeLessThan(1.31);
    expect(high).toBeLessThan(0.25);
  }
});

test("R07 · both directions reject a wet shortcut through the edge of the gangway", () => {
  const game = lake();
  const corner = { x: 82.382, z: -340.542 },
    apron = { x: 84.751, z: -345.281 };
  expect(walkClear(game, corner, apron, true)).toBe(false);
  expect(walkClear(game, apron, corner, true)).toBe(false);
});
