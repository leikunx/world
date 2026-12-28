import { expect, test } from "bun:test";
import { Color, InstancedMesh, Matrix4, Scene, Vector3 } from "three";
import { Campus, cube } from "../src/pages/home/campus";
import { canopyStation, haiyunPortal } from "../src/pages/home/furong-portal";
import { furongTunnelGateCues, furongTunnelGateHint } from "../src/pages/home/furong-tunnel-gate";
import { distance, Game } from "../src/pages/home/game";
import { tunnelFloor, tunnelYaw, tunnelZ } from "../src/pages/home/relief";

function eastApproach() {
  const game = new Game();
  const campus = new Campus(new Scene(), game);
  campus.place(805.4, tunnelZ(805.4), tunnelYaw + Math.PI / 2);
  campus.base = tunnelFloor;
  haiyunPortal(campus);
  return { game, campus };
}

test("the east gate paint and lamps identify the wide opening clear of the real cabinet collisions", () => {
  const { game, campus } = eastApproach();
  const colliders = game.obstacles.length;
  furongTunnelGateCues(campus);
  expect(game.obstacles).toHaveLength(colliders);
  const paintColor = new Color("#e7e2d1");
  const marks = campus.bins.get(cube)!.filter(({ color }) => color.equals(paintColor));
  expect(marks).toHaveLength(14);
  for (const { matrix } of marks) {
    // The entire paint box is inside the lane, including its ends.
    for (const u of [-0.5, 0.5]) {
      for (const v of [-0.5, 0, 0.5]) {
        const p = new Vector3(u, 0, v).applyMatrix4(matrix);
        expect(game.solid(p.x, p.z, 0.64)).toBeFalse();
      }
    }
  }
  const lamps = campus.scene.getObjectByName("芙蓉隧道东口通道灯") as InstancedMesh;
  expect(lamps.count).toBe(2);
  for (const [i, side] of [-1, 1].entries()) {
    const matrix = new Matrix4();
    lamps.getMatrixAt(i, matrix);
    const light = new Vector3().setFromMatrixPosition(matrix);
    const point = campus.project(0.59, canopyStation + side * 1.139);
    expect(distance(light, point)).toBeLessThan(0.001);
    expect(light.y - tunnelFloor).toBeGreaterThan(2);
  }
});

for (const outward of [true, false]) {
  test(
    outward
      ? "the recorded eastbound stop is recoverable"
      : "the reverse approach offers the same recovery",
    () => {
      const { game, campus } = eastApproach();
      furongTunnelGateCues(campus);
      const straight = (outward ? Math.PI / 2 : -Math.PI / 2) - tunnelYaw;
      const start = outward ? { x: 804.59, z: -186.25 } : campus.project(-0.7, 14);
      const heading = outward ? 1.5837234562969897 : straight;
      expect(game.teleport(start, heading)).toBeTrue();
      const relocations = game.relocations;
      for (let i = 0; i < 250; i++) game.tick(1 / 60, 0, 1, false, false);
      const stop = { ...game.player };
      for (let i = 0; i < 90; i++) game.tick(1 / 60, 0, 1, false, false);
      expect(distance(game.player, stop)).toBeLessThan(0.015);
      if (outward) expect(distance(stop, { x: 811.7, z: -186.15 })).toBeLessThan(0.025);
      expect(furongTunnelGateHint(stop.x, stop.z, heading)).toBe(
        (outward ? "左侧" : "右侧") + "两条白线之间是步行通道",
      );
      expect(furongTunnelGateHint(stop.x, stop.z, heading + Math.PI)).toBeUndefined();

      game.view = straight;
      for (let i = 0; i < 19; i++) game.tick(1 / 60, outward ? -1 : 1, 0, false, false);
      expect(furongTunnelGateHint(game.player.x, game.player.z, straight)).toBeUndefined();
      for (let i = 0; i < 165; i++) game.tick(1 / 60, 0, 1, false, false);
      expect((game.player.x - stop.x) * (outward ? 1 : -1)).toBeGreaterThan(7);
      expect(game.underground).toBe(!outward);
      expect(game.relocations).toBe(relocations);
    },
  );
}
