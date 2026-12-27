import { expect, test } from "bun:test";
import { Scene, TorusGeometry } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import {
  ballGravity,
  ballRadius,
  createHoopsBallPhysics,
  hoopClearance,
  pickupRange,
  shotVelocity,
  yanwuHoop as hoop,
  type BallPoint,
  type HoopsEvents,
} from "../src/pages/home/hoops-physics";
import { terrainHeight } from "../src/pages/home/relief";
import { yanwuBasketball } from "../src/pages/home/yanwu-basket";
import { yanwuAt, yanwuVisit } from "../src/pages/home/yanwu-plan";

function launch(from: BallPoint, velocity: BallPoint) {
  const ball = createHoopsBallPhysics();
  expect(ball.pickup(hoop.pickup.x, hoop.pickup.z)).toBe(true);
  expect(ball.throwBall(from, velocity)).toBe(true);
  return ball;
}

type Ball = ReturnType<typeof createHoopsBallPhysics>;
function unfold(ball: Ball, dt = 1 / 60) {
  const events: Array<keyof HoopsEvents> = [];
  for (let time = 0; ball.state === "flying" && time < 9; time += dt) {
    const next = ball.step(dt);
    for (const event of Object.keys(next) as Array<keyof HoopsEvents>) {
      if (next[event]) events.push(event);
    }
  }
  return events;
}

test("the shootaround target is the existing torus facing the Yanwu walk destination", () => {
  const campus = new Campus(new Scene(), new Game(), true);
  yanwuBasketball(campus);
  const rim = Array.from(campus.bins.entries())
    .filter(([shape]) => shape instanceof TorusGeometry)
    .flatMap(([, meshes]) => meshes)
    .find(
      ({ matrix: { elements: i } }) => Math.hypot(i[12]! - hoop.rim.x, i[14]! - hoop.rim.z) < 0.002,
    );
  expect(rim?.matrix.elements[13]).toBeCloseTo(hoop.rim.y, 5);
  expect(hoop.inside(...yanwuVisit.walk)).toBe(true);
  expect(hoop.inside(-1086.83, -145.2)).toBe(true);
  expect(Math.hypot(hoop.rim.x - yanwuVisit.look[0], hoop.rim.z - yanwuVisit.look[1])).toBeLessThan(
    0.04,
  );
  for (const { x, z } of [hoop.rim, hoop.board, hoop.pickup, hoop.spot])
    expect(terrainHeight(x, z)).toBe(hoop.floor);
  for (const u of [-8.7, 0, 8.7]) {
    for (const v of [-15.1, -8, 3])
      expect(terrainHeight(...yanwuAt(u - 10.502214, v + 8.463215))).toBe(hoop.floor);
  }
});

test("camera yaw, pitch and power produce a real 3D arc with deterministic time steps", () => {
  const origin = { ...hoop.spot, y: hoop.floor + 1.65 };
  const yaw = Math.atan2(hoop.rim.x - origin.x, origin.z - hoop.rim.z);
  const velocity = shotVelocity(yaw, -0.27, 0.38);
  expect(Math.hypot(velocity.x, velocity.y, velocity.z)).toBeCloseTo(8.35, 5);
  expect(Math.hypot(velocity.x, velocity.z)).toBeGreaterThan(0);
  expect(shotVelocity(yaw, 0.22, 0.38).y).toBeLessThan(velocity.y);
  const quick = launch(origin, velocity);
  const slow = launch(origin, velocity);
  for (let i = 0; i < 30; i++) quick.step(1 / 120);
  for (let i = 0; i < 5; i++) slow.step(1 / 20);
  expect(quick.position).toEqual(slow.position);
  expect(quick.velocity).toEqual(slow.velocity);
  expect(quick.position.y).toBeCloseTo(
    origin.y + velocity.y * 0.25 - (ballGravity * 0.25 ** 2) / 2,
    7,
  );
  expect(quick.position.x).toBeCloseTo(origin.x + velocity.x * 0.25, 7);
  expect(quick.position.z).toBeCloseTo(origin.z + velocity.z * 0.25, 7);
});

