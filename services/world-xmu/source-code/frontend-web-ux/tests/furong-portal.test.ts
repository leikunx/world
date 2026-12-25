import { expect, test } from "bun:test";
import { Scene } from "three";
import { Game } from "../src/pages/home/game";
import { Campus, cube } from "../src/pages/home/campus";
import {
  diningPortal,
  gateCabinets,
  haiyunPortal,
  canopyStation,
} from "../src/pages/home/furong-portal";
import { tunnelFloor, tunnelYaw, tunnelZ } from "../src/pages/home/relief";

function approach(east: boolean) {
  const game = new Game();
  const c = new Campus(new Scene(), game);
  const x = east ? 805.4 : -198.4;
  c.base = tunnelFloor;
  c.place(x, tunnelZ(x), tunnelYaw + ((east ? 1 : -1) * Math.PI) / 2);
  (east ? haiyunPortal : diningPortal)(c);
  return { c, game };
}

test("each west rumble strip has alternate dark and amber pads", () => {
  const { c } = approach(false);
  const list = c.bins.get(cube)!;
  const pads = list.filter((p) => Math.abs(p.matrix.elements[13] - tunnelFloor - 0.039) < 0.001);
  expect(pads.length).toBe(180);
  for (let i = 0; i < pads.length; i += 30) {
    const row = pads.slice(i, i + 30);
    expect(new Set(row.map((p) => p.color.getHex())).size).toBe(2);
    for (let j = 1; j < 30; j++) expect(row[j]!.color.equals(row[j - 1]!.color)).toBeFalse();
  }
});

test("cabinets, awning and folding frame are solid, leaving a continuous lane", () => {
  const { c, game } = approach(true);
  const shifts = game.obstacles.filter((b) => b.newFootprint);
  expect(shifts.length).toBe(gateCabinets.length + 5);
  for (const x of gateCabinets) {
    const target = c.project(x, canopyStation);
    expect(shifts.some((b) => b.x === target.x && b.z === target.z)).toBeTrue();
  }
  // Teleport resolves an obstructed point by searching for nearby ground.
  // All cabinet centres, posts and the kiosk must reject an exact landing.
  for (const b of shifts) {
    expect(game.teleport({ x: b.x, z: b.z }, 0)).toBeTrue();
    expect(Math.hypot(game.player.x - b.x, game.player.z - b.z)).toBeGreaterThan(0.34);
  }
  for (const x of [-0.31, 0, 0.45, 1.12, 1.53]) {
    for (let i = 0; i < 105; i++) {
      const target = c.project(x, 1 + i * 0.1);
      expect(game.teleport(target, tunnelYaw - Math.PI / 2)).toBeTrue();
      expect(game.player.x).toBeCloseTo(target.x, 3);
      expect(game.player.z).toBeCloseTo(target.z, 3);
    }
  }
});
for (const way of [-1, 1])
  for (const bike of [true, false])
    test(
      "actual east gate crossing with solids " + way + " " + (bike ? "bike" : "pedestrian"),
      () => {
        const { c, game } = approach(true);
        const start = c.project(0, way > 0 ? -6 : 14);
        expect(game.teleport(start, (way * Math.PI) / 2 - tunnelYaw)).toBeTrue();
        if (bike) game.toggleBike();
        const before = game.relocations;
        for (let i = 0; i < 800 && (game.player.x - start.x) * way < 19; i++)
          game.tick(1 / 60, 0, 1, false, false);
        expect((game.player.x - start.x) * way).toBeGreaterThan(18.9);
        expect(game.relocations).toBe(before);
        expect(game.underground).toBe(way < 0);
      },
    );
