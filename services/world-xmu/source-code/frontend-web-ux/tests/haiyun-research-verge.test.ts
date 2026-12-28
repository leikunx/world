import { expect, test } from "bun:test";
import { Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { eastGardens } from "../src/pages/home/east-gardens";
import { Game } from "../src/pages/home/game";

for (const high of [false, true]) {
  test(
    "the Haiyun research verge clears the retired cars and their collision, high=" + high,
    () => {
      const game = new Game();
      const campus = new Campus(new Scene(), game, high);
      campus.sign = () => {};
      eastGardens(campus);

      const formerCenters = [741, 747, 753];
      const onVerge = (x: number, z: number) =>
        Math.abs(z - 442) < 1.1 && formerCenters.some((center) => Math.abs(x - center) < 2.3);
      const pieces = Array.from(campus.bins.values())
        .flat()
        .filter(({ matrix }) => onVerge(matrix.elements[12]!, matrix.elements[14]!));
      expect(pieces).toHaveLength(0);
      expect(game.obstacles.filter(({ x, z }) => onVerge(x, z))).toHaveLength(0);

      for (const x of [739.85, 747, 753]) {
        for (let z = 437; z <= 443.5; z += 0.25) expect(game.solid(x, z, 0.34)).toBe(false);
        for (const [from, to, yaw] of [
          [436.85, 444, Math.PI],
          [444, 436.85, 0],
        ] as const) {
          expect(game.walkTo({ x, z: from }, yaw)).toBe(true);
          const relocations = game.relocations;
          game.view = yaw;
          for (let i = 0; i < 360 && Math.abs(game.player.z - to) > 0.08; i++)
            game.tick(1 / 60, 0, 1, false, false);
          expect(Math.abs(game.player.z - to)).toBeLessThan(0.08);
          expect(game.walkingOnGround).toBe(true);
          expect(game.relocations).toBe(relocations);
        }
      }
    },
  );
}
