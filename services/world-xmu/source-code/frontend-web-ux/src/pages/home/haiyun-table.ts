import { diningCourts } from "./east-plan";
import type { Game, Point } from "./game";
import { seatedEye } from "./qinye-camera";
import type { QinyeChair } from "./qinye-seat";
import { terrainHeight } from "./relief";
import { traceSteps } from "./walking-exit";

const hall = diningCourts[0]!;
const floorY = terrainHeight(hall.x, hall.z);

function point(u: number, v: number): Point {
  return { x: hall.x + u, z: hall.z + v };
}

export const haiyunCounter = {
  ...point(-16.45, -3.64),
  yaw: 0,
  surface: { ...point(-16.45, -4.8), y: floorY + 1.127 },
};

// Match table(r, -4 * 3.96, 1.69 + 2 * 2.53) and its near window chair.
const tableU = -4 * 3.96;
const tableV = 1.69 + 2 * 2.53;
const chairU = tableU - 2.5 * 0.243;
export const haiyunChair = {
  ...point(chairU, tableV + 0.65),
  y: floorY,
  seatY: floorY + 0.52 + 0.065 / 2,
  yaw: 0,
  approach: point(chairU, 8.2),
  // The tray is 0.32 m deep. Set it back on the table so its near edge
  // and both sides fit the seated camera on narrow portrait screens.
  table: { ...point(-16.45, tableV - 0.2), y: floorY + 0.848 + 0.048 / 2 },
} satisfies QinyeChair & { table: Point & { y: number } };

// The continuous table colliders leave this aisle open along the windows.
export const haiyunTrayPath: readonly Point[] = [
  haiyunCounter,
  point(-18.5, -1.75),
  point(-18.5, 8.2),
  haiyunChair.approach,
];

function onFirstHallFloor(game: Game) {
  const support = game.footSupport;
  return (
    game.walkingOnGround &&
    !game.falling &&
    !game.underground &&
    !support?.floor &&
    !support?.deck.count &&
    Math.abs(game.height - floorY) <= 0.09
  );
}

export function atHaiyunCounter(game: Game) {
  if (!game.walks || !onFirstHallFloor(game)) return false;
  const { x, z } = game.player;
  const { surface } = haiyunCounter;
  if (Math.hypot(x - haiyunCounter.x, z - haiyunCounter.z) > 1.25) return false;
  const dx = surface.x - x;
  const dz = surface.z - z;
  if (Math.sin(game.view) * dx - Math.cos(game.view) * dz < Math.hypot(dx, dz) * 0.45) return false;
  return (
    game.solid(surface.x, surface.z, 0.05) &&
    traceSteps(game, game.player, haiyunCounter, true) !== null
  );
}

export function createHaiyunTable(game: Game) {
  const seat = haiyunChair;
  let occupied = false;

  function chair() {
    occupied &&= game.seated && game.player.x === seat.x && game.player.z === seat.z;
    return occupied ? seat : undefined;
  }

  function available() {
    const { walks, player } = game;
    if (
      !walks ||
      !onFirstHallFloor(game) ||
      Math.hypot(player.x - seat.approach.x, player.z - seat.approach.z) > 0.42 ||
      traceSteps(game, player, seat.approach, true) === null ||
      !game.solid(seat.x, seat.z, 0.05)
    )
      return;

    // The modeled chair sits within its table's 0.94 m collision envelope.
    // Keep that envelope for walking and check the upper body during seating.
    const steps = Math.ceil(Math.hypot(seat.x - seat.approach.x, seat.z - seat.approach.z) / 0.1);
    const torso = seat.y + 0.95;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = seat.approach.x + t * (seat.x - seat.approach.x);
      const z = seat.approach.z + t * (seat.z - seat.approach.z);
      const grade = terrainHeight(x, z);
      if (
        Math.abs(grade - seat.y) > 0.09 ||
        game.solid(x, z, 0.19, torso - grade) ||
        game.touchesCar(x, z, 0.19) ||
        walks.blocked(x, z, torso, seat.seatY + 1.05, 0.19)
      )
        return;
    }
    return seat;
  }

  function enter() {
    if (!available()) return false;
    const dx = seat.table.x - seat.x;
    const dz = seat.z - seat.table.z;
    const facing = Math.atan2(dx, dz);
    const pitch = Math.atan2(seat.y + seatedEye - seat.table.y, Math.hypot(dx, dz));
    game.occupy({ ...seat, yaw: -seat.yaw }, facing, pitch);
    occupied = game.seated;
    if (!chair()) return false;
    game.roomView = true;
    return true;
  }

  function leave() {
    if (!chair()) return false;
    game.standUp();
    occupied = false;
    return true;
  }

  return { chair, available, enter, leave };
}
