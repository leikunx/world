import { expect, test } from "bun:test";
import { Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { physicsRoom, physicsSeat } from "../src/pages/home/physics-seat-plan";
import { along, apartments } from "../src/pages/home/public-places";
import { openWing } from "../src/pages/home/teaching-halls";

for (const high of [false, true]) {
  test("203 keeps its open books on the existing desk and clears the aisle " + high, () => {
    const game = new Game();
    const campus = new Campus(new Scene(), game, high);
    campus.sign = () => {};
    openWing(campus, apartments);
    const surfaces = game.walks!;
    const { floorY, player, pupil } = physicsSeat;
    const { stand } = player;

    expect(game.teleport(stand, stand.yaw, 0, physicsRoom.floor)).toBe(true);
    expect(game.footSupport?.floor).toBe(physicsRoom.floor);
    expect(game.height).toBeCloseTo(floorY, 5);
    expect(surfaces.roomAt(stand.x, stand.z, floorY)?.code).toBe(physicsRoom.code);

    const usedTables = [...campus.bins.values()].flat();
    for (const { seat, book } of [player, pupil]) {
      expect(surfaces.roomAt(seat.x, seat.z, floorY)?.code).toBe(physicsRoom.code);
      // Sitting stays on the existing furniture. Walking must still stop here.
      expect(surfaces.blocked(seat.x, seat.z, floorY + 0.04, floorY + 1.78, 0.31)).toBe(true);
      expect(seat.y - floorY).toBeCloseTo(0.475, 6);
      expect(book.y - floorY).toBeCloseTo(0.829, 6);
      const parts = usedTables.filter(({ matrix }) => {
        const elements = matrix.elements;
        return (
          Math.hypot(elements[12]! - book.x, elements[14]! - book.z) < 0.15 &&
          elements[13]! >= floorY + 0.791 &&
          elements[13]! <= book.y
        );
      });
      expect(parts).toHaveLength(4);
    }

    // From the player side of the desk, the centre aisle reaches the front
    // row without cutting through a desk or the lectern.
    for (let v = -8.195; v >= -10.155; v -= 0.14) {
      const [x, z] = along(apartments, 6.12, v);
      expect(surfaces.blocked(x, z, floorY + 0.04, floorY + 1.78, 0.34)).toBe(false);
    }
  });
}
