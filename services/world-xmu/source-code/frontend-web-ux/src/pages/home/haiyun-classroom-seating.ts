import type { Game, Point } from "./game";
import { along, haiyun } from "./public-places";
import { seatedEye } from "./qinye-camera";

export type HaiyunSeatId = "window" | "aisle";
export type HaiyunDoorId = "stairs" | "gallery";

const floor = 2;
const floorY = haiyun.floor + haiyun.rise;
const floorTolerance = 0.05;
const approachReach = 0.42;
const seatedRadius = 0.19;
const walkingRadius = 0.34;

// Match the modeled 202 in teaching-halls.ts and classroom.ts.
const sideWall = 2;
const galleryWall = -3.34;
const rearWall = -Math.min(12.88, haiyun.depth - 0.13);
const stairEnd = -9.72;
const roomMid = (sideWall + haiyun.width / 2 - 0.22) / 2;
const galleryHalfDoor = 1.19;
const stairDoorZ = (rearWall + stairEnd) / 2;

function point(u: number, v: number) {
  const [x, z] = along(haiyun, u, v);
  return { x, z, floor } as const;
}

const board = point(roomMid, rearWall + 0.233);

function seatPlan(u: number, aisleU: number, name: string) {
  // The first gallery-side seat runs along the desk end. Sit slightly
  // forward of the middle of its cushion to clear the opened gallery leaf.
  const v = -4.64;
  const seat = { ...point(u, v), y: floorY + 0.475, yaw: -haiyun.yaw };
  const approach = {
    ...point(aisleU, v),
    name,
    entrance: seat,
    arrivalHint: "到达座位旁 · 按提示坐下",
  };
  return { u, v, seat, approach };
}

export const haiyun202Seats = {
  window: seatPlan(13.19, 14.31, "202 · 靠窗座"),
  aisle: seatPlan(10.67, 9.55, "202 · 靠过道座"),
} as const;

export const haiyun202Doors = {
  stairs: {
    point: { ...point(sideWall, stairDoorZ), y: floorY },
    inside: {
      ...point(3, stairDoorZ),
      name: "202 · 楼梯平台门内",
      arrivalHint: "已进 202 · 黑板旁通楼梯",
    },
    outside: {
      ...point(1.04, stairDoorZ),
      name: "202 · 楼梯平台门外",
      arrivalHint: "已到二楼楼梯平台",
    },
  },
  gallery: {
    point: { ...point(roomMid, galleryWall), y: floorY },
    inside: {
      ...point(roomMid, -4.61),
      name: "202 · 连廊门内",
      arrivalHint: "已进 202 · 沿中间过道选座",
    },
    outside: {
      ...point(roomMid, -2.16),
      name: "202 · 连廊门外",
      arrivalHint: "已到二楼连廊",
    },
  },
} as const;

const doors = [
  {
    id: "stairs",
    normal: "u",
    across: "v",
    line: sideWall,
    inward: 1,
    min: rearWall + 0.1 + walkingRadius,
    max: stairEnd - walkingRadius,
  },
  {
    id: "gallery",
    normal: "v",
    across: "u",
    line: galleryWall,
    inward: -1,
    min: roomMid - galleryHalfDoor + walkingRadius,
    max: roomMid + galleryHalfDoor - walkingRadius,
  },
] as const;

function local({ x, z }: Point) {
  const dx = x - haiyun.x,
    dz = z - haiyun.z;
  const c = Math.cos(haiyun.yaw),
    s = Math.sin(haiyun.yaw);
  return { u: dx * c - dz * s, v: dx * s + dz * c };
}

function atFloor(y: number | undefined) {
  return y !== undefined && Math.abs(y - floorY) <= floorTolerance;
}

type Foot = Point & { y?: number };

export function haiyun202DoorCrossing(
  from: Foot,
  to: Foot,
): { door: HaiyunDoorId; entering: boolean } | undefined {
  if (!atFloor(from.y) || !atFloor(to.y)) return;
  const a = local(from),
    b = local(to);
  for (const { id, normal, across, line, inward, min, max } of doors) {
    const start = (a[normal] - line) * inward;
    const finish = (b[normal] - line) * inward;
    const entering = finish >= 0;
    if (entering === start >= 0) continue;
    const t = start / (start - finish);
    const crossing = a[across] + (b[across] - a[across]) * t;
    if (crossing >= min && crossing <= max) return { door: id, entering };
  }
}

function clearSegment(from: Point, to: Point, clear: (x: number, z: number) => boolean) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.1));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (!clear(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t)) return false;
  }
  return true;
}

const choices = ["window", "aisle"] as const;

export function createHaiyun202Seating(game: Game) {
  let choice: HaiyunSeatId | undefined;

  function occupied() {
    if (choice) {
      const { seat } = haiyun202Seats[choice];
      if (!game.seated || game.player.x !== seat.x || game.player.z !== seat.z) choice = undefined;
    }
    return choice;
  }

  function available(): HaiyunSeatId | undefined {
    if (!game.walkingOnGround || game.falling) return;
    const { player, walks, footSupport } = game;
    if (!walks || footSupport?.floor !== floor || footSupport.deck.count || !atFloor(footSupport.y))
      return;
    const supported = (x: number, z: number) => {
      const next = walks.sample(x, z, floor, floorY);
      return (
        next?.floor === floor &&
        !next.deck.count &&
        atFloor(next.y) &&
        walks.roomAt(x, z, next.y)?.code === "202"
      );
    };
    for (const id of choices) {
      const { approach, seat } = haiyun202Seats[id];
      if (Math.hypot(player.x - approach.x, player.z - approach.z) > approachReach) continue;
      if (!clearSegment(player, approach, (x, z) => supported(x, z) && game.clearFootstep(x, z)))
        continue;
      if (
        clearSegment(
          approach,
          seat,
          (x, z) =>
            supported(x, z) &&
            !game.solid(x, z, seatedRadius) &&
            !game.touchesCar(x, z, seatedRadius) &&
            // The original desk collision includes the cushion up to 0.94 m.
            !walks.blocked(x, z, floorY + 0.95, floorY + seatedEye + 0.16, seatedRadius),
        )
      )
        return id;
    }
  }

  function enter(id: HaiyunSeatId) {
    const ready = available();
    if (!ready || ready !== id) return false;
    const { seat } = haiyun202Seats[id];
    const dx = board.x - seat.x,
      dz = board.z - seat.z;
    const view = Math.atan2(dx, -dz);
    const pitch = Math.atan2(seatedEye - 1.84, Math.hypot(dx, dz));
    game.occupy(
      { x: seat.x, z: seat.z, y: floorY, yaw: -seat.yaw, rememberWalkingView: true },
      view,
      pitch,
    );
    choice = id;
    return occupied() === id;
  }

  function leave() {
    if (!occupied()) return false;
    game.standUp();
    choice = undefined;
    return true;
  }

  return { available, enter, occupied, leave };
}
