import type { Game, Point } from "./game";
import { frameAt } from "./lot-kit";
import { canteen } from "./nanguang-plan";
import type { QinyeChair } from "./qinye-seat";

export type NanguangChair = QinyeChair & {
  floor: 1 | 2;
  windowYaw: number;
  windowPitch: number;
  table: Point & { y: number };
};

const at = frameAt(canteen.x, canteen.z, canteen.yaw);
function point(u: number, v: number): Point {
  const [x, z] = at(u, v);
  return { x, z };
}

// This bench uses the -6.25 m column of tables and the existing window
// bay beside it. Furong 1 occupies the sightline on the opposite side.
const tableU = -6.25;
const tableV = -26.58;
const benchV = tableV + 0.86;
const floorY = canteen.base + 2 * canteen.rise;
const floorGap = 5.25;
const windows = [
  { floor: 1, windowYaw: 2.152, windowPitch: -0.018 },
  { floor: 2, windowYaw: 2.22, windowPitch: -0.16 },
] as const;
export const nanguangChairs: readonly NanguangChair[] = windows.map((view) => {
  const y = floorY + (view.floor - 1) * floorGap;
  return {
    ...point(tableU - 0.46, benchV),
    ...view,
    y,
    seatY: y + 0.438 + 0.095 / 2,
    yaw: -canteen.yaw,
    approach: point(-7.78, benchV),
    table: { ...point(tableU - 0.61, tableV + 0.3), y: y + 0.77 + 0.081 / 2 },
  };
});

const approachReach = 0.42;
const floorTolerance = 0.09;
function along(from: Point, to: Point, clear: (x: number, z: number) => boolean) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.1));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (!clear(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t)) return false;
  }
  return true;
}

export function createNanguangSeating(game: Game) {
  let occupied: NanguangChair | undefined;
  function chair() {
    if (!occupied || !game.seated || game.player.x !== occupied.x || game.player.z !== occupied.z)
      occupied = undefined;
    return occupied;
  }
  function available() {
    if (!game.walkingOnGround || game.underground) return;
    const from = game.player;
    const walks = game.walks;
    const support = game.footSupport;
    if (!walks || !support || support.deck.count) return;
    const seat = nanguangChairs.find(
      ({ approach, floor, y }) =>
        floor === support.floor &&
        Math.abs(y - support.y) <= floorTolerance &&
        Math.hypot(from.x - approach.x, from.z - approach.z) <= approachReach,
    );
    if (!seat) return;
    const supported = (x: number, z: number) => {
      const next = walks.sample(x, z, seat.floor, seat.y);
      return (
        next?.floor === seat.floor &&
        !next.deck.count &&
        Math.abs(next.y - seat.y) <= floorTolerance
      );
    };
    if (!along(from, seat.approach, (x, z) => supported(x, z) && game.clearFootstep(x, z))) return;
    // Table collision covers the entire bench and slab up to 0.85 m.
    // Board laterally into the rendered bench and keep the upper body clear.
    // Regular footstep collision remains active everywhere around the seat.
    if (
      !along(
        seat.approach,
        seat,
        (x, z) =>
          supported(x, z) &&
          !game.solid(x, z, 0.19) &&
          !game.touchesCar(x, z, 0.19) &&
          !walks.blocked(x, z, seat.y + 0.86, seat.seatY + 1.05, 0.19),
      )
    )
      return;
    return seat;
  }
  function enter() {
    const seat = available();
    if (!seat) return false;
    game.occupy({ ...seat, yaw: -seat.yaw }, seat.windowYaw, seat.windowPitch);
    occupied = seat;
    if (!chair()) return false;
    // Use the turnable seated eye in an enclosed dining room. The aisle
    // snapshot in Game restores the original room mode when standing up.
    game.roomView = true;
    return true;
  }
  function leave() {
    if (!chair()) return false;
    game.standUp();
    occupied = undefined;
    return true;
  }
  return { chair, available, enter, leave };
}
