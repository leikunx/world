import type { Game } from "./game";

type Point = { x: number; z: number };

export type QinyeChair = Point & {
  y: number;
  seatY: number;
  yaw: number;
  approach: Point;
};

const approachReach = 0.42;
const seatReach = 1.2;
const floorTolerance = 0.09;
const seatedRadius = 0.19;

function distance(from: Point, to: Point) {
  return Math.hypot(from.x - to.x, from.z - to.z);
}

function everyFootstep(from: Point, to: Point, clear: (x: number, z: number) => boolean) {
  const steps = Math.max(1, Math.ceil(distance(from, to) / 0.1));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (!clear(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t)) return false;
  }
  return true;
}

export function findQinyeChair(game: Game, chairs: readonly QinyeChair[]) {
  if (!game.walkingOnGround || game.underground) return;
  const from = game.player;
  let nearest: QinyeChair | undefined;
  let reach = approachReach;
  for (const chair of chairs) {
    const gap = distance(from, chair.approach);
    if (gap > reach || distance(from, chair) > seatReach) continue;
    const walks = game.walks;
    const floor = game.footSupport;
    if (!walks || !floor || floor.deck.count || Math.abs(floor.y - chair.y) > floorTolerance)
      continue;
    const supported = (x: number, z: number) => {
      const next = walks.sample(x, z, floor.floor, chair.y);
      return (
        next &&
        next.floor === floor.floor &&
        !next.deck.count &&
        Math.abs(next.y - chair.y) <= floorTolerance
      );
    };
    if (
      !everyFootstep(from, chair.approach, (x, z) => !!supported(x, z) && game.clearFootstep(x, z))
    )
      continue;
    // The bench is solid below its cushion. Check the seated body's space
    // along the lateral boarding path and all the ordinary world obstacles.
    if (
      !everyFootstep(
        chair.approach,
        chair,
        (x, z) =>
          !!supported(x, z) &&
          !game.solid(x, z, seatedRadius) &&
          !game.touchesCar(x, z, seatedRadius) &&
          !walks.blocked(x, z, chair.seatY + 0.01, chair.seatY + 1.05, seatedRadius),
      )
    )
      continue;
    nearest = chair;
    reach = gap;
  }
  return nearest;
}

export function createQinyeSeating(game: Game, chairs: readonly QinyeChair[]) {
  let occupied: QinyeChair | undefined;
  function chair() {
    if (!occupied || !game.seated || game.player.x !== occupied.x || game.player.z !== occupied.z)
      occupied = undefined;
    return occupied;
  }
  function available() {
    return findQinyeChair(game, chairs);
  }
  function canPhotograph() {
    return !!(chair() || available());
  }
  function enter() {
    const seat = available();
    if (!seat) return false;
    // Game.occupy uses Three.js layout yaw and records the original aisle
    // pose as the safe exit and save position.
    game.occupy({ ...seat, yaw: -seat.yaw }, seat.yaw, 0.06);
    occupied = seat;
    return !!chair();
  }
  function leave() {
    if (!chair()) return false;
    game.standUp();
    occupied = undefined;
    return true;
  }
  return { chair, available, canPhotograph, enter, leave };
}
