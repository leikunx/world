import { expect, test } from "bun:test";
import { carEditions, isSaveData } from "../../backend-service/save";
import { dananFrame } from "../src/pages/home/danan-planting";
import { distance } from "../src/pages/home/game";
import { campusGame } from "./campus-fixture";

const [x, z, axis] = dananFrame;
const models = ["gt3", "electric", ...carEditions] as const;

// These spaces could once be occupied. After recovering, a detail change
// must not push the car a second time or leave the player unable to exit.
for (const high of [false, true]) {
  for (const u of [-7.81, 7.81]) {
    test(`Danan saves across detail levels, high=${high}, bench row ${u}`, () => {
      const game = campusGame(high),
        other = campusGame(!high);
      const seed = { ...game.snapshot(), visited: [0, 2], driving: true };
      for (const v of [-35, -11, 14.8]) {
        const centre = {
          x: x + u * Math.cos(axis) + v * Math.sin(axis),
          z: z - u * Math.sin(axis) + v * Math.cos(axis),
        };
        expect(game.solid(centre.x, centre.z, 0.34)).toBe(true);
        expect(other.solid(centre.x, centre.z, 0.34)).toBe(true);
        for (const carModel of models)
          for (const turn of [0, 1, 2, 3]) {
            const yaw = Math.PI / 2 - axis + (turn * Math.PI) / 2;
            const old = { ...seed, carModel, car: { ...centre, yaw }, view: yaw };
            expect(isSaveData(old)).toBe(true);
            game.restore(old);
            expect(game.driving).toBe(true);
            expect(game.carModel).toBe(carModel);
            const moved = distance(game.car, centre);
            expect(moved).toBeGreaterThan(1);
            expect(moved).toBeLessThan(4);
            const saved = game.snapshot();
            expect(isSaveData(saved)).toBe(true);
            expect(saved.visited).toEqual(seed.visited);
            other.restore(structuredClone(saved));
            expect(other.car).toEqual(saved.car);
            expect(other.driving).toBe(true);
            expect(other.carModel).toBe(carModel);
            expect(other.snapshot().visited).toEqual(seed.visited);
            const before = other.relocations;
            other.interact();
            expect(other.driving).toBe(false);
            expect(other.walkingOnGround).toBe(true);
            expect(other.solid(other.player.x, other.player.z, 0.34)).toBe(false);
            expect(other.canEnter).toBe(true);
            other.interact();
            expect(other.driving).toBe(true);
            expect(other.carModel).toBe(carModel);
            expect(other.relocations).toBe(before);
          }
      }
    });
  }
}