test("a clean descent scores once, visibly bounces, settles, and can be retrieved", () => {
  const origin = { ...hoop.spot, y: hoop.floor + 1.65 };
  const flight = 1.25;
  const velocity = {
    x: (hoop.rim.x - origin.x) / flight,
    y: (hoop.rim.y - origin.y) / flight + (ballGravity * flight) / 2,
    z: (hoop.rim.z - origin.z) / flight,
  };
  const ball = launch(origin, velocity);
  expect(ball.pickup(ball.position.x, ball.position.z)).toBe(false);
  const events = unfold(ball);
  expect(events.filter((e) => e === "made")).toEqual(["made"]);
  expect(events).toContain("bounce");
  expect(events).not.toContain("rim");
  expect(events).not.toContain("board");
  expect(ball.state).toBe("resting");
  expect(ball.position.y).toBe(hoop.floor + ballRadius);
  expect(ball.pickup(ball.position.x + pickupRange + 0.1, ball.position.z)).toBe(false);
  expect(ball.pickup(ball.position.x, ball.position.z)).toBe(true);
  expect(ball.state).toBe("held");
});

test("backboard and rim change the ball trajectory and do not trap a centered top hit", () => {
  const x = (hoop.spot.x - hoop.rim.x) / 4.4;
  const z = (hoop.spot.z - hoop.rim.z) / 4.4;
  const board = launch(
    { x: hoop.board.x + x * 2, y: hoop.board.y + 0.2, z: hoop.board.z + z * 2 },
    { x: -9 * x, y: 0.7, z: -9 * z },
  );
  let hit = false;
  for (let i = 0; i < 60 && !hit; i++) hit = board.step(1 / 120).board;
  expect(hit).toBe(true);
  expect(board.velocity.x * x + board.velocity.z * z).toBeGreaterThan(5.8);
  expect(board.made).toBe(false);
  const upperEdge = launch({ ...hoop.board, y: hoop.board.y + 1.9 }, { x: 0, y: -2, z: 0 });
  expect(unfold(upperEdge)).toContain("board");
  expect(upperEdge.state).toBe("resting");

  const rim = launch(
    { ...hoop.rim, x: hoop.rim.x + 0.236, y: hoop.rim.y + 1 },
    { x: 0, y: -2, z: 0 },
  );
  hit = false;
  for (let i = 0; i < 60 && !hit; i++) hit = rim.step(1 / 120).rim;
  expect(hit).toBe(true);
  expect(rim.velocity.y).toBeGreaterThan(1);
  expect(unfold(rim)).toContain("bounce");
  expect(rim.made).toBe(false);
  expect(rim.state).toBe("resting");
});

test("side misses and upward passes do not score, and an out ball can be placed again", () => {
  const upward = launch({ ...hoop.rim, y: hoop.rim.y - 1 }, { x: 0, y: 5.5, z: 0 });
  for (let i = 0; i < 33; i++) expect(upward.step(1 / 120).made).toBe(false);
  expect(upward.position.y).toBeGreaterThan(hoop.rim.y);
  const side = launch(
    { ...hoop.rim, x: hoop.rim.x + hoopClearance + 0.6, y: hoop.rim.y + 2 },
    { x: 0, y: -1, z: 0 },
  );
  expect(unfold(side)).not.toContain("made");
  const lost = launch({ ...hoop.pickup, y: hoop.floor + 1.7 }, { x: 17, y: 2, z: 0 });
  expect(unfold(lost)).toContain("out");
  expect(lost.state).toBe("out");
  expect(lost.pickup(lost.position.x, lost.position.z)).toBe(false);
  lost.place();
  expect(lost.state).toBe("ready");
  expect(lost.position).toEqual(hoop.pickup);
  expect(lost.pickup(hoop.pickup.x, hoop.pickup.z)).toBe(true);
});

test("camera angle and power permit a clean throw from the held-ball height", () => {
  const origin = { ...hoop.spot, y: hoop.floor + 1.02 };
  const yaw = Math.atan2(hoop.rim.x - origin.x, origin.z - hoop.rim.z);
  const pitch = -0.7;
  const unit = shotVelocity(yaw, pitch, 0);
  const elevation = Math.atan2(unit.y, Math.hypot(unit.x, unit.z));
  const range = 4.4;
  const rise = hoop.rim.y - origin.y;
  const speed = Math.sqrt(
    (ballGravity * range ** 2) /
      (2 * Math.cos(elevation) ** 2 * (range * Math.tan(elevation) - rise)),
  );
  const power = (speed - 5.5) / 7.5;
  expect(power).toBeGreaterThan(0.2);
  expect(power).toBeLessThan(0.6);
  const ball = launch(origin, shotVelocity(yaw, pitch, power));
  const events = unfold(ball);
  expect(events).toContain("made");
  expect(events).not.toContain("rim");
});
