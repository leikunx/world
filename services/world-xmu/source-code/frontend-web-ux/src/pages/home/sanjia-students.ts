import type { Walker } from "./crowd";
import { personalRadius, type Body } from "./crowd-contact";
import { angleDiff, clamp, groundLevel, stops, type Game, type Point } from "./game";
import { canteen, canteenSurface } from "./nanguang-plan";
import { nanguangStations } from "./nanguang-stations";
import { terrainHeight } from "./relief";
import type { Walk } from "./walking-routes";

type Frame = { x: number; z: number; yaw: number };
function point({ x, z, yaw }: Frame, u: number, v: number) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: x + c * u + s * v, z: z - s * u + c * v };
}
const plaza = { ...stops[12]!, yaw: 0.18 };
const notice = point(plaza, -0.4, -8.15);
const counterStation = nanguangStations.find(({ id }) => id === "1-canteen")!;
const counter = point(canteen, counterStation.u, counterStation.order.v + 1.05);
const seatApproach = point(canteen, -4.82, -21.44);
const seat = point(canteen, -5.48, -21.44);
const inward = -canteen.yaw;
const seatSeconds = 13;
const settleSeconds = 0.73;
const firstFloor = canteen.base + 2 * canteen.rise;
const noticeYaw = facing(notice, point(plaza, -1.72, -9.45));

// The open approach follows the inside of the noticeboard arc, then the
// west edge of the plaza. Indoors it uses the left passage around the stair
// and the central aisle. It returns along the same clear path after dining.
const path = [
  point(plaza, 2.5, -4.2),
  notice,
  point(plaza, -6, -6.5),
  point(plaza, -11.4, -4.25),
  { x: -507, z: -98 },
  { x: -507.1, z: -90.8 },
  point(canteen, 0, 7.4),
  point(canteen, 0, -2.9),
  point(canteen, -3.9, -3),
  point(canteen, -3.9, -14),
  point(canteen, -3, -14),
  point(canteen, -3, -16),
  point(canteen, 0, -16),
  counter,
  point(canteen, 0, -24.44),
  point(canteen, -4.35, -24.44),
  point(canteen, -4.35, -21.44),
  seatApproach,
] as const;

type Activity = "walk" | "browse" | "queue" | "seated";
type Student = {
  next: number;
  direction: number;
  activity: Activity;
  waiting: number;
  seated: number;
  started: boolean;
};
const students = new WeakMap<Walker, Student>();

export const sanjiaStudentWalk: Walk = {
  ...path[0],
  place: "campus",
  dx: 0,
  dz: -1,
  span: 1,
  radius: 0.5,
  count: 1,
  half: 1 + Math.PI * 0.5,
};

export function startSanjiaStudent(person: Walker) {
  students.set(person, {
    next: 1,
    direction: 1,
    activity: "walk",
    waiting: 0,
    seated: 0,
    started: false,
  });
  Object.assign(person, path[0], { yaw: facing(path[0], notice), pace: 0, vx: 0, vz: 0 });
}

export function sanjiaStudentActivity(person: Walker) {
  return students.get(person)?.activity;
}

export function sanjiaSeatBlend(person: Walker) {
  return students.get(person)?.seated ?? 0;
}

function facing(from: Point, to: Point) {
  return Math.atan2(to.x - from.x, from.z - to.z);
}

function groundAt(x: number, z: number, game?: Game) {
  const support = game?.walks?.sample(x, z, 1);
  if (support?.floor === 1 && Math.abs(support.y - firstFloor) < 0.05) return support.y;
  const ground = canteenSurface(x, z, game?.kerbHeight?.(x, z) ?? groundLevel(x, z));
  return ground === terrainHeight(x, z) ? ground - 0.032 : ground;
}

export function sanjiaStudentFloor(person: Walker, x: number, z: number, game?: Game) {
  if (students.has(person)) return groundAt(x, z, game);
}

