import type { Game, Point } from "./game";
import { physicsRoom, physicsSeat } from "./physics-seat-plan";
import { seatedEye } from "./qinye-camera";

const approachReach = 0.42;
const floorTolerance = 0.05;
const seatedRadius = 0.19;
const bookReach = 1.05;
const bookAim = Math.cos(0.24);

function walkSegment(from: Point, to: Point, clear: (x: number, z: number) => boolean) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.1));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (!clear(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t)) return false;
  }
  return true;
}

export function createPhysicsSeating(game: Game) {
  const {
    floorY,
    player: { seat, stand, book },
    board,
  } = physicsSeat;
  let occupied = false;

  function chair() {
    occupied &&= game.seated && game.player.x === seat.x && game.player.z === seat.z;
    return occupied ? seat : undefined;
  }

  function available() {
    if (!game.walkingOnGround || game.underground) return;
    const from = game.player;
    if (Math.hypot(from.x - stand.x, from.z - stand.z) > approachReach) return;
    const walks = game.walks;
    const floor = game.footSupport;
    if (!walks || !floor || floor.floor !== physicsRoom.floor || floor.deck.count) return;
    if (Math.abs(floor.y - floorY) > floorTolerance) return;

    const supported = (x: number, z: number) => {
      const next = walks.sample(x, z, physicsRoom.floor, floorY);
      return (
        next?.floor === physicsRoom.floor &&
        !next.deck.count &&
        Math.abs(next.y - floorY) <= floorTolerance &&
        walks.roomAt(x, z, next.y)?.code === physicsRoom.code
      );
    };
    if (!walkSegment(from, stand, (x, z) => supported(x, z) && game.clearFootstep(x, z))) return;
    if (
      !walkSegment(
        stand,
        seat,
        (x, z) =>
          supported(x, z) &&
          !game.solid(x, z, seatedRadius) &&
          !game.touchesCar(x, z, seatedRadius) &&
          // The original desk collision includes the cushion up to 0.94 m.
          !walks.blocked(x, z, floorY + 0.95, floorY + seatedEye + 0.16, seatedRadius),
      )
    )
      return;
    return seat;
  }

  function enter() {
    if (!available()) return false;
    const dx = board.x - seat.x;
    const dz = board.z - seat.z;
    const yaw = Math.atan2(dx, -dz);
    const pitch = Math.atan2(floorY + seatedEye - board.y, Math.hypot(dx, dz));
    game.occupy({ x: seat.x, z: seat.z, y: floorY, yaw: -seat.yaw }, yaw, pitch);
    occupied = game.seated;
    return !!chair();
  }

  function canRead() {
    if (!chair()) return false;
    const dx = book.x - seat.x;
    const dy = book.y - (floorY + seatedEye);
    const dz = book.z - seat.z;
    const reach = Math.hypot(dx, dy, dz);
    const forward = Math.cos(game.pitch);
    const aimed =
      forward * (Math.sin(game.view) * dx - Math.cos(game.view) * dz) - Math.sin(game.pitch) * dy;
    return reach > 0 && reach <= bookReach && aimed >= reach * bookAim;
  }

  function leave() {
    if (!chair()) return false;
    game.standUp();
    occupied = false;
    return true;
  }

  return { chair, available, enter, canRead, leave };
}
