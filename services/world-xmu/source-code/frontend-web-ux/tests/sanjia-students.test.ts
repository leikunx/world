import { expect, test } from "bun:test";
import { PerspectiveCamera, Scene } from "three";
import { buildings } from "../src/pages/home/architecture";
import { Campus } from "../src/pages/home/campus";
import { Crowd } from "../src/pages/home/crowd";
import { personalRadius } from "../src/pages/home/crowd-contact";
import { square } from "../src/pages/home/districts";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game, distance } from "../src/pages/home/game";
import { distanceToSegment } from "../src/pages/home/geography";
import { nanguang } from "../src/pages/home/nanguang";
import { canteen } from "../src/pages/home/nanguang-plan";
import { gait, skeleton } from "../src/pages/home/pedestrian-gait";
import {
  sanjiaPlazaFraming,
  sanjiaPlazaInscription,
  sanjiaPlazaWalk,
} from "../src/pages/home/sanjia-plaza";
import {
  sanjiaSeatBlend,
  sanjiaStudentActivity,
  sanjiaStudentFloor,
} from "../src/pages/home/sanjia-students";

const frame = 1 / 60;
const firstFloor = canteen.base + 2 * canteen.rise;
const c = Math.cos(canteen.yaw);
const s = Math.sin(canteen.yaw);
const at = (u: number, v: number) => ({
  x: canteen.x + c * u + s * v,
  z: canteen.z - s * u + c * v,
});

function site(populated = false) {
  const game = new Game();
  const campus = new Campus(new Scene(), game, false);
  campus.sign = () => {};
  buildings(campus);
  campus.lot = "";
  campus.base = undefined;
  campus.place();
  square(campus);
  nanguang(campus);
  expect(game.walkTo({ x: -489.05, z: -100.43 }, 0)).toBe(true);
  const crowd = (game.crowd = populated ? new Crowd() : new Crowd([]));
  const count = crowd.people.length;
  crowd.addSanjiaStudent();
  crowd.addSanjiaStudent();
  expect(crowd.people).toHaveLength(count + 1);
  return { game, crowd, person: crowd.people[count]! };
}

test("334 → 037 · one student reads the board, enters 1F, queues, sits, and returns outside", () => {
  const { game, crowd, person } = site(true);
  const start = { x: person.x, z: person.z };
  const visited = new Set<string>();
  let previous = start;
  let previousGround = sanjiaStudentFloor(person, person.x, person.z, game)!;
  let reachedSeat = false;
  let outsideAgain = false;
  const pose = skeleton();
  for (let i = 0; i < 13_000; i++) {
    crowd.step(frame, game);
    const activity = sanjiaStudentActivity(person)!;
    visited.add(activity);
    const y = sanjiaStudentFloor(person, person.x, person.z, game)!;
    const seated = sanjiaSeatBlend(person);
    // The only movement into a furniture envelope is the measured motion
    // from the aisle onto the end of the bench.
    if (!seated) {
      expect(game.solid(person.x, person.z, personalRadius, 0.001)).toBe(false);
      expect(game.walks?.blocked(person.x, person.z, y + 0.06, y + 1.65, personalRadius)).toBe(
        false,
      );
    }
    expect(distance(person, previous)).toBeLessThan(0.035);
    expect(Math.abs(y - previousGround)).toBeLessThan(0.21);
    previous = { x: person.x, z: person.z };
    previousGround = y;
    if (activity === "browse") {
      expect(distance(person, { x: -495.35, z: -106.65 })).toBeLessThan(0.02);
    }
    if (activity === "queue") {
      expect(y).toBeCloseTo(firstFloor, 6);
      expect(distance(person, at(0, -38.3))).toBeLessThan(0.002);
      for (const u of [-1.13, 1.13]) expect(distance(person, at(u, -39.35))).toBeGreaterThan(1.4);
    }
    if (seated === 1 && !reachedSeat) {
      expect([...visited]).toEqual(["walk", "browse", "queue", "seated"]);
      expect(distance(person, at(-5.48, -21.44))).toBeLessThan(0.002);
      expect(y).toBeCloseTo(firstFloor, 6);
      gait(pose, person, y, game);
      expect(pose.hip * person.scale).toBeCloseTo(0.57, 5);
      expect(pose.left.foot * person.scale).toBeCloseTo(0.44, 5);
      reachedSeat = true;
    }
    if (reachedSeat && distance(person, start) < 0.026) {
      outsideAgain = true;
      break;
    }
  }
  expect(outsideAgain).toBe(true);
});