function bodyDistance(x: number, z: number, body: Body) {
  const dx = x - body.x,
    dz = z - body.z;
  const along = clamp(dx * body.dx + dz * body.dz, -body.reach, body.reach);
  return Math.hypot(dx - along * body.dx, dz - along * body.dz);
}

function clear(person: Walker, x: number, z: number, game?: Game, actor?: Body) {
  const y = groundAt(x, z, game);
  if (game?.solid(x, z, personalRadius, 0.001)) return false;
  if (game?.walks?.blocked(x, z, y + 0.06, y + 1.65, personalRadius)) return false;
  if (actor) {
    const gap = bodyDistance(x, z, actor);
    if (gap < actor.width + personalRadius + 0.045 && gap < bodyDistance(person.x, person.z, actor))
      return false;
  }
  return !person.neighbours.some((other) => {
    const gap = Math.hypot(x - other.x, z - other.z);
    return (
      gap < 2 * personalRadius + 0.035 && gap < Math.hypot(person.x - other.x, person.z - other.z)
    );
  });
}

export function stepSanjiaStudent(person: Walker, dt: number, game?: Game, actor?: Body) {
  const student = students.get(person);
  if (!student) return;
  if (!student.started) {
    if (game) {
      if (Math.hypot(game.subject.x - plaza.x, game.subject.z - plaza.z) > 69) return;
      const support = game.walks?.sample(counter.x, counter.z, 1);
      if (support?.floor !== 1 || Math.abs(support.y - firstFloor) > 0.05) return;
    }
    student.started = true;
  }

  const turn = (yaw: number) => {
    person.yaw += clamp(angleDiff(yaw, person.yaw), -4.2 * dt, 4.2 * dt);
  };
  if (student.waiting > 0) {
    student.waiting = Math.max(0, student.waiting - dt);
    person.pace *= 1 - Math.min(1, 8 * dt);
    person.vx = person.vz = 0;
    if (student.activity === "browse") turn(noticeYaw);
    else if (student.activity === "queue") turn(inward);
    else if (student.activity === "seated") {
      turn(inward);
      // Move sideways onto the end of the existing bench, then exit to
      // the same aisle. The ordinary walk stops outside its footprint.
      const mix = clamp(
        Math.min(student.waiting, seatSeconds - student.waiting) / settleSeconds,
        0,
        1,
      );
      student.seated = mix * mix * (3 - 2 * mix);
      person.x = seatApproach.x + (seat.x - seatApproach.x) * student.seated;
      person.z = seatApproach.z + (seat.z - seatApproach.z) * student.seated;
    }
    if (!student.waiting) student.activity = "walk";
    return;
  }

  const target = path[student.next]!;
  const dx = target.x - person.x;
  const dz = target.z - person.z;
  const left = Math.hypot(dx, dz);
  const step = Math.min(left, dt * person.cruise);
  const mix = left ? step / left : 0;
  const x = person.x + dx * mix;
  const z = person.z + dz * mix;
  const safe = clear(person, x, z, game, actor);
  const travelled = safe ? step : 0;
  person.pace += (travelled / dt - person.pace) * Math.min(1, 9 * dt);
  person.vx = safe ? (x - person.x) / dt : 0;
  person.vz = safe ? (z - person.z) / dt : 0;
  if (!safe) return;
  if (left > 0.001) turn(Math.atan2(dx, -dz));
  person.x = x;
  person.z = z;
  person.distance += travelled;
  if (left > step) return;

  if (target === seatApproach) {
    student.direction = -1;
    student.activity = "seated";
    student.waiting = seatSeconds;
  } else if (target === path[0]) {
    student.direction = 1;
    student.waiting = 2.5;
  } else if (student.direction === 1 && target === notice) {
    student.activity = "browse";
    student.waiting = 5.5;
  } else if (student.direction === 1 && target === counter) {
    student.activity = "queue";
    student.waiting = 7;
  }
  student.next += student.direction;
}
