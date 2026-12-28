import { teachingGate } from "./east-plan";
import type { Game, Point } from "./game";
import {
  haiyun202DoorCrossing,
  haiyun202Seats,
  type HaiyunDoorId,
  type HaiyunSeatId,
} from "./haiyun-classroom-seating";
import { haiyun, type Front } from "./public-places";

type Walker = Pick<
  Game,
  "player" | "footSupport" | "height" | "walkingOnGround" | "falling" | "seated" | "relocations"
>;
export type HaiyunClassWalkPhase =
  | "idle"
  | "gate"
  | "teaching"
  | "room"
  | "seat"
  | "exit"
  | "complete"
  | "cancelled";
export type HaiyunClassWalkReason = "relocated" | "vehicle";
type Foot = Point & { y: number; floor?: number };

// The directory walk point at the east-side shelter of p389913 (293).
export const haiyunClassWalkStation: Point = { x: 974.503, z: 460.526 };
const stationRadius = 4;
// The walking frame can integrate up to 120 ms of a 10.7 m/s sprint.
const maximumStep = 1.5;

function local(frame: Front, { x, z }: Point) {
  const dx = x - frame.x;
  const dz = z - frame.z;
  const cos = Math.cos(frame.yaw);
  const sin = Math.sin(frame.yaw);
  return { u: dx * cos - dz * sin, v: dx * sin + dz * cos };
}

function inwardCrossing(
  from: { u: number; v: number },
  to: { u: number; v: number },
  line: number,
) {
  if (from.v < line || to.v >= line) return;
  return from.u + ((to.u - from.u) * (from.v - line)) / (from.v - to.v);
}

function inTeachingHall(foot: Foot) {
  if (foot.floor !== 1 || Math.abs(foot.y - haiyun.floor) > 0.18) return false;
  const { u, v } = local(haiyun, foot);
  return Math.abs(u) < haiyun.width / 2 && v > -3.34 && v < 0.44;
}

export function createHaiyunClassWalk(game: Walker) {
  let phase: HaiyunClassWalkPhase = "idle";
  let reason: HaiyunClassWalkReason | undefined;
  let entryDoor: HaiyunDoorId | undefined;
  let exitDoor: HaiyunDoorId | undefined;
  let seat: HaiyunSeatId | undefined;
  let previous: Foot | undefined;
  let returnToAisle: Foot | undefined;
  let relocations = 0;
  let crossedZebra = false;

  function foot(): Foot {
    const { x, z } = game.player;
    const support = game.footSupport;
    return { x, z, y: support?.y ?? game.height, floor: support?.floor };
  }

  function canStart() {
    const { x, z } = game.player;
    return (
      !previous &&
      game.walkingOnGround &&
      !game.falling &&
      Math.hypot(x - haiyunClassWalkStation.x, z - haiyunClassWalkStation.z) <= stationRadius
    );
  }

  function start() {
    if (!canStart()) return false;
    phase = "gate";
    reason = entryDoor = exitDoor = seat = undefined;
    returnToAisle = undefined;
    crossedZebra = false;
    previous = foot();
    relocations = game.relocations;
    return true;
  }

  function cancel(why?: HaiyunClassWalkReason) {
    if (!previous) return;
    previous = returnToAisle = undefined;
    reason = why;
    phase = "cancelled";
  }

  function confirmSeat(choice: HaiyunSeatId) {
    const { x, z } = haiyun202Seats[choice].seat;
    if (
      phase !== "seat" ||
      !previous ||
      !game.seated ||
      game.player.x !== x ||
      game.player.z !== z ||
      game.relocations !== relocations
    )
      return false;
    returnToAisle = previous;
    seat = choice;
    phase = "exit";
    return true;
  }

  function update() {
    if (!previous) return;
    if (returnToAisle && game.seated && game.relocations === relocations) return;
    if (!game.walkingOnGround || game.falling) return cancel("vehicle");
    const next = foot();
    if (returnToAisle) {
      // Game.standUp counts the specific return to the original aisle as a relocation.
      if (game.relocations !== relocations + 1 || next.floor !== 2) return cancel("relocated");
      previous = returnToAisle;
      returnToAisle = undefined;
      relocations = game.relocations;
    }
    if (
      game.relocations !== relocations ||
      Math.hypot(next.x - previous.x, next.z - previous.z) > maximumStep
    )
      return cancel("relocated");

    const from = previous;
    previous = next;
    if (phase === "gate") {
      const a = local(teachingGate, from);
      const b = local(teachingGate, next);
      if (b.v >= 16) crossedZebra = false;
      const stripe = inwardCrossing(a, b, 16);
      if (stripe !== undefined && Math.abs(stripe) <= 2.735) crossedZebra = true;
      const gate = inwardCrossing(a, b, 0);
      if (crossedZebra && gate !== undefined && gate >= -5.9 && gate <= 3.32) phase = "teaching";
    } else if (phase === "teaching") {
      if (inTeachingHall(next)) phase = "room";
    } else if (from.floor === 2 && next.floor === 2) {
      const crossing = haiyun202DoorCrossing(from, next);
      if (!crossing) return;
      if (phase === "room" && crossing.entering) {
        entryDoor = crossing.door;
        phase = "seat";
      } else if (phase === "seat" && !crossing.entering) {
        entryDoor = undefined;
        phase = "room";
      } else if (phase === "exit" && !crossing.entering && crossing.door !== entryDoor) {
        exitDoor = crossing.door;
        previous = undefined;
        phase = "complete";
      }
    }
  }

  return {
    canStart,
    start,
    confirmSeat,
    update,
    cancel,
    get phase() {
      return phase;
    },
    get reason() {
      return reason;
    },
    get seat() {
      return seat;
    },
    get entryDoor() {
      return entryDoor;
    },
    get exitDoor() {
      return exitDoor;
    },
  };
}