test("037 · the same-floor student stops a player, with clearance above on 2F", () => {
  const { game, crowd, person } = site();
  for (let i = 0; i < 6_000 && sanjiaStudentActivity(person) !== "queue"; i++)
    crowd.step(frame, game);
  expect(sanjiaStudentActivity(person)).toBe("queue");
  const front = at(0, -36.97);
  const yaw = -canteen.yaw;
  expect(game.walkTo(front, yaw)).toBe(true);
  for (let i = 0; i < 75; i++) game.tick(frame, 0, 1, false, false);
  expect(game.footSupport?.floor).toBe(1);
  expect(distance(person, game.player)).toBeGreaterThanOrEqual(0.61);
  expect(crowd.contacts).toBeGreaterThan(0);
  const contacts = crowd.contacts;
  expect(game.teleport(front, yaw, 0, 2)).toBe(true);
  let closest = Infinity;
  for (let i = 0; i < 75; i++) {
    game.tick(frame, 0, 1, false, false);
    closest = Math.min(closest, distance(person, game.player));
  }
  expect(game.footSupport?.floor).toBe(2);
  expect(closest).toBeLessThan(0.035);
  expect(crowd.contacts).toBe(contacts);
});

test("334 · plaza walkers keep moving clear of the pebble bed and west viewing line", () => {
  const { game, crowd } = site(true);
  const [x, z, yaw, pitch] = sanjiaPlazaWalk;
  expect(game.walkTo({ x, z }, yaw, pitch)).toBe(true);
  const local = crowd.people.filter((p) => distance(p.route, { x, z }) < 15);
  expect(local).toHaveLength(18);

  const stoneYaw = -1.49;
  const c = Math.cos(stoneYaw);
  const s = Math.sin(stoneYaw);
  const lettering = [-1.365, 0, 1.365].map((u): [number, number] => [
    sanjiaPlazaInscription.x + c * u,
    sanjiaPlazaInscription.z - s * u,
  ]);
  const camera = new PerspectiveCamera(61, 1124 / 662, 0.065, 175);
  const chase = chaseState({ matches: false });
  game.faceArrival(sanjiaPlazaInscription, sanjiaPlazaFraming.offset, pitch);
  let clearance = Infinity;
  let viewGap = Infinity;
  let bedGap = Infinity;
  for (let i = 0; i < 28 * 60; i++) {
    game.tick(frame, 0, 0, false, false);
    follow(game, camera, chase, frame);
    const eye: [number, number] = [camera.position.x, camera.position.z];
    for (const p of local) {
      clearance = Math.min(clearance, distance(p, game.player));
      const dx = p.x + 484.6;
      const dz = p.z + 100.8;
      bedGap = Math.min(
        bedGap,
        Math.hypot(
          (dx * c - dz * s) / (3.13 + personalRadius),
          (dx * s + dz * c) / (2.12 + personalRadius),
        ),
      );
      // The camera settles behind the player's shoulder after arrival.
      if (i > 2 * 60)
        for (const end of lettering)
          viewGap = Math.min(viewGap, distanceToSegment(p.x, p.z, eye, end));
    }
  }
  expect(bedGap).toBeGreaterThan(1);
  expect(clearance).toBeGreaterThan(1.4);
  expect(viewGap).toBeGreaterThan(0.42);
  expect(local.filter((p) => p.route.x === -492.05).every((p) => p.distance > 8)).toBe(true);
});
