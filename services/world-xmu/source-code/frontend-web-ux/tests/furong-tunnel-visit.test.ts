import { expect, test } from "bun:test";
import { PerspectiveCamera, Vector3 } from "three";
import { isSaveData } from "../../backend-service/save";
import { Game, distance } from "../src/pages/home/game";
import { boreLength, borePoint, boreRadius } from "../src/pages/home/mural-space";
import { tunnelFloor, tunnelYaw, tunnelZ } from "../src/pages/home/relief";
import {
  furongWaterRestSeat as bench,
  furongWaterRestBlocked,
} from "../src/pages/home/tunnel-bench-plan";
import { qinyeCamera } from "../src/pages/home/qinye-camera";

function walkAt(station: number, direction = 1, right = 0) {
  const game = new Game();
  const [x, , z] = borePoint(station, right, 0);
  const yaw = (direction * Math.PI) / 2 - tunnelYaw;
  game.restore({ ...game.snapshot(), player: { x, z, yaw }, view: yaw });
  expect(distance(game.player, { x, z })).toBeLessThan(0.01);
  return game;
}
for (const direction of [-1, 1]) {
  test(
    "Walking across the bore awards discovery and a distinct saved crossing once · " + direction,
    () => {
      const game = walkAt(direction === 1 ? -4 : boreLength + 4, direction);
      const found: number[] = [];
      for (let step = 0; step < 9000; step++) {
        const id = game.tick(1 / 60, 0, 1, true, false);
        if (id !== -1) found.push(id);
        if (game.furongTunnelCrossed) break;
      }
      expect(found.filter((i) => i === 16)).toEqual([16]);
      expect(game.furongTunnelCrossed).toBe(true);
      expect(game.underground).toBeFalse();
      expect(direction === 1 ? game.player.x > 805 : game.player.x < -198).toBeTrue();
      const save = game.snapshot();
      expect(save.furongTunnelCrossed).toBeTrue();
      expect(isSaveData(save)).toBeTrue();
      expect(isSaveData({ ...save, furongTunnelCrossed: "true" })).toBeFalse();
      const other = new Game();
      other.restore(JSON.parse(JSON.stringify(save)));
      expect(other.furongTunnelCrossed).toBeTrue();
      expect(other.visited.has(16)).toBeTrue();
    },
  );
}
test("A pre-bench save remains underground with progress intact, and forward input cannot cross the bench", () => {
  const game = walkAt(16);
  const player = { x: bench.x, z: bench.z, yaw: bench.yaw + Math.PI };
  game.restore({ ...game.snapshot(), player, view: player.yaw, visited: [16, 2] });
  expect(game.underground).toBeTrue();
  expect(game.furongTunnelCrossed).toBeFalse();
  expect(distance(game.player, bench.approach)).toBeLessThan(0.01);
  for (let i = 0; i < 80; i++) {
    game.tick(1 / 60, 0, 1, false, false);
    expect(furongWaterRestBlocked(game.player.x, game.player.z)).toBeFalse();
  }
  expect(distance(game.player, bench.approach)).toBeLessThan(0.32);
  expect(game.snapshot().visited).toEqual([16, 2]);
});
for (const aspect of [390 / 844, 1124 / 662]) {
  test("The seat camera sees the drinker, inside the bore · " + aspect, () => {
    const game = walkAt(16);
    game.occupy({ ...bench, yaw: -bench.yaw }, bench.yaw, 0.06);
    const camera = new PerspectiveCamera(60, aspect, 0.04, 3200);
    const boom = qinyeCamera(game, camera, bench, undefined, 1 / 60);
    expect(boom?.reach).toBeGreaterThan(1.4);
    const eye = camera.position;
    expect(Math.abs(eye.z - tunnelZ(eye.x)) * Math.cos(tunnelYaw)).toBeLessThan(
      boreRadius(eye.y - tunnelFloor) - 0.15,
    );
    camera.updateMatrixWorld();
    for (const y of [0.46, 1.32]) {
      const pixel = new Vector3(bench.x, bench.y + y, bench.z).project(camera);
      expect(Math.abs(pixel.x)).toBeLessThan(0.9);
      expect(Math.abs(pixel.y)).toBeLessThan(0.94);
    }
  });
}
