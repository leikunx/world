import { furongHall } from "./furong-court";
import {
  furongSupperLocal,
  furongSupperStations as plan,
  furongSupperWorld,
  type FurongSupperSpot,
} from "./furong-supper-plan";
import type { Game, Point } from "./game";
import type { QinyeChair } from "./qinye-seat";
import { terrainHeight } from "./relief";

const world = ({ u, v }: { u: number; v: number }) => furongSupperWorld(u, v);
const floor = terrainHeight(furongHall.x, furongHall.z) + plan.slab;
export const furongSupperChair = {
  ...world(plan.chair),
  y: floor,
  seatY: floor + 0.438 + 0.095 / 2,
  yaw: plan.orientation,
  approach: world(plan.approach),
  table: { ...world(plan.table), y: floor + 0.77 + 0.081 / 2 },
  floor: 1 as const,
} satisfies QinyeChair & { table: Point & { y: number }; floor: 1 };

export function furongSupperSpot(game: Game): FurongSupperSpot | undefined {
  if (!game.walkingOnGround || game.falling || game.underground) return;
  const { u, v } = furongSupperLocal(game.player);
  if (u < -16 || u > 19.82 || v < -30.84 || v > 11.4) return;
  const support = game.footSupport;
  if (
    support?.floor !== 1 ||
    support.deck.count ||
    support.deck.platform ||
    Math.abs(support.y - floor) > 0.09
  )
    return;
  return { u, v, floor: support.floor };
}

function stepsClear(from: Point, to: Point, clear: (x: number, z: number) => boolean) {
  const count = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.1));
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    if (!clear(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t)) return false;
  }
  return true;
}

export function createFurongSupperSeating(game: Game) {
  const seat = furongSupperChair;
  let occupied = false;
  function chair() {
    occupied = occupied && game.seated && game.player.x === seat.x && game.player.z === seat.z;
    return occupied ? seat : undefined;
  }
  function available(spot: FurongSupperSpot | undefined) {
    const { walks, player } = game;
    if (
      !walks ||
      !spot ||
      Math.hypot(player.x - seat.approach.x, player.z - seat.approach.z) > 0.42
    )
      return false;
    const supported = (x: number, z: number) => {
      const support = walks.sample(x, z, seat.floor, seat.y);
      return (
        support?.floor === seat.floor && !support.deck.count && Math.abs(support.y - seat.y) < 0.09
      );
    };
    if (!stepsClear(player, seat.approach, (x, z) => supported(x, z) && game.clearFootstep(x, z)))
      return false;
    // Enter over the end of the bench, checking the seated body's space.
    // Walking and standing still respect the full table footprint.
    return stepsClear(
      seat.approach,
      seat,
      (x, z) =>
        supported(x, z) &&
        !game.solid(x, z, 0.19) &&
        !game.touchesCar(x, z, 0.19) &&
        !walks.blocked(x, z, seat.y + 0.86, seat.seatY + 1.05, 0.19),
    );
  }
  function enter(spot: FurongSupperSpot | undefined) {
    if (!available(spot)) return false;
    game.occupy({ ...seat, yaw: -seat.yaw }, seat.yaw, 0.21);
    occupied = true;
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
